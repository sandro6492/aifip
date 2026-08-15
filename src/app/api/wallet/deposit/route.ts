import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { depositSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { usdToCoins, COINS_PER_USD, SUPPORTED_DEPOSIT_ASSETS } from '@/lib/constants';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

/** Deposit options: supported assets and the platform's receiving addresses. */
export const GET = handler(async () => {
  const settings = await prisma.setting.findMany({
    where: { key: { startsWith: 'deposit_address_' } },
  });
  const addresses = Object.fromEntries(
    settings.map((s) => [s.key.replace('deposit_address_', ''), s.value]),
  );

  return ok({
    coinsPerUsd: COINS_PER_USD,
    assets: SUPPORTED_DEPOSIT_ASSETS.map((asset) => ({
      ...asset,
      address: addresses[asset.symbol] ?? '',
      configured: Boolean(addresses[asset.symbol]),
    })),
  });
});

/**
 * Create a deposit request.
 *
 * Rate: 1 USD = 1000 coins. Coins are only credited once an admin confirms the
 * incoming payment in the admin panel (see /api/admin/requests), so no coins are
 * minted from an unverified claim.
 */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const limit = rateLimit(clientKey(req, 'deposit', user.id), LIMITS.claim.limit, LIMITS.claim.window);
  if (!limit.success) return fail('Too many deposit requests', 429);

  const { method, usdAmount, asset } = depositSchema.parse(await req.json());
  const coinAmount = usdToCoins(usdAmount);

  let address: string | null = null;
  if (method === 'CRYPTO') {
    if (!asset) return fail('Choose a crypto asset', 400);
    const setting = await prisma.setting.findUnique({
      where: { key: `deposit_address_${asset}` },
    });
    if (!setting?.value) {
      return fail(
        'This crypto address has not been configured yet. Please contact support.',
        503,
      );
    }
    address = setting.value;
  }

  const request = await prisma.depositRequest.create({
    data: {
      userId: user.id,
      method,
      usdAmount,
      coinAmount,
      asset: asset ?? null,
      address,
    },
  });

  return ok({
    request,
    coinAmount,
    address,
    message:
      method === 'CRYPTO'
        ? `Send exactly $${usdAmount.toFixed(2)} worth of ${asset} to the address shown. Your ${coinAmount} coins are credited after confirmation.`
        : `Card payment of $${usdAmount.toFixed(2)} pending. ${coinAmount} coins will be credited once the payment clears.`,
  });
});
