import { prisma } from './prisma';
import { GAMES } from './constants';
import { emitGameEvent } from './events';

/**
 * Achievement evaluation.
 *
 * Conditions are checked against real aggregates, so an achievement can only unlock
 * if the underlying activity actually happened.
 */
export async function evaluateAchievements(userId: string) {
  const [user, agg, wins, bigWin, bigMulti, cases, distinctGames, streak, alreadyUnlocked] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { level: true } }),
      prisma.bet.aggregate({ where: { userId }, _sum: { wager: true }, _count: true }),
      prisma.bet.count({ where: { userId, status: 'WON' } }),
      prisma.bet.findFirst({ where: { userId, profit: { gte: 50000n } }, select: { id: true } }),
      prisma.bet.findFirst({ where: { userId, multiplier: { gte: 50 } }, select: { id: true } }),
      prisma.bet.count({ where: { userId, gameKey: 'CASES' } }),
      prisma.bet.groupBy({ by: ['gameKey'], where: { userId } }),
      prisma.dailyReward.findFirst({ where: { userId, day: 7 }, select: { id: true } }),
      prisma.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
    ]);

  const totalWagered = Number(agg._sum.wager ?? 0n);

  const conditions: Record<string, boolean> = {
    first_bet: agg._count >= 1,
    first_win: wins >= 1,
    high_roller: totalWagered >= 100_000,
    whale: totalWagered >= 1_000_000,
    big_win: Boolean(bigWin),
    streak_7: Boolean(streak),
    case_opener: cases >= 25,
    all_games: distinctGames.length >= GAMES.length,
    level_10: (user?.level ?? 1) >= 10,
    lucky_multi: Boolean(bigMulti),
  };

  const earnedKeys = Object.entries(conditions)
    .filter(([, met]) => met)
    .map(([key]) => key);
  if (earnedKeys.length === 0) return [];

  const achievements = await prisma.achievement.findMany({ where: { key: { in: earnedKeys } } });
  const have = new Set(alreadyUnlocked.map((a) => a.achievementId));
  const toUnlock = achievements.filter((a) => !have.has(a.id));

  for (const achievement of toUnlock) {
    await prisma.$transaction(async (tx) => {
      await tx.userAchievement.create({
        data: { userId, achievementId: achievement.id },
      });
      await tx.user.update({
        where: { id: userId },
        data: { xp: { increment: achievement.xpReward } },
      });
      await tx.notification.create({
        data: {
          userId,
          title: `Achievement unlocked: ${achievement.name}`,
          body: `${achievement.description} (+${achievement.xpReward} XP)`,
          type: 'success',
        },
      });
    });
    emitGameEvent('notification', { userId, achievement: achievement.key });
  }

  return toUnlock;
}
