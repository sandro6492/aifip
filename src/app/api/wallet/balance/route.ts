import { handler, ok, unauthorized } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { coinsToUsd, xpForLevel } from '@/lib/constants';

export const dynamic = 'force-dynamic';

/** Live balance, level progress and equivalent payout value. */
export const GET = handler(async () => {
  const session = await requireUser();
  if (!session) return unauthorized();

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.id },
    select: { xp: true, level: true, balance: true, username: true, image: true },
  });

  const coins = user.balance?.coins ?? 0n;

  return ok({
    coins,
    usdValue: coinsToUsd(coins),
    level: user.level,
    xp: user.xp,
    xpForCurrentLevel: xpForLevel(user.level),
    xpForNextLevel: xpForLevel(user.level + 1),
    username: user.username,
    image: user.image,
  });
});
