'use client';

import { useState } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Button, Card, Badge } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { formatCoins, formatMultiplier } from '@/lib/utils';

interface WheelResult {
  index: number;
  segment: { multiplier: number; color: string };
  segments: { multiplier: number; color: string; weight: number }[];
  multiplier: number;
  won: boolean;
  payout: string;
  profit: string;
  balance: string;
  serverSeedHash: string;
  nonce: number;
}

/** Fallback segment layout so the wheel renders before the first spin. */
const DEFAULT_SEGMENTS = [
  { multiplier: 0, color: '#374151' },
  { multiplier: 1.5, color: '#22d3ee' },
  { multiplier: 1.7, color: '#38bdf8' },
  { multiplier: 2, color: '#a855f7' },
  { multiplier: 3, color: '#ec4899' },
  { multiplier: 5, color: '#f59e0b' },
  { multiplier: 10, color: '#ef4444' },
  { multiplier: 50, color: '#fde047' },
];

export default function WheelPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<WheelResult>();
  const playSound = useSound();
  const controls = useAnimation();

  const [wager, setWager] = useState(1000);
  const [result, setResult] = useState<WheelResult | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [history, setHistory] = useState<number[]>([]);

  const segments = result?.segments ?? DEFAULT_SEGMENTS;
  const sliceAngle = 360 / segments.length;

  async function spin() {
    if (spinning || loading) return;
    setSpinning(true);
    setResult(null);
    playSound('flip');

    const data = await call('/api/games/wheel', { wager: String(wager) });
    if (!data) {
      setSpinning(false);
      return;
    }

    // Land the pointer on the segment the server chose.
    const target = 360 * 6 + (360 - (data.index * sliceAngle + sliceAngle / 2));
    const next = rotation + target;
    setRotation(next);

    await controls.start({
      rotate: next,
      transition: { duration: 4, ease: [0.15, 0.85, 0.3, 1] },
    });

    setSpinning(false);
    setResult(data);
    setHistory((prev) => [data.multiplier, ...prev].slice(0, 12));

    if (data.won) {
      playSound(data.multiplier >= 5 ? 'bigwin' : 'win');
      const { confettiForMultiplier } = await import('@/lib/confetti');
      confettiForMultiplier(data.multiplier);
    } else {
      playSound('lose');
    }
  }

  return (
    <GameShell
      title="Wheel"
      emoji="🎡"
      description="Spin for up to 50× your bet"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={spinning}>
            <Button
              className="w-full"
              size="lg"
              loading={loading || spinning}
              disabled={!session?.user || wager < 100}
              onClick={spin}
            >
              Spin for {formatCoins(wager)}
            </Button>
            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          <Card>
            <h3 className="mb-2 text-sm font-bold">Segments</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {segments.map((segment, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span
                    className="size-3 rounded-full"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span>{segment.multiplier === 0 ? 'Bust' : `${segment.multiplier}×`}</span>
                </div>
              ))}
            </div>
          </Card>

          <FairnessPanel serverSeedHash={result?.serverSeedHash} nonce={result?.nonce} />
        </>
      }
    >
      <Card className="flex min-h-[30rem] flex-col items-center justify-center gap-6 p-6">
        <div className="relative">
          {/* Pointer */}
          <div className="absolute left-1/2 top-0 z-10 -ml-3 -mt-1 size-0 border-x-12 border-t-20 border-x-transparent border-t-cyan-400 drop-shadow-lg" />

          <motion.div
            animate={controls}
            className="relative size-72 rounded-full border-4 border-white/10 shadow-2xl sm:size-80"
            style={{
              background: `conic-gradient(${segments
                .map(
                  (segment, index) =>
                    `${segment.color} ${index * sliceAngle}deg ${(index + 1) * sliceAngle}deg`,
                )
                .join(', ')})`,
            }}
          >
            {segments.map((segment, index) => (
              <div
                key={index}
                className="absolute left-1/2 top-1/2 origin-left text-xs font-black text-white drop-shadow"
                style={{
                  transform: `rotate(${index * sliceAngle + sliceAngle / 2}deg) translateX(80px)`,
                }}
              >
                {segment.multiplier === 0 ? '—' : `${segment.multiplier}×`}
              </div>
            ))}

            <div className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white/20 bg-slate-900 text-2xl">
              🎡
            </div>
          </motion.div>
        </div>

        <div className="h-14 text-center">
          {result && !spinning && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
              <p
                className={`text-2xl font-black ${result.won ? 'text-emerald-400' : 'text-rose-400'}`}
              >
                {result.won ? `+${formatCoins(result.profit)}` : `${formatCoins(result.profit)}`}
              </p>
              <p className="text-sm text-[var(--text-muted)]">
                Landed on {formatMultiplier(result.multiplier)}
              </p>
            </motion.div>
          )}
        </div>

        {history.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {history.map((multiplier, index) => (
              <Badge key={index} color={multiplier >= 2 ? 'green' : multiplier > 0 ? 'amber' : 'rose'}>
                {multiplier.toFixed(2)}×
              </Badge>
            ))}
          </div>
        )}
      </Card>
    </GameShell>
  );
}
