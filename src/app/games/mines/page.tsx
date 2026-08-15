'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Bomb, Gem } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { formatCoins, formatMultiplier, cn } from '@/lib/utils';

interface StartResult {
  betId: string;
  mineCount: number;
  nextMultiplier: number;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

interface RevealResult {
  hitMine: boolean;
  tile: number;
  revealed?: number[];
  mines?: number[];
  multiplier?: number;
  nextMultiplier?: number;
  potentialPayout?: string;
  cleared?: boolean;
  balance?: string;
  serverSeed?: string;
}

interface CashoutResult {
  multiplier: number;
  payout: string;
  balance: string;
  mines: number[];
  serverSeed: string;
}

const TILES = 25;

/** Mines: reveal safe tiles, cash out before hitting a bomb. */
export default function MinesPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<never>();
  const playSound = useSound();

  const [wager, setWager] = useState(1000);
  const [mineCount, setMineCount] = useState(3);
  const [game, setGame] = useState<StartResult | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [mines, setMines] = useState<number[]>([]);
  const [multiplier, setMultiplier] = useState(1);
  const [nextMultiplier, setNextMultiplier] = useState(0);
  const [status, setStatus] = useState<'idle' | 'playing' | 'lost' | 'won'>('idle');
  const [payout, setPayout] = useState('0');
  const [serverSeed, setServerSeed] = useState<string>();

  async function start() {
    const data = (await call('/api/games/mines/start', {
      wager: String(wager),
      mineCount,
    })) as StartResult | null;
    if (!data) return;
    setGame(data);
    setRevealed([]);
    setMines([]);
    setMultiplier(1);
    setNextMultiplier(data.nextMultiplier);
    setStatus('playing');
    setServerSeed(undefined);
    setPayout('0');
    playSound('click');
  }

  async function reveal(tile: number) {
    if (status !== 'playing' || !game || revealed.includes(tile) || loading) return;

    const data = (await call('/api/games/mines/reveal', {
      betId: game.betId,
      tile,
    })) as RevealResult | null;
    if (!data) return;

    if (data.hitMine) {
      setMines(data.mines ?? []);
      setRevealed((prev) => [...prev, tile]);
      setStatus('lost');
      setServerSeed(data.serverSeed);
      playSound('lose');
      return;
    }

    setRevealed(data.revealed ?? []);
    setMultiplier(data.multiplier ?? 1);
    setNextMultiplier(data.nextMultiplier ?? 0);
    playSound('reveal');

    if (data.cleared) {
      setStatus('won');
      setMines(data.mines ?? []);
      setPayout(String(data.multiplier ? Math.floor(wager * data.multiplier) : 0));
      setServerSeed(data.serverSeed);
    }
  }

  async function cashout() {
    if (status !== 'playing' || !game) return;
    const data = (await call(
      '/api/games/mines/cashout',
      { betId: game.betId },
      { celebrate: true },
    )) as CashoutResult | null;
    if (!data) return;
    setStatus('won');
    setMines(data.mines);
    setMultiplier(data.multiplier);
    setPayout(data.payout);
    setServerSeed(data.serverSeed);
  }

  const potential = Math.floor(wager * multiplier);

  return (
    <GameShell
      title="Mines"
      emoji="💣"
      description="Find the gems, dodge the bombs"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={status === 'playing'}>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
                Mines: {mineCount}
              </label>
              <input
                type="range"
                min={1}
                max={24}
                value={mineCount}
                disabled={status === 'playing'}
                onChange={(e) => setMineCount(Number(e.target.value))}
                className="w-full accent-rose-500"
              />
            </div>

            {status === 'playing' ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-black/20 p-3 text-center">
                  <p className="text-xs text-[var(--text-muted)]">Current payout</p>
                  <p className="text-xl font-black text-emerald-400">{formatCoins(potential)}</p>
                  <p className="text-xs text-cyan-300">{formatMultiplier(multiplier)}</p>
                </div>
                <Button
                  className="w-full"
                  size="lg"
                  variant="success"
                  loading={loading}
                  disabled={revealed.length === 0}
                  onClick={cashout}
                >
                  Cash out
                </Button>
                {nextMultiplier > 0 && (
                  <p className="text-center text-xs text-[var(--text-muted)]">
                    Next tile: {formatMultiplier(nextMultiplier)}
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
                Start for {formatCoins(wager)}
              </Button>
            )}

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          <FairnessPanel
            serverSeedHash={game?.serverSeedHash}
            clientSeed={game?.clientSeed}
            nonce={game?.nonce}
            serverSeed={serverSeed}
          />
        </>
      }
    >
      <Card className="p-4 sm:p-6">
        {status === 'won' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center"
          >
            <p className="font-bold text-emerald-400">
              Cashed out {formatCoins(payout)} coins at {formatMultiplier(multiplier)}
            </p>
          </motion.div>
        )}
        {status === 'lost' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-center"
          >
            <p className="font-bold text-rose-400">Boom! You hit a mine.</p>
          </motion.div>
        )}

        <div className="mx-auto grid max-w-lg grid-cols-5 gap-2 sm:gap-3">
          {Array.from({ length: TILES }, (_, tile) => {
            const isRevealed = revealed.includes(tile);
            const isMine = mines.includes(tile);
            const showMine = status !== 'playing' && isMine;

            return (
              <motion.button
                key={tile}
                whileHover={status === 'playing' && !isRevealed ? { scale: 1.06 } : {}}
                whileTap={status === 'playing' && !isRevealed ? { scale: 0.94 } : {}}
                animate={isRevealed || showMine ? { rotateY: [90, 0] } : {}}
                disabled={status !== 'playing' || isRevealed}
                onClick={() => reveal(tile)}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-xl border text-2xl transition-colors',
                  showMine
                    ? 'border-rose-500/50 bg-rose-500/20'
                    : isRevealed
                      ? 'border-emerald-500/50 bg-emerald-500/15'
                      : status === 'playing'
                        ? 'border-white/10 bg-white/[0.04] hover:border-cyan-400/50 hover:bg-cyan-500/10'
                        : 'border-white/5 bg-white/[0.02]',
                )}
              >
                {showMine ? (
                  <Bomb className="size-6 text-rose-400" />
                ) : isRevealed ? (
                  <Gem className="size-6 text-emerald-400" />
                ) : null}
              </motion.button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-xs text-[var(--text-muted)]">
          {status === 'playing'
            ? `${revealed.length} gems found · ${TILES - mineCount - revealed.length} safe tiles left`
            : 'Set your mine count and start a round'}
        </p>
      </Card>
    </GameShell>
  );
}
