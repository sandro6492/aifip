'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp } from 'lucide-react';
import { apiFetch, formatCoins, formatMultiplier, GAME_LABELS, timeAgo } from '@/lib/utils';
import { useSocketEvent } from '@/hooks/use-socket';
import { EmptyState } from '@/components/ui';

interface WinEvent {
  id: string;
  username: string;
  game: string;
  wager: string;
  payout: string;
  profit: string;
  multiplier: number;
  createdAt: string;
}

/**
 * Live win feed.
 * Seeded from real settled bets in the DB and appended to over Socket.io.
 * If nobody has won yet, it honestly shows an empty state.
 */
export function LiveFeed() {
  const [wins, setWins] = useState<WinEvent[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['feed'],
    queryFn: () => apiFetch<WinEvent[]>('/api/feed?take=15'),
  });

  useEffect(() => {
    if (data) setWins(data);
  }, [data]);

  useSocketEvent<WinEvent>('win', (payload) => {
    setWins((prev) => [payload, ...prev].slice(0, 15));
  });

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-2">
          <TrendingUp className="size-5 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold">Live wins</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Real payouts, streamed as they happen
          </p>
        </div>
      </div>

      <div className="glass overflow-hidden rounded-2xl">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />
            ))}
          </div>
        ) : wins.length === 0 ? (
          <EmptyState
            title="No wins yet"
            description="Be the first player to hit a payout — this feed only shows real results."
          />
        ) : (
          <div className="divide-y divide-white/5">
            <AnimatePresence initial={false}>
              {wins.map((win) => (
                <motion.div
                  key={win.id}
                  layout
                  initial={{ opacity: 0, x: -20, backgroundColor: 'rgba(34,197,94,0.12)' }}
                  animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(0,0,0,0)' }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4 }}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500 to-cyan-500 text-xs font-bold text-white">
                    {win.username[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{win.username}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {GAME_LABELS[win.game] ?? win.game} · {timeAgo(win.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-emerald-400">
                      +{formatCoins(win.profit)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatMultiplier(win.multiplier)}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  );
}
