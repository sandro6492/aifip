import { prisma } from './prisma';
import type { TxType } from '@/generated/prisma/enums';
import type { Prisma } from '@/generated/prisma/client';
import { InsufficientFundsError } from './errors';

/**
 * Coin ledger.
 *
 * Every balance mutation is written together with a Transaction row inside one
 * database transaction, so the ledger can always be replayed to reconstruct a balance.
 * Debits use a conditional UPDATE so concurrent bets can never overdraw a balance.
 */

export { InsufficientFundsError } from './errors';

type Client = Prisma.TransactionClient | typeof prisma;

export async function getBalance(userId: string): Promise<bigint> {
  const row = await prisma.coinBalance.findUnique({ where: { userId } });
  return row?.coins ?? 0n;
}

/**
 * Credit coins (win, claim, deposit, refund, admin top-up).
 * Returns the new balance.
 */
export async function credit(
  tx: Client,
  userId: string,
  amount: bigint,
  type: TxType,
  reference?: string,
  meta?: Prisma.InputJsonValue,
): Promise<bigint> {
  if (amount < 0n) throw new Error('credit() requires a positive amount');

  const balance = await tx.coinBalance.upsert({
    where: { userId },
    create: { userId, coins: amount },
    update: { coins: { increment: amount } },
  });

  await tx.transaction.create({
    data: {
      userId,
      type,
      amount,
      balanceAfter: balance.coins,
      reference,
      meta,
    },
  });

  return balance.coins;
}

/**
 * Debit coins (bet, withdrawal lock, admin deduction).
 * Throws InsufficientFundsError if the balance would go negative.
 */
export async function debit(
  tx: Client,
  userId: string,
  amount: bigint,
  type: TxType,
  reference?: string,
  meta?: Prisma.InputJsonValue,
): Promise<bigint> {
  if (amount < 0n) throw new Error('debit() requires a positive amount');

  // Conditional update: only succeeds when funds are actually available.
  const updated = await tx.coinBalance.updateMany({
    where: { userId, coins: { gte: amount } },
    data: { coins: { decrement: amount } },
  });
  if (updated.count === 0) throw new InsufficientFundsError();

  const balance = await tx.coinBalance.findUniqueOrThrow({ where: { userId } });

  await tx.transaction.create({
    data: {
      userId,
      type,
      amount: -amount,
      balanceAfter: balance.coins,
      reference,
      meta,
    },
  });

  return balance.coins;
}

/** Convenience wrapper: run a credit in its own transaction. */
export function creditStandalone(
  userId: string,
  amount: bigint,
  type: TxType,
  reference?: string,
  meta?: Prisma.InputJsonValue,
) {
  return prisma.$transaction((tx) => credit(tx, userId, amount, type, reference, meta));
}
