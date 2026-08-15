'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { GAMES } from '@/lib/constants';
import { Card, Badge } from '@/components/ui';
import { apiFetch, formatCompact, GAME_LABELS } from '@/lib/utils';

/** Game lobby with real per-game play counts. */
export default function GamesPage() {
  const { data: stats } = useQuery({
    queryKey: ['stats'],
    queryFn: () => apiFetch<{ popularGames: { game: string; plays: number }[] }>('/api/stats'),
  });

  const plays = new Map(stats?.popularGames.map((g) => [g.game, g.plays]) ?? []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-black">
          Game <span className="neon-text">lobby</span>
        </h1>
        <p className="mt-2 text-[var(--text-muted)]">
          Nine games, all provably fair and settled server-side
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game, index) => (
          <motion.div
            key={game.key}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Link href={`/games/${game.slug}`}>
              <Card hover className="group relative h-full overflow-hidden">
                <div className="absolute -right-10 -top-10 size-32 rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 blur-2xl" />
                <div className="relative">
                  <span className="block text-5xl transition-transform duration-300 group-hover:scale-110">
                    {game.emoji}
                  </span>
                  <h2 className="mt-4 text-lg font-bold">{GAME_LABELS[game.key]}</h2>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge color="slate">{(game.houseEdge * 100).toFixed(1)}% edge</Badge>
                    <Badge color="cyan">{formatCompact(plays.get(game.key) ?? 0)} plays</Badge>
                  </div>
                </div>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
