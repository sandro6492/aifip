import { prisma } from '../prisma';
import { credit, debit } from '../coins';
import { generateServerSeed, generateClientSeed, hashServerSeed } from '../provably-fair';
import { levelFromXp, XP_PER_COIN_WAGERED } from '../constants';
import { emitGameEvent } from '../events';
import { GameError } from '../errors';
import type { GameKey, BetStatus } from '@/generated/prisma/enums';
import type { Prisma } from '@/generated/prisma/client';

/**
 * Shared bet lifecycle used by every game.
 *
 * placeBet()  — debits the wager and creates a PENDING bet inside one transaction.
 * settleBet() — credits any payout, updates status/profit, awards XP and emits live events.
 *
 * The seed triple is resolved from the user's active SeedPair and its nonce is
 * incremented atomically, so results can never be replayed or predicted.
 */

/** Get (or lazily create) the user's active provably-fair seed pair and bump the nonce. */
export async function nextSeeds(tx: Prisma.TransactionClient, userId: string) {
  let pair = await tx.seedPair.findFirst({ where: { userId, active: true } });

  if (!pair) {
    const serverSeed = generateServerSeed();
    pair = await tx.seedPair.create({
      data: {
        userId,
        serverSeed,
        serverSeedHash: hashServerSeed(serverSeed),
        clientSeed: generateClientSeed(),
      },
    });
  }

  const updated = await tx.seedPair.update({
    where: { id: pair.id },
    data: { nonce: { increment: 1 } },
  });

  return {
    serverSeed: updated.serverSeed,
    serverSeedHash: updated.serverSeedHash,
    clientSeed: updated.clientSeed,
    nonce: updated.nonce,
  };
}

export interface PlaceBetInput {
  userId: string;
  gameKey: GameKey;
  wager: bigint;
  result: Prisma.InputJsonValue;
}

/** Debit the wager and open a PENDING bet. */
export async function placeBet({ userId, gameKey, wager, result }: PlaceBetInput) {
  return prisma.$transaction(async (tx) => {
    const game = await tx.game.findUniqueOrThrow({ where: { key: gameKey } });
    if (!game.enabled) throw new GameError('This game is currently disabled');
    if (wager < game.minBet) throw new GameError(`Minimum bet is ${game.minBet} coins`);
    if (wager > game.maxBet) throw new GameError(`Maximum bet is ${game.maxBet} coins`);

    const seeds = await nextSeeds(tx, userId);

    const bet = await tx.bet.create({
      data: {
        userId,
        gameId: game.id,
        gameKey,
        wager,
        serverSeed: seeds.serverSeed,
        serverSeedHash: seeds.serverSeedHash,
        clientSeed: seeds.clientSeed,
        nonce: seeds.nonce,
        result,
      },
    });

    await debit(tx, userId, wager, 'BET', bet.id, { game: gameKey });

    return { bet, seeds, game };
  });
}

export interface SettleBetInput {
  betId: string;
  userId: string;
  payout: bigint;
  multiplier: number;
  status: BetStatus;
  result: Prisma.InputJsonValue;
}

/** Close out a bet: credit winnings, record profit, award XP, broadcast. */
export async function settleBet({
  betId,
  userId,
  payout,
  multiplier,
  status,
  result,
}: SettleBetInput) {
  const settled = await prisma.$transaction(async (tx) => {
    const bet = await tx.bet.findUniqueOrThrow({ where: { id: betId } });
    if (bet.userId !== userId) throw new GameError('Not your bet');
    if (bet.status !== 'PENDING') throw new GameError('Bet already settled');

    if (payout > 0n) {
      await credit(tx, userId, payout, status === 'PUSHED' ? 'REFUND' : 'WIN', betId, {
        game: bet.gameKey,
      });
    }

    const profit = payout - bet.wager;

    const updated = await tx.bet.update({
      where: { id: betId },
      data: {
        payout,
        profit,
        multiplier,
        status,
        result,
        settledAt: new Date(),
      },
    });

    // XP is earned on volume wagered, not on winning.
    const gainedXp = Math.floor(Number(bet.wager) * XP_PER_COIN_WAGERED);
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { xp: true, level: true },
    });
    const newXp = user.xp + gainedXp;
    const newLevel = levelFromXp(newXp);
    await tx.user.update({
      where: { id: userId },
      data: { xp: newXp, level: newLevel, lastSeenAt: new Date() },
    });

    const balance = await tx.coinBalance.findUnique({ where: { userId } });

    return {
      bet: updated,
      balance: balance?.coins ?? 0n,
      leveledUp: newLevel > user.level,
      level: newLevel,
      xp: newXp,
    };
  });

  // Broadcast real wins to the live feed (no synthetic events are ever emitted).
  if (settled.bet.profit > 0n) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { username: true, image: true },
    });
    emitGameEvent('win', {
      id: settled.bet.id,
      username: user?.username ?? 'player',
      image: user?.image ?? null,
      game: settled.bet.gameKey,
      wager: settled.bet.wager.toString(),
      payout: settled.bet.payout.toString(),
      profit: settled.bet.profit.toString(),
      multiplier: settled.bet.multiplier,
      createdAt: settled.bet.settledAt?.toISOString() ?? new Date().toISOString(),
    });
  }

  emitGameEvent('balance', { userId, balance: settled.balance.toString() });

  return settled;
}

/** Update an in-flight bet's result payload (Mines reveals, Blackjack hits...). */
export async function updateBetState(
  betId: string,
  userId: string,
  result: Prisma.InputJsonValue,
) {
  const bet = await prisma.bet.findUniqueOrThrow({ where: { id: betId } });
  if (bet.userId !== userId) throw new GameError('Not your bet');
  if (bet.status !== 'PENDING') throw new GameError('Bet already settled');
  return prisma.bet.update({ where: { id: betId }, data: { result } });
}

/** Load a pending bet owned by the user. */
export async function getPendingBet(betId: string, userId: string, gameKey: GameKey) {
  const bet = await prisma.bet.findUnique({ where: { id: betId } });
  if (!bet || bet.userId !== userId || bet.gameKey !== gameKey) return null;
  if (bet.status !== 'PENDING') return null;
  return bet;
}
