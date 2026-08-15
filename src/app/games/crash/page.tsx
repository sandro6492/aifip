'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Badge } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSocketEvent } from '@/hooks/use-socket';
import { useSound } from '@/hooks/use-sound';
import { apiFetch, formatCoins, formatMultiplier } from '@/lib/utils';

interface RoundSnapshot {
  id: number;
  phase: 'BETTING' | 'RUNNING' | 'ENDED';
  serverSeedHash: string;
  clientSeed: string;
  multiplier: number;
  phaseEndsAt: number;
  players: {
    betId: string;
    username: string;
    wager: string;
    cashedOutAt?: number;
    payout?: string;
  }[];
  crashPoint?: number;
  serverSeed?: string;
}

/**
 * Crash — one shared, server-authoritative round for everyone.
 * The multiplier curve is driven by socket ticks, never computed locally for payouts.
 */
export default function CrashPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<never>();
  const playSound = useSound();

  const [round, setRound] = useState<RoundSnapshot | null>(null);
  const [multiplier, setMultiplier] = useState(1);
  const [history, setHistory] = useState<number[]>([]);
  const [wager, setWager] = useState(1000);
  const [autoCashout, setAutoCashout] = useState('');
  const [myBetId, setMyBetId] = useState<string | null>(null);
  const [cashedOut, setCashedOut] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(0);

  const { data } = useQuery({
    queryKey: ['crash-state'],
    refetchInterval: 15_000,
    queryFn: () => apiFetch<{ round: RoundSnapshot; history: number[] }>('/api/games/crash/state'),
  });

  useEffect(() => {
    if (data) {
      setRound(data.round);
      setHistory(data.history);
    }
  }, [data]);

  useSocketEvent<{ type: string; round?: RoundSnapshot; multiplier?: number; crashPoint?: number }>(
    'crash',
    (payload) => {
      if (payload.type === 'tick' && payload.multiplier) {
        setMultiplier(payload.multiplier);
        return;
      }
      if (payload.type === 'start' && payload.round) {
        setRound(payload.round);
        setMultiplier(1);
        return;
      }
      if (payload.type === 'bust' && payload.crashPoint) {
        setMultiplier(payload.crashPoint);
        setRound(payload.round ?? null);
        setHistory((prev) => [payload.crashPoint!, ...prev].slice(0, 20));
        if (myBetId && cashedOut === null) playSound('lose');
        return;
      }
      if (payload.type === 'new' && payload.round) {
        setRound(payload.round);
        setMultiplier(1);
        setMyBetId(null);
        setCashedOut(null);
        return;
      }
      if (payload.round) setRound(payload.round);
    },
  );

  // Countdown to the end of the betting phase.
  useEffect(() => {
    if (!round) return;
    const timer = setInterval(() => {
      setCountdown(Math.max(0, (round.phaseEndsAt - Date.now()) / 1000));
    }, 100);
    return () => clearInterval(timer);
  }, [round]);

  async function placeBet() {
    const body: Record<string, unknown> = { wager: String(wager) };
    if (autoCashout && Number(autoCashout) > 1) body.autoCashout = Number(autoCashout);
    const result = (await call('/api/games/crash/bet', body)) as { betId: string } | null;
    if (result) {
      setMyBetId(result.betId);
      setCashedOut(null);
      playSound('click');
    }
  }

  async function cashOut() {
    if (!myBetId) return;
    const result = (await call(
      '/api/games/crash/cashout',
      { betId: myBetId },
      { celebrate: true },
    )) as { multiplier: number } | null;
    if (result) setCashedOut(result.multiplier);
  }

  const phase = round?.phase ?? 'BETTING';
  const inRound = Boolean(myBetId);

  return (
    <GameShell
      title="Crash"
      emoji="📈"
      description="Cash out before the curve breaks"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={inRound}>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
                Auto cash out (optional)
              </label>
              <input
                type="number"
                step="0.1"
                min="1.01"
                placeholder="e.g. 2.00"
                value={autoCashout}
                disabled={inRound}
                onChange={(e) => setAutoCashout(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm focus:border-cyan-400/60 focus:outline-none disabled:opacity-50"
              />
            </div>

            {inRound && phase === 'RUNNING' && cashedOut === null ? (
              <Button className="w-full" size="lg" variant="success" loading={loading} onClick={cashOut}>
                Cash out {formatMultiplier(multiplier)}
              </Button>
            ) : cashedOut !== null ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center">
                <p className="font-bold text-emerald-400">
                  Cashed out at {formatMultiplier(cashedOut)}
                </p>
              </div>
            ) : (
              <Button
                className="w-full"
                size="lg"
                loading={loading}
                disabled={!session?.user || phase !== 'BETTING' || inRound || wager < 100}
                onClick={placeBet}
              >
                {phase === 'BETTING'
                  ? inRound
                    ? 'Bet placed — waiting'
                    : `Bet ${formatCoins(wager)}`
                  : 'Waiting for next round'}
              </Button>
            )}

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          {/* Live player list for this round */}
          <Card>
            <h3 className="mb-3 text-sm font-bold">
              Players this round ({round?.players.length ?? 0})
            </h3>
            {!round?.players.length ? (
              <p className="text-xs text-[var(--text-muted)]">No bets placed yet.</p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {round.players.map((player) => (
                  <div key={player.betId} className="flex items-center justify-between text-xs">
                    <span className="truncate">{player.username}</span>
                    <span
                      className={
                        player.cashedOutAt ? 'font-bold text-emerald-400' : 'text-[var(--text-muted)]'
                      }
                    >
                      {player.cashedOutAt
                        ? `${formatMultiplier(player.cashedOutAt)}`
                        : formatCoins(player.wager)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <FairnessPanel
            serverSeedHash={round?.serverSeedHash}
            clientSeed={round?.clientSeed}
            nonce={round?.id}
            serverSeed={round?.serverSeed}
          />
        </>
      }
    >
      <Card className="relative overflow-hidden p-0">
        <CrashChart multiplier={multiplier} phase={phase} />

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.p
            key={phase}
            animate={
              phase === 'ENDED'
                ? { scale: [1, 1.1, 1], color: '#f43f5e' }
                : { color: phase === 'RUNNING' ? '#22d3ee' : '#94a3b8' }
            }
            className="text-6xl font-black tabular-nums sm:text-7xl"
          >
            {formatMultiplier(multiplier)}
          </motion.p>

          <p className="mt-2 text-sm font-semibold text-[var(--text-muted)]">
            {phase === 'BETTING'
              ? `Next round in ${countdown.toFixed(1)}s`
              : phase === 'RUNNING'
                ? 'In flight — cash out!'
                : 'Crashed'}
          </p>
        </div>
      </Card>

      {/* Real crash history */}
      <div className="mt-4 flex flex-wrap gap-2">
        {history.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No completed rounds yet — history fills up from real games.
          </p>
        ) : (
          history.map((point, index) => (
            <Badge key={index} color={point >= 2 ? 'green' : point >= 1.5 ? 'amber' : 'rose'}>
              {point.toFixed(2)}×
            </Badge>
          ))
        )}
      </div>
    </GameShell>
  );
}

/** Canvas curve that grows with the live multiplier. */
function CrashChart({ multiplier, phase }: { multiplier: number; phase: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = (canvas.width = canvas.offsetWidth);
    const height = (canvas.height = canvas.offsetHeight);
    ctx.clearRect(0, 0, width, height);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (height / 5) * i);
      ctx.lineTo(width, (height / 5) * i);
      ctx.stroke();
    }

    const maxMultiplier = Math.max(2, multiplier * 1.15);
    const points = 120;
    const path: [number, number][] = [];
    for (let i = 0; i <= points; i++) {
      const t = i / points;
      const value = 1 + (multiplier - 1) * Math.pow(t, 1.6);
      const x = t * width * 0.92;
      const y = height - ((value - 1) / (maxMultiplier - 1)) * height * 0.85 - 20;
      path.push([x, y]);
    }

    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, '#22d3ee');
    gradient.addColorStop(1, phase === 'ENDED' ? '#f43f5e' : '#a855f7');

    ctx.beginPath();
    path.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Area fill
    ctx.lineTo(path[path.length - 1][0], height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, 0, 0, height);
    fill.addColorStop(0, 'rgba(34,211,238,0.22)');
    fill.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = fill;
    ctx.fill();
  }, [multiplier, phase]);

  return <canvas ref={canvasRef} className="h-[24rem] w-full sm:h-[28rem]" />;
}
