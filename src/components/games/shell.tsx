'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { motion } from 'framer-motion';
import { ArrowLeft, ShieldCheck, Coins } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Card, Badge } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { useBalanceStore } from '@/store';
import { cn, formatCoins } from '@/lib/utils';

/** Shared chrome for every game page: header, balance, and layout slots. */
export function GameShell({
  title,
  emoji,
  description,
  children,
  sidebar,
}: {
  title: string;
  emoji: string;
  description: string;
  children: ReactNode;
  sidebar: ReactNode;
}) {
  const coins = useBalanceStore((s) => s.coins);
  const { data: session } = useSession();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/games"
            className="rounded-xl p-2 text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <span className="text-4xl">{emoji}</span>
          <div>
            <h1 className="text-2xl font-black">{title}</h1>
            <p className="text-sm text-[var(--text-muted)]">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge color="cyan">
            <ShieldCheck className="size-3" />
            Provably fair
          </Badge>
          {session?.user && (
            <div className="glass flex items-center gap-2 rounded-xl px-3 py-2">
              <Coins className="size-4 text-amber-400" />
              <CountUp value={Number(coins)} className="font-bold" />
            </div>
          )}
        </div>
      </div>

      {!session?.user && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-cyan-500/30 bg-cyan-500/5">
          <p className="text-sm">
            <strong>Sign in to play.</strong>{' '}
            <span className="text-[var(--text-muted)]">
              Bets, balances and results are stored against your real account.
            </span>
          </p>
          <div className="flex gap-2">
            <Link href="/login">
              <Button size="sm" variant="secondary">
                Log in
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Sign up</Button>
            </Link>
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="order-2 lg:order-1">{children}</div>
        <div className="order-1 space-y-4 lg:order-2">{sidebar}</div>
      </div>
    </div>
  );
}

/** Wager input with quick-adjust buttons, shared by all games. */
export function BetControls({
  wager,
  setWager,
  disabled,
  max,
  children,
}: {
  wager: number;
  setWager: (value: number) => void;
  disabled?: boolean;
  max?: number;
  children?: ReactNode;
}) {
  const coins = useBalanceStore((s) => s.coins);
  const ceiling = max ?? Number(coins);

  return (
    <Card className="space-y-3">
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
          Bet amount (coins)
        </label>
        <input
          type="number"
          min={100}
          step={100}
          value={wager}
          disabled={disabled}
          onChange={(e) => setWager(Math.max(0, Math.floor(Number(e.target.value))))}
          className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 font-bold focus:border-cyan-400/60 focus:outline-none disabled:opacity-50"
        />
      </div>

      <div className="grid grid-cols-4 gap-2">
        {[
          { label: '½', fn: () => Math.max(100, Math.floor(wager / 2)) },
          { label: '2×', fn: () => wager * 2 },
          { label: '+1K', fn: () => wager + 1000 },
          { label: 'Max', fn: () => Math.max(100, Math.floor(ceiling)) },
        ].map((action) => (
          <button
            key={action.label}
            disabled={disabled}
            onClick={() => setWager(action.fn())}
            className={cn(
              'rounded-lg border border-white/10 bg-white/[0.03] py-1.5 text-xs font-semibold',
              'transition-colors hover:border-cyan-400/40 hover:bg-cyan-500/10 disabled:opacity-50',
            )}
          >
            {action.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Balance: {formatCoins(coins)} coins
      </p>

      {children}
    </Card>
  );
}

/** Displays the seed commitment for the current round. */
export function FairnessPanel({
  serverSeedHash,
  clientSeed,
  nonce,
  serverSeed,
}: {
  serverSeedHash?: string;
  clientSeed?: string;
  nonce?: number;
  serverSeed?: string;
}) {
  if (!serverSeedHash) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <Card className="space-y-2 text-xs">
        <div className="flex items-center gap-2 font-semibold">
          <ShieldCheck className="size-4 text-cyan-400" />
          Round fairness
        </div>
        <Row label="Server seed hash" value={serverSeedHash} />
        {clientSeed && <Row label="Client seed" value={clientSeed} />}
        {nonce !== undefined && <Row label="Nonce" value={String(nonce)} />}
        {serverSeed && <Row label="Server seed (revealed)" value={serverSeed} />}
        <Link href="/fairness" className="block pt-1 text-cyan-400 hover:underline">
          Verify or rotate your seeds →
        </Link>
      </Card>
    </motion.div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[var(--text-muted)]">{label}</p>
      <p className="break-all font-mono text-[10px] text-[var(--text-primary)]">{value}</p>
    </div>
  );
}
