import { handler, ok } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Live win feed — real settled bets with a positive profit. */
export const GET = handler(async (req: Request) => {
  const url = new URL(req.url);
  const take = Math.min(50, Math.max(5, Number(url.searchParams.get('take') ?? 20)));

  const wins = await prisma.bet.findMany({
    where: { profit: { gt: 0n }, status: 'WON' },
    orderBy: { settledAt: 'desc' },
    take,
    include: { user: { select: { username: true, image: true } } },
  });

  return ok(
    wins.map((bet) => ({
      id: bet.id,
      username: bet.user.username,
      image: bet.user.image,
      game: bet.gameKey,
      wager: bet.wager,
      payout: bet.payout,
      profit: bet.profit,
      multiplier: bet.multiplier,
      createdAt: bet.settledAt ?? bet.createdAt,
    })),
  );
});
