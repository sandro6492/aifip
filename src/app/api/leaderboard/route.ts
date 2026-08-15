import { handler, ok } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Leaderboards computed purely from real user bets.
 *
 * There is no bot padding and no synthetic filler: if the platform has no players yet,
 * these lists come back empty. That is intentional and honest.
 */
export const GET = handler(async (req: Request) => {
  const url = new URL(req.url);
  const board = url.searchParams.get('board') ?? 'wins';
  const take = Math.min(50, Number(url.searchParams.get('take') ?? 20));

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  if (board === 'level') {
    const users = await prisma.user.findMany({
      where: { banned: false },
      orderBy: [{ level: 'desc' }, { xp: 'desc' }],
      take,
      select: { id: true, username: true, image: true, level: true, xp: true },
    });
    return ok({ board, entries: users });
  }

  if (board === 'wins') {
    const bets = await prisma.bet.findMany({
      where: { profit: { gt: 0n } },
      orderBy: { profit: 'desc' },
      take,
      include: { user: { select: { id: true, username: true, image: true, level: true } } },
    });
    return ok({
      board,
      entries: bets.map((bet) => ({
        id: bet.user.id,
        username: bet.user.username,
        image: bet.user.image,
        level: bet.user.level,
        value: bet.profit,
        game: bet.gameKey,
        multiplier: bet.multiplier,
      })),
    });
  }

  // wagered (all-time) or weekly
  const grouped = await prisma.bet.groupBy({
    by: ['userId'],
    where: board === 'weekly' ? { createdAt: { gte: weekAgo } } : undefined,
    _sum: { wager: true, profit: true },
    _count: true,
    orderBy: { _sum: { wager: 'desc' } },
    take,
  });

  const users = await prisma.user.findMany({
    where: { id: { in: grouped.map((g) => g.userId) } },
    select: { id: true, username: true, image: true, level: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));

  return ok({
    board,
    entries: grouped
      .filter((g) => byId.has(g.userId))
      .map((g) => ({
        id: g.userId,
        username: byId.get(g.userId)!.username,
        image: byId.get(g.userId)!.image,
        level: byId.get(g.userId)!.level,
        value: g._sum.wager ?? 0n,
        profit: g._sum.profit ?? 0n,
        bets: g._count,
      })),
  });
});
