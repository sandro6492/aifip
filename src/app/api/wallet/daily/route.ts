import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { credit } from '@/lib/coins';
import { DAILY_REWARDS } from '@/lib/constants';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Compute the user's current streak position and whether a claim is available. */
async function streakInfo(userId: string) {
  const last = await prisma.dailyReward.findFirst({
    where: { userId },
    orderBy: { claimedAt: 'desc' },
  });

  if (!last) return { day: 1, canClaim: true, nextClaimAt: null as Date | null, last: null };

  const since = Date.now() - last.claimedAt.getTime();
  const canClaim = since >= DAY_MS;
  // Missing a full extra day resets the streak back to day 1.
  const streakBroken = since >= 2 * DAY_MS;
  const day = canClaim ? (streakBroken ? 1 : (last.day % 7) + 1) : last.day;

  return {
    day,
    canClaim,
    nextClaimAt: canClaim ? null : new Date(last.claimedAt.getTime() + DAY_MS),
    last,
  };
}

export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();
  const info = await streakInfo(user.id);
  return ok({
    day: info.day,
    canClaim: info.canClaim,
    nextClaimAt: info.nextClaimAt,
    rewards: DAILY_REWARDS.map((amount, index) => ({ day: index + 1, amount })),
  });
});

/** Claim the daily reward — virtual coins only, credited to the real ledger. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const limit = rateLimit(clientKey(req, 'daily', user.id), LIMITS.claim.limit, LIMITS.claim.window);
  if (!limit.success) return fail('Slow down', 429);

  const info = await streakInfo(user.id);
  if (!info.canClaim) return fail('Your next reward is not ready yet', 400, { nextClaimAt: info.nextClaimAt });

  const amount = DAILY_REWARDS[info.day - 1];

  const balance = await prisma.$transaction(async (tx) => {
    await tx.dailyReward.create({ data: { userId: user.id, day: info.day, amount } });
    return credit(tx, user.id, amount, 'CLAIM', `daily:${info.day}`, { day: info.day });
  });

  return ok({ amount, day: info.day, balance, nextClaimAt: new Date(Date.now() + DAY_MS) });
});
