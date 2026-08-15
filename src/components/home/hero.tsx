'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Sparkles, ShieldCheck, Zap } from 'lucide-react';
import { Button } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { ParticleBackground } from '@/components/ui/particles';
import { apiFetch } from '@/lib/utils';
import { useOnlineStore } from '@/store';

/** Animated hero with the real live-player counter. */
export function Hero() {
  const socketOnline = useOnlineStore((s) => s.total);

  // REST fallback for the first paint / when the socket has not connected yet.
  const { data: online } = useQuery({
    queryKey: ['online'],
    refetchInterval: 20_000,
    queryFn: () => apiFetch<{ users: number; total: number }>('/api/online'),
  });

  const liveCount = socketOnline || online?.total || 0;

  return (
    <section className="relative overflow-hidden">
      <div className="gradient-mesh absolute inset-0" />
      <ParticleBackground density={70} />

      {/* Floating orbs */}
      <div className="pointer-events-none absolute -left-32 top-10 size-96 animate-float rounded-full bg-cyan-500/10 blur-3xl" />
      <div
        className="pointer-events-none absolute -right-32 top-40 size-96 animate-float rounded-full bg-purple-500/10 blur-3xl"
        style={{ animationDelay: '2s' }}
      />

      <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-32">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-3xl text-center"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold text-cyan-300"
          >
            <Sparkles className="size-3.5" />
            9 provably fair games · live results
          </motion.div>

          <h1 className="text-4xl font-black leading-tight sm:text-6xl lg:text-7xl">
            <span className="block">Play. Win.</span>
            <span className="neon-text block">Cash out.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base text-[var(--text-muted)] sm:text-lg">
            A virtual coin economy with real stakes on the books. Buy coins at{' '}
            <strong className="text-cyan-300">1,000 coins per $1</strong> and withdraw them back to
            crypto at the same rate.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup">
              <Button size="lg" icon={<Zap className="size-4" />}>
                Create free account
              </Button>
            </Link>
            <Link href="/games">
              <Button size="lg" variant="secondary" icon={<ArrowRight className="size-4" />}>
                Browse games
              </Button>
            </Link>
          </div>

          {/* Live player counter — real sessions only */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="mt-10 inline-flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-5 py-3"
          >
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
            </span>
            <span className="text-sm">
              <CountUp value={liveCount} className="font-bold text-emerald-300" />{' '}
              <span className="text-[var(--text-muted)]">players online right now</span>
            </span>
          </motion.div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-cyan-400" />
              Verifiable server seeds
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-cyan-400" />
              No bots, no fake stats
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-cyan-400" />
              Crypto payouts
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
