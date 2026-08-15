'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Button, Card } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { formatCoins, formatMultiplier } from '@/lib/utils';

interface FlipResult {
  outcome: 'heads' | 'tails';
  won: boolean;
  multiplier: number;
  payout: string;
  profit: string;
  balance: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

/** Coin Flip with a 3D flip animation driven by the server result. */
export default function CoinFlipPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<FlipResult>();
  const playSound = useSound();

  const [wager, setWager] = useState(1000);
  const [pick, setPick] = useState<'heads' | 'tails'>('heads');
  const [result, setResult] = useState<FlipResult | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [history, setHistory] = useState<('heads' | 'tails')[]>([]);

  async function flip() {
    if (loading || flipping) return;
    setFlipping(true);
    setResult(null);
    playSound('flip');

    const data = await call('/api/games/coinflip', { wager: String(wager), pick });

    // Let the animation run before revealing the outcome.
    setTimeout(() => {
      setFlipping(false);
      if (data) {
        setResult(data);
        setHistory((prev) => [data.outcome, ...prev].slice(0, 12));
        if (data.won) playSound(data.multiplier >= 2 ? 'win' : 'cash');
        else playSound('lose');
      }
    }, 1100);
  }

  const face = flipping ? null : (result?.outcome ?? pick);

  return (
    <GameShell
      title="Coin Flip"
      emoji="🪙"
      description="Pick a side and double up"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={loading || flipping}>
            <div className="grid grid-cols-2 gap-2">
              {(['heads', 'tails'] as const).map((side) => (
                <button
                  key={side}
                  disabled={loading || flipping}
                  onClick={() => setPick(side)}
                  className={`rounded-xl border py-3 text-sm font-bold capitalize transition-all ${
                    pick === side
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300 glow-cyan'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                  }`}
                >
                  {side === 'heads' ? '👑' : '⚡'} {side}
                </button>
              ))}
            </div>

            <Button
              className="w-full"
              size="lg"
              loading={loading || flipping}
              disabled={!session?.user || wager < 100}
              onClick={flip}
            >
              Flip for {formatCoins(wager)}
            </Button>

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          <FairnessPanel
            serverSeedHash={result?.serverSeedHash}
            clientSeed={result?.clientSeed}
            nonce={result?.nonce}
          />
        </>
      }
    >
      <Card className="flex min-h-[26rem] flex-col items-center justify-center gap-8">
        <div className="perspective-[1000px]">
          <motion.div
            animate={
              flipping
                ? { rotateY: [0, 1800], scale: [1, 1.15, 1] }
                : { rotateY: face === 'tails' ? 180 : 0 }
            }
            transition={flipping ? { duration: 1.1, ease: 'easeOut' } : { duration: 0.4 }}
            className="relative size-40 rounded-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <div
              className="absolute inset-0 flex items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-6xl shadow-2xl shadow-amber-500/40"
              style={{ backfaceVisibility: 'hidden' }}
            >
              👑
            </div>
            <div
              className="absolute inset-0 flex items-center justify-center rounded-full bg-gradient-to-br from-slate-300 to-slate-600 text-6xl shadow-2xl shadow-slate-500/40"
              style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
            >
              ⚡
            </div>
          </motion.div>
        </div>

        <div className="h-16 text-center">
          {result && !flipping && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <p
                className={`text-2xl font-black ${result.won ? 'text-emerald-400' : 'text-rose-400'}`}
              >
                {result.won ? `+${formatCoins(result.profit)}` : formatCoins(result.profit)}
              </p>
              <p className="text-sm text-[var(--text-muted)]">
                Landed on <strong className="capitalize">{result.outcome}</strong>
                {result.won && ` · ${formatMultiplier(result.multiplier)}`}
              </p>
            </motion.div>
          )}
        </div>

        {history.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {history.map((side, index) => (
              <span
                key={index}
                className={`flex size-8 items-center justify-center rounded-full text-sm ${
                  side === 'heads' ? 'bg-amber-500/20' : 'bg-slate-500/20'
                }`}
              >
                {side === 'heads' ? '👑' : '⚡'}
              </span>
            ))}
          </div>
        )}
      </Card>
    </GameShell>
  );
}
