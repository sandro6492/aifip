import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { withdrawSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { debit } from '@/lib/coins';
import {
  coinsToUsd,
  COINS_PER_USD,
  MIN_WITHDRAW_COINS,
  MAX_WITHDRAW_COINS,
  SUPPORTED_DEPOSIT_ASSETS,
} from '@/lib/constants';

export const dynamic = 'force-dynamic';

/** Withdrawal limits and the user's own request history. */
export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const requests = await prisma.withdrawRequest.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  return ok({
    coinsPerUsd: COINS_PER_USD,
    minCoins: MIN_WITHDRAW_COINS,
    maxCoins: MAX_WITHDRAW_COINS,
    assets: SUPPORTED_DEPOSIT_ASSETS.map((a) => a.symbol),
    requests,
  });
});

/**
 * Request a crypto payout.
 *
 * Rate: 1000 coins = 1 USD. The coins are debited immediately (so they cannot be
 * wagered while the request is open) and an admin releases the crypto payment.
 * Rejecting a request refunds the coins.
 */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { coinAmount, asset, address } = withdrawSchema.parse(await req.json());

  if (coinAmount < MIN_WITHDRAW_COINS)
    return fail(`Minimum withdrawal is ${MIN_WITHDRAW_COINS} coins`, 400);
  if (coinAmount > MAX_WITHDRAW_COINS)
    return fail(`Maximum withdrawal is ${MAX_WITHDRAW_COINS} coins`, 400);
  if (!SUPPORTED_DEPOSIT_ASSETS.some((a) => a.symbol === asset))
    return fail('Unsupported asset', 400);

  const pending = await prisma.withdrawRequest.count({
    where: { userId: user.id, status: 'PENDING' },
  });
  if (pending >= 3) return fail('You already have 3 pending withdrawals', 429);

  const usdAmount = coinsToUsd(coinAmount);

  const request = await prisma.$transaction(async (tx) => {
    await debit(tx, user.id, coinAmount, 'WITHDRAW', undefined, { asset, address });
    return tx.withdrawRequest.create({
      data: { userId: user.id, coinAmount, usdAmount, asset, address },
    });
  });

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: 'Withdrawal requested',
      body: `${coinAmount} coins ($${usdAmount.toFixed(2)}) in ${asset} is pending review.`,
      type: 'info',
    },
  });

  return ok({ request, usdAmount });
});
