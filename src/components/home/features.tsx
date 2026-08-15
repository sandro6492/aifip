'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ShieldCheck, Gauge, Wallet, Trophy, Gift, Users } from 'lucide-react';
import { Card } from '@/components/ui';
import { GAMES, COINS_PER_USD } from '@/lib/constants';

/** Game grid + feature highlights + FAQ. */

export function GameGrid() {
  return (
    <section id="games" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-black sm:text-4xl">
          Nine ways to <span className="neon-text">play</span>
        </h2>
        <p className="mt-2 text-[var(--text-muted)]">
          Every result is computed server-side and verifiable
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game, index) => (
          <motion.div
            key={game.key}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.05 }}
          >
            <Link href={`/games/${game.slug}`}>
              <Card hover className="group relative h-full overflow-hidden">
                <div className="absolute -right-8 -top-8 size-28 rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 blur-2xl transition-opacity group-hover:opacity-100" />
                <div className="relative flex items-start gap-4">
                  <span className="text-4xl transition-transform duration-300 group-hover:scale-110">
                    {game.emoji}
                  </span>
                  <div>
                    <h3 className="font-bold">{game.name}</h3>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {(game.houseEdge * 100).toFixed(1)}% house edge
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Provably fair',
    body: 'Server seeds are hashed before you play and revealed on rotation, so you can recompute any result yourself.',
  },
  {
    icon: Gauge,
    title: 'Server-side results',
    body: 'Outcomes are decided in the API, never in your browser. The client cannot influence a roll.',
  },
  {
    icon: Wallet,
    title: `1,000 coins = $1`,
    body: `Deposit by card or crypto at ${COINS_PER_USD.toLocaleString()} coins per dollar and withdraw back to crypto at the exact same rate.`,
  },
  {
    icon: Trophy,
    title: 'Honest leaderboards',
    body: 'Rankings are aggregated from real bets. No bot padding — an empty board stays empty.',
  },
  {
    icon: Gift,
    title: 'Rewards that add up',
    body: 'Daily streaks, promo codes, missions, achievements and XP levels — all tracked in the database.',
  },
  {
    icon: Users,
    title: 'Built to be social',
    body: 'Global chat, friends, notifications and a referral program with a live win feed.',
  },
];

export function Features() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-black sm:text-4xl">Why AIFIP</h2>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature, index) => (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.06 }}
          >
            <Card hover className="h-full">
              <div className="mb-3 inline-flex rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 p-2.5">
                <feature.icon className="size-5 text-cyan-300" />
              </div>
              <h3 className="font-bold">{feature.title}</h3>
              <p className="mt-2 text-sm text-[var(--text-muted)]">{feature.body}</p>
            </Card>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
