import { handler, ok, fail } from '@/lib/api';
import { adminGuard, logAdmin } from '@/lib/admin';
import { adminRequestSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { credit } from '@/lib/coins';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

/** Withdraw + deposit request queues. */
export const GET = handler(async (req: Request) => {
  const { error } = await adminGuard();
  if (error) return error;

  const url = new URL(req.url);
  const status = url.searchParams.get('status') ?? 'PENDING';
  const where = status === 'ALL' ? {} : { status: status as never };

  const [withdrawals, deposits] = await Promise.all([
    prisma.withdrawRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { username: true, email: true, level: true } } },
    }),
    prisma.depositRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { username: true, email: true, level: true } } },
    }),
  ]);

  return ok({ withdrawals, deposits });
});

/**
 * Resolve a withdrawal.
 * Coins were already debited when the request was created:
 *  - COMPLETED/APPROVED → the crypto payment has been sent, nothing to refund.
 *  - REJECTED → the coins are returned to the user.
 */
export const PATCH = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { id, status, txHash, note } = adminRequestSchema.parse(await req.json());

  const request = await prisma.withdrawRequest.findUnique({ where: { id } });
  if (!request) return fail('Request not found', 404);
  if (request.status !== 'PENDING') return fail('Request already resolved', 409);

  const updated = await prisma.$transaction(async (tx) => {
    if (status === 'REJECTED') {
      await credit(tx, request.userId, request.coinAmount, 'REFUND', id, { reason: 'withdraw rejected' });
    }
    return tx.withdrawRequest.update({
      where: { id },
      data: { status, txHash: txHash ?? null, note: note ?? null },
    });
  });

  await prisma.notification.create({
    data: {
      userId: request.userId,
      title: `Withdrawal ${status.toLowerCase()}`,
      body:
        status === 'REJECTED'
          ? `Your withdrawal of ${request.coinAmount} coins was rejected and the coins were returned.${note ? ` Note: ${note}` : ''}`
          : `Your payout of $${request.usdAmount.toFixed(2)} in ${request.asset} was sent.${txHash ? ` Tx: ${txHash}` : ''}`,
      type: status === 'REJECTED' ? 'warning' : 'success',
    },
  });

  await logAdmin(admin!.id, 'withdraw.resolve', id, { status, txHash });

  return ok(updated);
});

/**
 * Confirm a deposit — this is the only path that mints coins from a payment.
 * Coins are credited at the locked-in 1000 coins per USD rate.
 */
export const POST = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { id, status, txHash, note } = z
    .object({
      id: z.string().cuid(),
      status: z.enum(['COMPLETED', 'REJECTED']),
      txHash: z.string().max(200).optional(),
      note: z.string().max(300).optional(),
    })
    .parse(await req.json());

  const request = await prisma.depositRequest.findUnique({ where: { id } });
  if (!request) return fail('Request not found', 404);
  if (request.status !== 'PENDING') return fail('Request already resolved', 409);

  await prisma.$transaction(async (tx) => {
    if (status === 'COMPLETED') {
      await credit(tx, request.userId, request.coinAmount, 'DEPOSIT', id, {
        usd: request.usdAmount,
        asset: request.asset,
      });
    }
    await tx.depositRequest.update({
      where: { id },
      data: { status, txHash: txHash ?? null, note: note ?? null },
    });
  });

  await prisma.notification.create({
    data: {
      userId: request.userId,
      title: `Deposit ${status.toLowerCase()}`,
      body:
        status === 'COMPLETED'
          ? `${request.coinAmount} coins were credited for your $${request.usdAmount.toFixed(2)} deposit.`
          : `Your deposit request was rejected.${note ? ` Note: ${note}` : ''}`,
      type: status === 'COMPLETED' ? 'success' : 'warning',
    },
  });

  await logAdmin(admin!.id, 'deposit.resolve', id, { status, txHash });

  return ok({ success: true });
});
