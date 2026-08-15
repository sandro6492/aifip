import { handler, ok, unauthorized } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { evaluateAchievements } from '@/lib/achievements';

export const dynamic = 'force-dynamic';

/** All achievements with unlock state; newly-earned ones are granted on read. */
export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  await evaluateAchievements(user.id);

  const [all, unlocked] = await Promise.all([
    prisma.achievement.findMany({ orderBy: { xpReward: 'asc' } }),
    prisma.userAchievement.findMany({ where: { userId: user.id } }),
  ]);
  const unlockedIds = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));

  return ok(
    all.map((achievement) => ({
      ...achievement,
      unlocked: unlockedIds.has(achievement.id),
      unlockedAt: unlockedIds.get(achievement.id) ?? null,
    })),
  );
});
