'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Button, Card, Badge } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { formatCoins, formatMultiplier, cn } from '@/lib/utils';

interface DiceResult {
  roll: number;
  target: number;
  direction: 'over' | 'under';
  won: boolean;
  winChance: number;
  multiplier: number;
  payout: string;
  profit: string;
  balance: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

/** Dice: slider-driven target with live win-chance and payout preview. */
export default function DicePage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<DiceResult>();

  const [wager, setWager] = useState(1000);
  const [target, setTarget] = useState(50);
  const [direction, setDirection] = useState<'over' | 'under'>('over');
  const [result, setResult] = useState<DiceResult | null>(null);
  const [history, setHistory] = useState<DiceResult[]>([]);

  const winChance = direction === 'over' ? 100 - target : target;
  const preview = (100 / winChance) * 0.98;

  async function roll() {
    const data = await call(
      '/api/games/dice',
      { wager: String(wager), target, direction },
      { celebrate: true },
    );
    if (data) {
      setResult(data);
      setHistory((prev) => [data, ...prev].slice(0, 10));
    }
  }

  return (
    <GameShell
      title="Dice"
      emoji="🎲"
      description="Roll over or under your target"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={loading}>
            <div className="grid grid-cols-2 gap-2">
              {(['under', 'over'] as const).map((dir) => (
                <button
                  key={dir}
                  onClick={() => setDirection(dir)}
                  className={cn(
                    'rounded-xl border py-2.5 text-sm font-bold capitalize transition-all',
                    direction === dir
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                  )}
                >
                  Roll {dir}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/20 p-3 text-center text-xs">
              <div>
                <p className="text-[var(--text-muted)]">Win chance</p>
                <p className="font-bold text-cyan-300">{winChance.toFixed(2)}%</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Payout</p>
                <p className="font-bold text-emerald-300">{formatMultiplier(preview)}</p>
              </div>
            </div>

            <Button
              className="w-full"
              size="lg"
              loading={loading}
              disabled={!session?.user || wager < 100}
              onClick={roll}
            >
              Roll for {formatCoins(wager)}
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
      <Card className="space-y-8 p-6">
        {/* Result readout */}
        <div className="flex min-h-24 items-center justify-center">
          {result ? (
            <motion.div
              key={result.nonce}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <p
                className={cn(
                  'text-6xl font-black tabular-nums',
                  result.won ? 'text-emerald-400' : 'text-rose-400',
                )}
              >
                {result.roll.toFixed(2)}
              </p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {result.won ? `Won ${formatCoins(result.payout)}` : `Lost ${formatCoins(wager)}`}
              </p>
            </motion.div>
          ) : (
            <p className="text-5xl font-black text-slate-700">00.00</p>
          )}
        </div>

        {/* Slider track */}
        <div className="px-2">
          <div className="relative h-4 rounded-full bg-slate-800">
            <div
              className={cn(
                'absolute inset-y-0 rounded-full',
                direction === 'over'
                  ? 'right-0 bg-gradient-to-r from-emerald-600 to-emerald-400'
                  : 'left-0 bg-gradient-to-r from-emerald-400 to-emerald-600',
              )}
              style={{ width: `${direction === 'over' ? 100 - target : target}%` }}
            />
            {result && (
              <motion.div
                initial={{ left: '50%' }}
                animate={{ left: `${result.roll}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 14 }}
                className="absolute -top-2 z-10 -ml-2 size-8 rounded-lg border-2 border-white bg-cyan-500 shadow-lg"
              />
            )}
          </div>

          <input
            type="range"
            min={2}
            max={98}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="mt-4 w-full accent-cyan-500"
          />
          <div className="mt-1 flex justify-between text-xs text-[var(--text-muted)]">
            <span>0</span>
            <span className="font-bold text-cyan-300">Target {target}</span>
            <span>100</span>
          </div>
        </div>

        {/* Recent rolls */}
        {history.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {history.map((h, index) => (
              <Badge key={index} color={h.won ? 'green' : 'rose'}>
                {h.roll.toFixed(2)}
              </Badge>
            ))}
          </div>
        )}
      </Card>
    </GameShell>
  );
}
