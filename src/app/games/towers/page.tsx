'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Skull, Check } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { formatCoins, formatMultiplier, cn } from '@/lib/utils';

type Difficulty = 'easy' | 'medium' | 'hard';

interface StartResult {
  betId: string;
  difficulty: Difficulty;
  config: { cols: number; safe: number; rows: number };
  nextMultiplier: number;
  serverSeedHash: string;
  nonce: number;
}

interface PickResult {
  safe: boolean;
  column: number;
  safeColumns: number[];
  level?: number;
  multiplier?: number;
  nextMultiplier?: number;
  potentialPayout?: string;
  completed?: boolean;
  tower?: number[][];
  balance?: string;
  payout?: string;
  serverSeed?: string;
}

const ROWS = 8;

/** Towers: climb 8 rows, one wrong tile ends the run. */
export default function TowersPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<never>();
  const playSound = useSound();

  const [wager, setWager] = useState(1000);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [game, setGame] = useState<StartResult | null>(null);
  const [level, setLevel] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [multiplier, setMultiplier] = useState(1);
  const [nextMultiplier, setNextMultiplier] = useState(0);
  const [status, setStatus] = useState<'idle' | 'playing' | 'lost' | 'won'>('idle');
  const [tower, setTower] = useState<number[][]>([]);
  const [serverSeed, setServerSeed] = useState<string>();

  const cols = game?.config.cols ?? (difficulty === 'hard' ? 4 : 3);

  async function start() {
    const data = (await call('/api/games/towers/start', {
      wager: String(wager),
      difficulty,
    })) as StartResult | null;
    if (!data) return;
    setGame(data);
    setLevel(0);
    setPicks([]);
    setMultiplier(1);
    setNextMultiplier(data.nextMultiplier);
    setStatus('playing');
    setTower([]);
    setServerSeed(undefined);
    playSound('click');
  }

  async function pick(column: number) {
    if (status !== 'playing' || !game || loading) return;
    const data = (await call('/api/games/towers/pick', {
      betId: game.betId,
      column,
    })) as PickResult | null;
    if (!data) return;

    setPicks((prev) => [...prev, column]);

    if (!data.safe) {
      setStatus('lost');
      setTower(data.tower ?? []);
      setServerSeed(data.serverSeed);
      playSound('lose');
      return;
    }

    setLevel(data.level ?? 0);
    setMultiplier(data.multiplier ?? 1);
    setNextMultiplier(data.nextMultiplier ?? 0);
    playSound('reveal');

    if (data.completed) {
      setStatus('won');
      setTower(data.tower ?? []);
      setServerSeed(data.serverSeed);
    }
  }

  async function cashout() {
    if (status !== 'playing' || !game) return;
    const data = (await call(
      '/api/games/towers/cashout',
      { betId: game.betId },
      { celebrate: true },
    )) as (PickResult & { multiplier: number; payout: string }) | null;
    if (!data) return;
    setStatus('won');
    setMultiplier(data.multiplier);
    setTower(data.tower ?? []);
    setServerSeed(data.serverSeed);
  }

  return (
    <GameShell
      title="Towers"
      emoji="🗼"
      description="Climb eight floors without falling"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={status === 'playing'}>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as const).map((level) => (
                <button
                  key={level}
                  disabled={status === 'playing'}
                  onClick={() => setDifficulty(level)}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-bold capitalize transition-all disabled:opacity-50',
                    difficulty === level
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-white/10 bg-white/[0.03]',
                  )}
                >
                  {level}
                </button>
              ))}
            </div>

            {status === 'playing' ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-black/20 p-3 text-center">
                  <p className="text-xs text-[var(--text-muted)]">Floor {level} / {ROWS}</p>
                  <p className="text-xl font-black text-emerald-400">
                    {formatCoins(Math.floor(wager * multiplier))}
                  </p>
                  <p className="text-xs text-cyan-300">{formatMultiplier(multiplier)}</p>
                </div>
                <Button
                  className="w-full"
                  variant="success"
                  size="lg"
                  loading={loading}
                  disabled={level === 0}
                  onClick={cashout}
                >
                  Cash out
                </Button>
                {nextMultiplier > 0 && (
                  <p className="text-center text-xs text-[var(--text-muted)]">
                    Next floor: {formatMultiplier(nextMultiplier)}
                  </p>
                )}
              </div>
            ) : (
              <Button
                className="w-full"
                size="lg"
                loading={loading}
                disabled={!session?.user || wager < 100}
                onClick={start}
              >
                Start climb
              </Button>
            )}

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          <FairnessPanel
            serverSeedHash={game?.serverSeedHash}
            nonce={game?.nonce}
            serverSeed={serverSeed}
          />
        </>
      }
    >
      <Card className="p-4 sm:p-6">
        <div className="mx-auto flex max-w-md flex-col-reverse gap-2">
          {Array.from({ length: ROWS }, (_, row) => {
            const isCurrent = status === 'playing' && row === level;
            const isPast = row < level;
            const revealedRow = tower[row];

            return (
              <div key={row} className="flex items-center gap-2">
                <span className="w-6 text-right text-[10px] text-[var(--text-muted)]">
                  {row + 1}
                </span>
                <div
                  className="grid flex-1 gap-2"
                  style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: cols }, (_, col) => {
                    const chosen = picks[row] === col;
                    const safeHere = revealedRow?.includes(col);

                    return (
                      <motion.button
                        key={col}
                        whileHover={isCurrent ? { scale: 1.04 } : {}}
                        whileTap={isCurrent ? { scale: 0.95 } : {}}
                        disabled={!isCurrent}
                        onClick={() => pick(col)}
                        className={cn(
                          'flex h-11 items-center justify-center rounded-lg border text-sm font-bold transition-colors',
                          isPast && chosen
                            ? 'border-emerald-500/50 bg-emerald-500/20'
                            : revealedRow && chosen && !safeHere
                              ? 'border-rose-500/50 bg-rose-500/20'
                              : revealedRow && safeHere
                                ? 'border-emerald-500/25 bg-emerald-500/[0.07]'
                                : isCurrent
                                  ? 'border-cyan-400/50 bg-cyan-500/10 hover:bg-cyan-500/20'
                                  : 'border-white/5 bg-white/[0.02]',
                        )}
                      >
                        {isPast && chosen ? (
                          <Check className="size-4 text-emerald-400" />
                        ) : revealedRow && chosen && !safeHere ? (
                          <Skull className="size-4 text-rose-400" />
                        ) : null}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
          {status === 'lost'
            ? 'You fell — the safe path is now revealed.'
            : status === 'won'
              ? `Banked ${formatMultiplier(multiplier)}`
              : 'Pick one tile per floor to climb'}
        </p>
      </Card>
    </GameShell>
  );
}
