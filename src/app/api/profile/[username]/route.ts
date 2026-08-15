import { handler, ok, fail } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { xpForLevel } from '@/lib/constants';

export const dynamic = 'force-dynamic';

/** Public profile: real stats, match history, achievements and inventory. */
export const GET = handler(async (_req: Request, ctx: { params: Promise<{ username: string }> }) => {
  const { username } = await ctx.params;

  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      image: true,
      level: true,
      xp: true,
      createdAt: true,
      banned: true,
    },
  });
  if (!user) return fail('Player not found', 404);

  const [agg, wins, losses, favourite, history, achievements, inventory] = await Promise.all([
    prisma.bet.aggregate({
      where: { userId: user.id },
      _sum: { wager: true, profit: true },
      _count: true,
    }),
    prisma.bet.count({ where: { userId: user.id, status: 'WON' } }),
    prisma.bet.count({ where: { userId: user.id, status: 'LOST' } }),
    prisma.bet.groupBy({
      by: ['gameKey'],
      where: { userId: user.id },
      _count: true,
      orderBy: { _count: { gameKey: 'desc' } },
      take: 1,
    }),
    prisma.bet.findMany({
      where: { userId: user.id, status: { not: 'PENDING' } },
      orderBy: { settledAt: 'desc' },
      take: 25,
      select: {
        id: true,
        gameKey: true,
        wager: true,
        payout: true,
        profit: true,
        multiplier: true,
        status: true,
        settledAt: true,
      },
    }),
    prisma.userAchievement.findMany({
      where: { userId: user.id },
      include: { achievement: true },
      orderBy: { unlockedAt: 'desc' },
    }),
    prisma.inventoryItem.findMany({
      where: { userId: user.id, sold: false },
      include: { item: true },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
  ]);

  const totalBets = agg._count;

  return ok({
    user: {
      ...user,
      xpForCurrentLevel: xpForLevel(user.level),
      xpForNextLevel: xpForLevel(user.level + 1),
    },
    stats: {
      totalBets,
      totalWagered: agg._sum.wager ?? 0n,
      netProfit: agg._sum.profit ?? 0n,
      wins,
      losses,
      winRate: totalBets > 0 ? Number(((wins / totalBets) * 100).toFixed(1)) : 0,
      favouriteGame: favourite[0]?.gameKey ?? null,
    },
    history,
    achievements: achievements.map((a) => ({
      key: a.achievement.key,
      name: a.achievement.name,
      description: a.achievement.description,
      icon: a.achievement.icon,
      unlockedAt: a.unlockedAt,
    })),
    inventory: inventory.map((entry) => ({
      id: entry.id,
      name: entry.item.name,
      rarity: entry.item.rarity,
      value: entry.item.value,
      createdAt: entry.createdAt,
    })),
  });
});
