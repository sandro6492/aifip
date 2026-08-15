'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Users, Dices, Coins, Trophy } from 'lucide-react';
import { apiFetch, GAME_LABELS } from '@/lib/utils';
import { CountUp } from '@/components/ui/count-up';
import { Card } from '@/components/ui';

interface Stats {
  users: number;
  totalBets: number;
  totalWagered: string;
  biggestWin: { amount: string; username: string; game: string } | null;
}

/** Statistic cards — every figure is a live aggregate of real rows. */
export function StatsCards() {
  const { data } = useQuery({
    queryKey: ['stats'],
    refetchInterval: 30_000,
    queryFn: () => apiFetch<Stats>('/api/stats'),
  });

  const cards = [
    {
      icon: Users,
      label: 'Registered players',
      value: data?.users ?? 0,
      color: 'from-cyan-500 to-blue-600',
    },
    {
      icon: Dices,
      label: 'Bets placed',
      value: data?.totalBets ?? 0,
      color: 'from-purple-500 to-fuchsia-600',
    },
    {
      icon: Coins,
      label: 'Coins wagered',
      value: Number(data?.totalWagered ?? 0),
      color: 'from-amber-500 to-orange-600',
      compact: true,
    },
    {
      icon: Trophy,
      label: data?.biggestWin
        ? `Biggest win · ${GAME_LABELS[data.biggestWin.game] ?? data.biggestWin.game}`
        : 'Biggest win',
      value: Number(data?.biggestWin?.amount ?? 0),
      color: 'from-emerald-500 to-green-600',
      compact: true,
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.08 }}
          >
            <Card hover className="relative overflow-hidden">
              <div
                className={`absolute -right-6 -top-6 size-24 rounded-full bg-gradient-to-br ${card.color} opacity-20 blur-2xl`}
              />
              <div
                className={`mb-3 inline-flex rounded-xl bg-gradient-to-br ${card.color} p-2.5`}
              >
                <card.icon className="size-5 text-white" />
              </div>
              <p className="text-2xl font-black">
                <CountUp value={card.value} compact={card.compact} />
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{card.label}</p>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
