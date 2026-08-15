import { prisma } from '../prisma';
import { credit } from '../coins';
import { generateServerSeed, hashServerSeed, crashPoint } from '../provably-fair';
import { emitGameEvent } from '../events';
import { GameError } from '../errors';

/**
 * Server-authoritative Crash round loop.
 *
 * One shared round runs for all players. The crash point is committed (hashed) before
 * betting opens and only revealed when the round busts, so it cannot be manipulated
 * by anyone — including by the server after bets are in.
 *
 * Phases: BETTING (7s) → RUNNING (until bust) → ENDED (4s) → repeat.
 */

export type CrashPhase = 'BETTING' | 'RUNNING' | 'ENDED';

export interface CrashRound {
  id: number;
  phase: CrashPhase;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  crashPoint: number;
  startedAt: number;
  phaseEndsAt: number;
  /** betId -> live player entry */
  players: Map<string, CrashPlayer>;
  revealedSeed?: string;
}

export interface CrashPlayer {
  betId: string;
  userId: string;
  username: string;
  wager: string;
  autoCashout?: number;
  cashedOutAt?: number;
  payout?: string;
}

const BETTING_MS = 7000;
const ENDED_MS = 4000;
/** Multiplier growth rate — matches the client-side curve. */
const GROWTH = 0.00006;

export function multiplierAt(elapsedMs: number): number {
  return Number(Math.max(1, Math.pow(Math.E, GROWTH * elapsedMs)).toFixed(2));
}

export function elapsedForMultiplier(multiplier: number): number {
  return Math.log(multiplier) / GROWTH;
}

const globalForCrash = globalThis as unknown as {
  crashRound?: CrashRound;
  crashTimer?: NodeJS.Timeout;
  crashCounter?: number;
};

function newRound(): CrashRound {
  const serverSeed = generateServerSeed();
  const clientSeed = 'aifip-public-round';
  globalForCrash.crashCounter = (globalForCrash.crashCounter ?? 0) + 1;
  const id = globalForCrash.crashCounter;
  return {
    id,
    phase: 'BETTING',
    serverSeed,
    serverSeedHash: hashServerSeed(serverSeed),
    clientSeed,
    crashPoint: crashPoint(serverSeed, clientSeed, id),
    startedAt: Date.now(),
    phaseEndsAt: Date.now() + BETTING_MS,
    players: new Map(),
  };
}

export function getRound(): CrashRound {
  if (!globalForCrash.crashRound) {
    globalForCrash.crashRound = newRound();
    scheduleTick();
  }
  return globalForCrash.crashRound;
}

/** Public snapshot safe to send to clients (never leaks the crash point while running). */
export function roundSnapshot() {
  const round = getRound();
  const now = Date.now();
  const elapsed = round.phase === 'RUNNING' ? now - round.startedAt : 0;
  return {
    id: round.id,
    phase: round.phase,
    serverSeedHash: round.serverSeedHash,
    clientSeed: round.clientSeed,
    multiplier: round.phase === 'RUNNING' ? multiplierAt(elapsed) : 1,
    phaseEndsAt: round.phaseEndsAt,
    startedAt: round.startedAt,
    players: [...round.players.values()],
    // Only revealed after the bust.
    crashPoint: round.phase === 'ENDED' ? round.crashPoint : undefined,
    serverSeed: round.phase === 'ENDED' ? round.serverSeed : undefined,
  };
}

/** Pay out a player who cashed out (auto or manual). */
async function payout(round: CrashRound, player: CrashPlayer, multiplier: number) {
  const bet = await prisma.bet.findUnique({ where: { id: player.betId } });
  if (!bet || bet.status !== 'PENDING') return;

  const amount = BigInt(Math.floor(Number(bet.wager) * multiplier));

  await prisma.$transaction(async (tx) => {
    await credit(tx, bet.userId, amount, 'WIN', bet.id, { game: 'CRASH' });
    await tx.bet.update({
      where: { id: bet.id },
      data: {
        payout: amount,
        profit: amount - bet.wager,
        multiplier,
        status: 'WON',
        settledAt: new Date(),
        result: { crashPoint: round.crashPoint, cashedOutAt: multiplier, roundId: round.id },
      },
    });
  });

  player.cashedOutAt = multiplier;
  player.payout = amount.toString();

  const balance = await prisma.coinBalance.findUnique({ where: { userId: bet.userId } });
  emitGameEvent('balance', { userId: bet.userId, balance: (balance?.coins ?? 0n).toString() });
  emitGameEvent('win', {
    id: bet.id,
    username: player.username,
    image: null,
    game: 'CRASH',
    wager: bet.wager.toString(),
    payout: amount.toString(),
    profit: (amount - bet.wager).toString(),
    multiplier,
    createdAt: new Date().toISOString(),
  });
}

/** Mark everyone still in at bust time as a loss. */
async function bustRound(round: CrashRound) {
  const losers = [...round.players.values()].filter((p) => !p.cashedOutAt);
  for (const player of losers) {
    await prisma.bet
      .updateMany({
        where: { id: player.betId, status: 'PENDING' },
        data: {
          status: 'LOST',
          payout: 0n,
          multiplier: 0,
          settledAt: new Date(),
          result: { crashPoint: round.crashPoint, roundId: round.id, busted: true },
        },
      })
      .catch(() => {});
  }
}

function scheduleTick() {
  if (globalForCrash.crashTimer) clearInterval(globalForCrash.crashTimer);

  globalForCrash.crashTimer = setInterval(async () => {
    const round = globalForCrash.crashRound;
    if (!round) return;
    const now = Date.now();

    if (round.phase === 'BETTING') {
      if (now >= round.phaseEndsAt) {
        round.phase = 'RUNNING';
        round.startedAt = now;
        round.phaseEndsAt = now + elapsedForMultiplier(round.crashPoint);
        emitGameEvent('crash', { type: 'start', round: roundSnapshot() });
      }
      return;
    }

    if (round.phase === 'RUNNING') {
      const elapsed = now - round.startedAt;
      const current = multiplierAt(elapsed);

      // Honour auto-cashouts the instant the curve reaches their target.
      for (const player of round.players.values()) {
        if (!player.cashedOutAt && player.autoCashout && current >= player.autoCashout) {
          if (player.autoCashout <= round.crashPoint) {
            await payout(round, player, player.autoCashout);
            emitGameEvent('crash', { type: 'cashout', player });
          }
        }
      }

      if (current >= round.crashPoint || now >= round.phaseEndsAt) {
        round.phase = 'ENDED';
        round.phaseEndsAt = now + ENDED_MS;
        await bustRound(round);
        emitGameEvent('crash', {
          type: 'bust',
          crashPoint: round.crashPoint,
          serverSeed: round.serverSeed,
          round: roundSnapshot(),
        });
      } else {
        emitGameEvent('crash', { type: 'tick', multiplier: current, roundId: round.id });
      }
      return;
    }

    if (round.phase === 'ENDED' && now >= round.phaseEndsAt) {
      globalForCrash.crashRound = newRound();
      emitGameEvent('crash', { type: 'new', round: roundSnapshot() });
    }
  }, 100);
}

/** Register a placed bet with the live round. */
export function joinRound(player: CrashPlayer) {
  const round = getRound();
  if (round.phase !== 'BETTING') throw new GameError('Betting for this round is closed');
  round.players.set(player.betId, player);
  emitGameEvent('crash', { type: 'join', player });
  return round;
}

/** Manual cash out. */
export async function cashOut(betId: string, userId: string) {
  const round = getRound();
  const player = round.players.get(betId);
  if (!player || player.userId !== userId) throw new GameError('You are not in this round');
  if (player.cashedOutAt) throw new GameError('Already cashed out');
  if (round.phase !== 'RUNNING') throw new GameError('Round is not running');

  const current = multiplierAt(Date.now() - round.startedAt);
  if (current >= round.crashPoint) throw new GameError('Too late — the round already crashed');

  await payout(round, player, current);
  emitGameEvent('crash', { type: 'cashout', player });
  return { multiplier: current, payout: player.payout };
}
