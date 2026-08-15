'use client';

import { use } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Trophy, Package, Dices, TrendingUp, Percent, Calendar } from 'lucide-react';
import { Card, Badge, EmptyState, Spinner } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { apiFetch, formatCoins, formatMultiplier, timeAgo, GAME_LABELS, cn } from '@/lib/utils';
import { RARITY_META } from '@/lib/constants';

interface Profile {
  user: {
    username: string;
    level: number;
    xp: number;
    xpForCurrentLevel: number;
    xpForNextLevel: number;
    createdAt: string;
    banned: boolean;
  };
  stats: {
    totalBets: number;
    totalWagered: string;
    netProfit: string;
    wins: number;
    losses: number;
    winRate: number;
    favouriteGame: string | null;
  };
  history: {
    id: string;
    gameKey: string;
    wager: string;
    profit: string;
    multiplier: number;
    settledAt: string;
  }[];
  achievements: { key: string; name: string; description: string; unlockedAt: string }[];
  inventory: { id: string; name: string; rarity: keyof typeof RARITY_META; value: string }[];
}

/** Public player profile with real stats, history, achievements and inventory. */
export default function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);

  const { data, isLoading, error } = useQuery({
    queryKey: ['profile', username],
    queryFn: () => apiFetch<Profile>(`/api/profile/${username}`),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <EmptyState title="Player not found" description="No account exists with that username." />
      </div>
    );
  }

  const { user, stats } = data;
  const xpProgress = Math.min(
    100,
    ((user.xp - user.xpForCurrentLevel) /
      Math.max(1, user.xpForNextLevel - user.xpForCurrentLevel)) *
      100,
  );

  const cards = [
    { icon: Dices, label: 'Total bets', value: stats.totalBets },
    { icon: TrendingUp, label: 'Total wagered', value: Number(stats.totalWagered), compact: true },
    { icon: Percent, label: 'Win rate', value: stats.winRate, suffix: '%', decimals: 1 },
    { icon: Trophy, label: 'Achievements', value: data.achievements.length },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      {/* Header */}
      <Card className="relative overflow-hidden">
        <div className="absolute -right-16 -top-16 size-48 rounded-full bg-purple-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="flex size-20 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-cyan-500 text-3xl font-black text-white">
            {user.username[0]?.toUpperCase()}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black">{user.username}</h1>
              <Badge color="purple">Level {user.level}</Badge>
              {user.banned && <Badge color="rose">Banned</Badge>}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Calendar className="size-3" />
              Joined {timeAgo(user.createdAt)}
              {stats.favouriteGame &&
                ` · Favourite: ${GAME_LABELS[stats.favouriteGame] ?? stats.favouriteGame}`}
            </p>

            <div className="mt-3 h-2 max-w-sm overflow-hidden rounded-full bg-white/5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${xpProgress}%` }}
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-purple-500"
              />
            </div>
            <p className="mt-1 text-[10px] text-[var(--text-muted)]">
              {user.xp.toLocaleString()} / {user.xpForNextLevel.toLocaleString()} XP
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs text-[var(--text-muted)]">Net profit</p>
            <p
              className={cn(
                'text-2xl font-black',
                Number(stats.netProfit) >= 0 ? 'text-emerald-400' : 'text-rose-400',
              )}
            >
              {Number(stats.netProfit) > 0 ? '+' : ''}
              {formatCoins(stats.netProfit)}
            </p>
          </div>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card hover>
              <card.icon className="mb-2 size-5 text-cyan-400" />
              <p className="text-xl font-black">
                <CountUp
                  value={card.value}
                  compact={card.compact}
                  suffix={card.suffix}
                  decimals={card.decimals}
                />
              </p>
              <p className="text-xs text-[var(--text-muted)]">{card.label}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Match history */}
        <Card>
          <h2 className="mb-3 font-bold">Match history</h2>
          {!data.history.length ? (
            <EmptyState title="No bets yet" />
          ) : (
            <div className="max-h-96 divide-y divide-white/5 overflow-y-auto">
              {data.history.map((bet) => (
                <div key={bet.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {GAME_LABELS[bet.gameKey] ?? bet.gameKey}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatCoins(bet.wager)} · {timeAgo(bet.settledAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={cn(
                        'text-sm font-bold',
                        Number(bet.profit) > 0 ? 'text-emerald-400' : 'text-rose-400',
                      )}
                    >
                      {Number(bet.profit) > 0 ? '+' : ''}
                      {formatCoins(bet.profit)}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {formatMultiplier(bet.multiplier)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-5">
          {/* Achievements */}
          <Card>
            <h2 className="mb-3 font-bold">Achievements</h2>
            {!data.achievements.length ? (
              <EmptyState title="None unlocked yet" />
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.achievements.map((achievement) => (
                  <Badge key={achievement.key} color="amber" className="py-1">
                    <Trophy className="size-3" />
                    {achievement.name}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          {/* Inventory */}
          <Card>
            <h2 className="mb-3 flex items-center gap-2 font-bold">
              <Package className="size-4 text-cyan-400" />
              Inventory ({data.inventory.length})
            </h2>
            {!data.inventory.length ? (
              <EmptyState title="Empty inventory" />
            ) : (
              <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto">
                {data.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border p-2 text-center"
                    style={{ borderColor: `${RARITY_META[item.rarity].color}55` }}
                  >
                    <span className="text-xl">🎁</span>
                    <p
                      className="truncate text-[10px] font-bold"
                      style={{ color: RARITY_META[item.rarity].color }}
                    >
                      {item.name}
                    </p>
                    <p className="text-[9px] text-[var(--text-muted)]">
                      {formatCoins(item.value)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
