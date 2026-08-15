import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { promoSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { credit } from '@/lib/coins';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';

/** Redeem a promo code for virtual coins. Each code can be used once per account. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const limit = rateLimit(clientKey(req, 'promo', user.id), LIMITS.claim.limit, LIMITS.claim.window);
  if (!limit.success) return fail('Too many attempts — try again later', 429);

  const { code } = promoSchema.parse(await req.json());

  const promo = await prisma.promoCode.findUnique({ where: { code: code.toUpperCase() } });
  if (!promo?.active) return fail('Invalid promo code', 404);
  if (promo.expiresAt && promo.expiresAt < new Date()) return fail('This code has expired', 410);
  if (promo.uses >= promo.maxUses) return fail('This code has been fully redeemed', 410);

  const already = await prisma.promoRedemption.findUnique({
    where: { promoCodeId_userId: { promoCodeId: promo.id, userId: user.id } },
  });
  if (already) return fail('You already redeemed this code', 409);

  const balance = await prisma.$transaction(async (tx) => {
    // Conditional increment prevents racing past maxUses.
    const claimed = await tx.promoCode.updateMany({
      where: { id: promo.id, uses: { lt: promo.maxUses } },
      data: { uses: { increment: 1 } },
    });
    if (claimed.count === 0) throw new Error('This code has been fully redeemed');

    await tx.promoRedemption.create({ data: { promoCodeId: promo.id, userId: user.id } });
    return credit(tx, user.id, promo.amount, 'CLAIM', `promo:${promo.code}`, { code: promo.code });
  });

  return ok({ amount: promo.amount, balance, code: promo.code });
});
