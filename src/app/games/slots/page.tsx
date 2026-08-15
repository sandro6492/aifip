'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Button, Card, Badge } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { formatCoins, formatMultiplier, cn } from '@/lib/utils';

interface SlotsResult {
  grid: string[][];
  wins: { line: number; symbol: string; count: number; payout: number }[];
  bonus: { scatters: number; freeSpins: number; multiplier: number; payout: number } | null;
  payout: string;
  multiplier: number;
  profit: string;
  balance: string;
  serverSeedHash: string;
  nonce: number;
}

const SYMBOL_EMOJI: Record<string, string> = {
  cherry: '🍒',
  lemon: '🍋',
  gem: '💎',
  bell: '🔔',
  star: '⭐',
  seven: '7️⃣',
  scatter: '🎰',
};

const SPIN_SYMBOLS = Object.keys(SYMBOL_EMOJI);
const REELS = 5;
const ROWS = 3;

/** Slots: 5 reels × 3 rows, 9 paylines, scatter bonus round. */
export default function SlotsPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<SlotsResult>();
  const playSound = useSound();

  const [betPerLine, setBetPerLine] = useState(100);
  const [lines, setLines] = useState(9);
  const [result, setResult] = useState<SlotsResult | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [grid, setGrid] = useState<string[][]>(
    Array.from({ length: ROWS }, () => Array.from({ length: REELS }, () => 'gem')),
  );

  const totalBet = betPerLine * lines;

  async function spin() {
    if (spinning || loading) return;
    setSpinning(true);
    setResult(null);
    playSound('flip');

    // Blur the reels while the request is in flight.
    const scramble = setInterval(() => {
      setGrid(
        Array.from({ length: ROWS }, () =>
          Array.from(
            { length: REELS },
            () => SPIN_SYMBOLS[Math.floor(Math.random() * SPIN_SYMBOLS.length)],
          ),
        ),
      );
    }, 80);

    const data = await call('/api/games/slots', { betPerLine: String(betPerLine), lines });

    // Stop reels left-to-right for a classic feel.
    setTimeout(() => {
      clearInterval(scramble);
      if (!data) {
        setSpinning(false);
        return;
      }
      setGrid(data.grid);
      setResult(data);
      setSpinning(false);

      if (Number(data.payout) > 0) {
        playSound(data.multiplier >= 10 ? 'bigwin' : 'win');
        void import('@/lib/confetti').then((m) => m.confettiForMultiplier(data.multiplier));
      } else {
        playSound('lose');
      }
    }, 900);
  }

  const winningPositions = new Set<string>();
  if (result) {
    const PAYLINES = [
      [1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0],
      [2, 2, 2, 2, 2],
      [0, 1, 2, 1, 0],
      [2, 1, 0, 1, 2],
      [0, 0, 1, 0, 0],
      [2, 2, 1, 2, 2],
      [1, 0, 0, 0, 1],
      [1, 2, 2, 2, 1],
    ];
    for (const win of result.wins) {
      for (let reel = 0; reel < win.count; reel++) {
        winningPositions.add(`${PAYLINES[win.line][reel]}-${reel}`);
      }
    }
  }

  return (
    <GameShell
      title="Slots"
      emoji="🎰"
      description="Five reels, nine paylines, bonus rounds"
      sidebar={
        <>
          <BetControls
            wager={betPerLine}
            setWager={(value) => setBetPerLine(Math.max(10, value))}
            disabled={spinning}
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
                Paylines: {lines}
              </label>
              <input
                type="range"
                min={1}
                max={9}
                value={lines}
                disabled={spinning}
                onChange={(e) => setLines(Number(e.target.value))}
                className="w-full accent-cyan-500"
              />
            </div>

            <div className="rounded-xl bg-black/20 p-3 text-center text-sm">
              <span className="text-[var(--text-muted)]">Total bet: </span>
              <span className="font-bold">{formatCoins(totalBet)}</span>
            </div>

            <Button
              className="w-full"
              size="lg"
              loading={loading || spinning}
              disabled={!session?.user || totalBet < 100}
              onClick={spin}
            >
              Spin
            </Button>

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          <Card>
            <h3 className="mb-2 text-sm font-bold">Paytable (5 of a kind)</h3>
            <div className="space-y-1 text-xs">
              {[
                ['seven', 250],
                ['star', 100],
                ['bell', 60],
                ['gem', 40],
                ['lemon', 25],
                ['cherry', 20],
              ].map(([symbol, pay]) => (
                <div key={symbol as string} className="flex items-center justify-between">
                  <span>{SYMBOL_EMOJI[symbol as string]} ×5</span>
                  <span className="font-bold text-amber-300">{pay}× line bet</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-white/10 pt-1">
                <span>🎰 ×3+</span>
                <span className="font-bold text-purple-300">Bonus round</span>
              </div>
            </div>
          </Card>

          <FairnessPanel serverSeedHash={result?.serverSeedHash} nonce={result?.nonce} />
        </>
      }
    >
      <Card className="p-4 sm:p-6">
        <div className="rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 p-3 sm:p-5">
          <div className="grid grid-cols-5 gap-2 sm:gap-3">
            {Array.from({ length: REELS }, (_, reel) => (
              <div key={reel} className="space-y-2 sm:space-y-3">
                {Array.from({ length: ROWS }, (_, row) => {
                  const symbol = grid[row]?.[reel] ?? 'gem';
                  const winning = winningPositions.has(`${row}-${reel}`);
                  return (
                    <motion.div
                      key={`${row}-${reel}`}
                      animate={
                        spinning
                          ? { y: [0, -8, 0], opacity: [1, 0.5, 1] }
                          : winning
                            ? { scale: [1, 1.12, 1] }
                            : {}
                      }
                      transition={
                        spinning
                          ? { duration: 0.16, repeat: Infinity, delay: reel * 0.04 }
                          : { duration: 0.5, repeat: winning ? Infinity : 0, repeatDelay: 0.4 }
                      }
                      className={cn(
                        'flex aspect-square items-center justify-center rounded-xl border text-3xl sm:text-4xl',
                        winning
                          ? 'border-amber-400/70 bg-amber-500/20 shadow-lg shadow-amber-500/25'
                          : 'border-white/5 bg-white/[0.03]',
                      )}
                    >
                      {SYMBOL_EMOJI[symbol]}
                    </motion.div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 min-h-20 text-center">
          {result && !spinning && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              {Number(result.payout) > 0 ? (
                <>
                  <p className="text-2xl font-black text-emerald-400">
                    +{formatCoins(result.profit)}
                  </p>
                  <p className="text-sm text-[var(--text-muted)]">
                    {result.wins.length} winning line{result.wins.length === 1 ? '' : 's'} ·{' '}
                    {formatMultiplier(result.multiplier)}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">No win — spin again</p>
              )}

              {result.bonus && (
                <Badge color="purple" className="mt-2">
                  🎰 Bonus! {result.bonus.scatters} scatters · {result.bonus.freeSpins} free spins ×
                  {result.bonus.multiplier}
                </Badge>
              )}
            </motion.div>
          )}
        </div>
      </Card>
    </GameShell>
  );
}
