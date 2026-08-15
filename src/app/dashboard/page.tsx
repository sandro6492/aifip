'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Coins, TrendingUp, Dices, Percent, ArrowRight, Wallet } from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { apiFetch, formatCoins, formatMultiplier, timeAgo, GAME_LABELS } from '@/lib/utils';

interface ProfileData {
  user: { level: number; xp: number; xpForCurrentLevel: number; xpForNextLevel: number };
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
    payout: string;
    profit: string;
    multiplier: number;
    status: string;
    settledAt: string;
  }[];
}

/** Dashboard overview — real per-user aggregates. */
export default function DashboardPage() {
  const { data: session } = useSession();
  const username = session?.user?.username;

  const { data: balance } = useQuery({
    queryKey: ['balance'],
    queryFn: () => apiFetch<{ coins: string; usdValue: number }>('/api/wallet/balance'),
  });

  const { data: profile } = useQuery({
    queryKey: ['profile', username],
    enabled: Boolean(username),
    queryFn: () => apiFetch<ProfileData>(`/api/profile/${username}`),
  });

  const stats = profile?.stats;
  const user = profile?.user;

  const xpProgress = user
    ? Math.min(
        100,
        ((user.xp - user.xpForCurrentLevel) /
          Math.max(1, user.xpForNextLevel - user.xpForCurrentLevel)) *
          100,
      )
    : 0;

  const cards = [
    {
      icon: Coins,
      label: 'Balance',
      value: Number(balance?.coins ?? 0),
      sub: `≈ $${(balance?.usdValue ?? 0).toFixed(2)} withdrawable`,
      color: 'from-amber-500 to-orange-600',
    },
    {
      icon: Dices,
      label: 'Bets placed',
      value: stats?.totalBets ?? 0,
      sub: `${stats?.wins ?? 0}W / ${stats?.losses ?? 0}L`,
      color: 'from-cyan-500 to-blue-600',
    },
    {
      icon: TrendingUp,
      label: 'Total wagered',
      value: Number(stats?.totalWagered ?? 0),
      sub: stats?.favouriteGame
        ? `Favourite: ${GAME_LABELS[stats.favouriteGame] ?? stats.favouriteGame}`
        : 'No favourite yet',
      color: 'from-purple-500 to-fuchsia-600',
      compact: true,
    },
    {
      icon: Percent,
      label: 'Win rate',
      value: stats?.winRate ?? 0,
      sub: `Net ${formatCoins(stats?.netProfit ?? 0)} coins`,
      color: 'from-emerald-500 to-green-600',
      suffix: '%',
      decimals: 1,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">
            Welcome back, <span className="neon-text">{username}</span>
          </h1>
          <p className="text-sm text-[var(--text-muted)]">Here&apos;s your real activity so far</p>
        </div>
        <Link href="/wallet/deposit">
          <Button icon={<Wallet className="size-4" />}>Deposit</Button>
        </Link>
      </div>

      {/* Level progress */}
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <Badge color="purple">Level {user?.level ?? 1}</Badge>
          <span className="text-xs text-[var(--text-muted)]">
            {user?.xp ?? 0} / {user?.xpForNextLevel ?? 100} XP
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white/5">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${xpProgress}%` }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-purple-500"
          />
        </div>
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Earn XP on every coin wagered — win or lose.
        </p>
      </Card>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06 }}
          >
            <Card hover className="relative overflow-hidden">
              <div
                className={`absolute -right-6 -top-6 size-20 rounded-full bg-gradient-to-br ${card.color} opacity-20 blur-2xl`}
              />
              <div className={`mb-2 inline-flex rounded-lg bg-gradient-to-br ${card.color} p-2`}>
                <card.icon className="size-4 text-white" />
              </div>
              <p className="text-xl font-black">
                <CountUp
                  value={card.value}
                  compact={card.compact}
                  suffix={card.suffix}
                  decimals={card.decimals}
                />
              </p>
              <p className="text-xs text-[var(--text-muted)]">{card.label}</p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">{card.sub}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Recent bets */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold">Recent bets</h2>
          <Link
            href="/dashboard/history"
            className="flex items-center gap-1 text-xs text-cyan-400 hover:underline"
          >
            View all <ArrowRight className="size-3" />
          </Link>
        </div>

        {!profile?.history.length ? (
          <EmptyState
            title="No bets yet"
            description="Play any game and your full history appears here."
            action={
              <Link href="/games">
                <Button size="sm">Browse games</Button>
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-white/5">
            {profile.history.slice(0, 8).map((bet) => (
              <div key={bet.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {GAME_LABELS[bet.gameKey] ?? bet.gameKey}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatCoins(bet.wager)} · {timeAgo(bet.settledAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-sm font-bold ${
                      Number(bet.profit) > 0
                        ? 'text-emerald-400'
                        : Number(bet.profit) < 0
                          ? 'text-rose-400'
                          : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {Number(bet.profit) > 0 ? '+' : ''}
                    {formatCoins(bet.profit)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatMultiplier(bet.multiplier)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
