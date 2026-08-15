import { handler, ok } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Platform statistics — every number is aggregated from real database rows.
 * On a fresh install these are legitimately zero; nothing is padded.
 */
export const GET = handler(async () => {
  const [userCount, betAgg, biggestWin, gameCounts, onlineWindow] = await Promise.all([
    prisma.user.count(),
    prisma.bet.aggregate({
      _sum: { wager: true, payout: true },
      _count: true,
    }),
    prisma.bet.findFirst({
      where: { profit: { gt: 0n } },
      orderBy: { profit: 'desc' },
      include: { user: { select: { username: true, image: true } } },
    }),
    prisma.bet.groupBy({ by: ['gameKey'], _count: true, orderBy: { _count: { gameKey: 'desc' } } }),
    // Users seen in the last 5 minutes — a real activity signal, not a bot count.
    prisma.user.count({ where: { lastSeenAt: { gte: new Date(Date.now() - 5 * 60 * 1000) } } }),
  ]);

  return ok({
    users: userCount,
    totalBets: betAgg._count,
    totalWagered: betAgg._sum.wager ?? 0n,
    totalPaidOut: betAgg._sum.payout ?? 0n,
    biggestWin: biggestWin
      ? {
          amount: biggestWin.profit,
          multiplier: biggestWin.multiplier,
          game: biggestWin.gameKey,
          username: biggestWin.user.username,
        }
      : null,
    popularGames: gameCounts.map((g) => ({ game: g.gameKey, plays: g._count })),
    recentlyActive: onlineWindow,
  });
});
