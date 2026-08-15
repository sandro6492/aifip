import { handler, ok } from '@/lib/api';
import { adminGuard } from '@/lib/admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Operational dashboard figures — all real aggregates. */
export const GET = handler(async () => {
  const { error } = await adminGuard();
  if (error) return error;

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [users, newUsers, bets, betsToday, agg, pendingWithdrawals, pendingDeposits, perGame, daily] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.bet.count(),
      prisma.bet.count({ where: { createdAt: { gte: dayAgo } } }),
      prisma.bet.aggregate({ _sum: { wager: true, payout: true, profit: true } }),
      prisma.withdrawRequest.count({ where: { status: 'PENDING' } }),
      prisma.depositRequest.count({ where: { status: 'PENDING' } }),
      prisma.bet.groupBy({
        by: ['gameKey'],
        _sum: { wager: true, profit: true },
        _count: true,
      }),
      prisma.bet.findMany({
        where: { createdAt: { gte: weekAgo } },
        select: { createdAt: true, wager: true, profit: true },
      }),
    ]);

  // Bucket the last 7 days for the dashboard chart.
  const buckets = new Map<string, { day: string; wagered: number; houseProfit: number; bets: number }>();
  for (let i = 6; i >= 0; i--) {
    const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    buckets.set(day, { day, wagered: 0, houseProfit: 0, bets: 0 });
  }
  for (const bet of daily) {
    const day = bet.createdAt.toISOString().slice(0, 10);
    const bucket = buckets.get(day);
    if (!bucket) continue;
    bucket.wagered += Number(bet.wager);
    bucket.houseProfit -= Number(bet.profit);
    bucket.bets += 1;
  }

  return ok({
    users,
    newUsers,
    bets,
    betsToday,
    totalWagered: agg._sum.wager ?? 0n,
    totalPaidOut: agg._sum.payout ?? 0n,
    // A negative player profit is the house's gross gain.
    houseProfit: -(agg._sum.profit ?? 0n),
    pendingWithdrawals,
    pendingDeposits,
    perGame: perGame.map((g) => ({
      game: g.gameKey,
      bets: g._count,
      wagered: g._sum.wager ?? 0n,
      houseProfit: -(g._sum.profit ?? 0n),
    })),
    chart: [...buckets.values()],
  });
});
