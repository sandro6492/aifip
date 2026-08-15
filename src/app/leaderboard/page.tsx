'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Trophy, Crown, Medal, TrendingUp } from 'lucide-react';
import { Card, Badge, EmptyState, Spinner } from '@/components/ui';
import { apiFetch, formatCoins, formatMultiplier, GAME_LABELS, cn } from '@/lib/utils';

interface Entry {
  id: string;
  username: string;
  level: number;
  value?: string;
  xp?: number;
  profit?: string;
  bets?: number;
  game?: string;
  multiplier?: number;
}

const BOARDS = [
  { key: 'wins', label: 'Biggest wins', icon: Trophy },
  { key: 'wagered', label: 'Most wagered', icon: TrendingUp },
  { key: 'level', label: 'Highest level', icon: Crown },
  { key: 'weekly', label: 'Weekly top', icon: Medal },
];

/**
 * Leaderboards.
 * Entirely derived from real bets — an empty platform shows empty boards, by design.
 */
export default function LeaderboardPage() {
  const [board, setBoard] = useState('wins');

  const { data, isLoading } = useQuery({
    queryKey: ['leaderboard', board],
    queryFn: () => apiFetch<{ entries: Entry[] }>(`/api/leaderboard?board=${board}`),
  });

  const medals = ['from-amber-400 to-yellow-600', 'from-slate-300 to-slate-500', 'from-amber-700 to-orange-800'];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-black">
          Leader<span className="neon-text">boards</span>
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Calculated from real player bets — no bots, no padding
        </p>
      </div>

      <div className="mb-5 flex flex-wrap justify-center gap-2">
        {BOARDS.map((option) => (
          <button
            key={option.key}
            onClick={() => setBoard(option.key)}
            className={cn(
              'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all',
              board === option.key
                ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/40'
                : 'glass text-[var(--text-muted)] hover:text-white',
            )}
          >
            <option.icon className="size-4" />
            {option.label}
          </button>
        ))}
      </div>

      <Card>
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner className="size-7" />
          </div>
        ) : !data?.entries.length ? (
          <EmptyState
            icon={<Trophy className="size-8" />}
            title="No entries yet"
            description="This board fills up as soon as players start betting. We never pad it with fake accounts."
          />
        ) : (
          <div className="divide-y divide-white/5">
            {data.entries.map((entry, index) => (
              <motion.div
                key={`${entry.id}-${index}`}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex items-center gap-3 py-3"
              >
                <div
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-black',
                    index < 3
                      ? `bg-gradient-to-br ${medals[index]} text-white`
                      : 'bg-white/5 text-[var(--text-muted)]',
                  )}
                >
                  {index + 1}
                </div>

                <Link
                  href={`/profile/${entry.username}`}
                  className="min-w-0 flex-1 hover:text-cyan-300"
                >
                  <p className="truncate font-semibold">{entry.username}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Level {entry.level}
                    {entry.bets !== undefined && ` · ${entry.bets} bets`}
                    {entry.game && ` · ${GAME_LABELS[entry.game] ?? entry.game}`}
                  </p>
                </Link>

                <div className="text-right">
                  {board === 'level' ? (
                    <Badge color="purple">{entry.xp?.toLocaleString()} XP</Badge>
                  ) : (
                    <>
                      <p
                        className={cn(
                          'font-bold',
                          board === 'wins' ? 'text-emerald-400' : 'text-amber-300',
                        )}
                      >
                        {board === 'wins' ? '+' : ''}
                        {formatCoins(entry.value ?? 0)}
                      </p>
                      {entry.multiplier !== undefined && (
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatMultiplier(entry.multiplier)}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
