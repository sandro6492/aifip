import { handler, ok } from '@/lib/api';
import { roundSnapshot } from '@/lib/games/crash-engine';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Current round snapshot plus recent real crash history. */
export const GET = handler(async () => {
  const history = await prisma.bet.findMany({
    where: { gameKey: 'CRASH', status: { in: ['WON', 'LOST'] } },
    orderBy: { settledAt: 'desc' },
    take: 30,
    select: { id: true, result: true, settledAt: true },
  });

  const points = [
    ...new Map(
      history
        .map((b) => b.result as { crashPoint?: number; roundId?: number })
        .filter((r) => typeof r?.crashPoint === 'number')
        .map((r) => [r.roundId ?? Math.random(), r.crashPoint!]),
    ).values(),
  ].slice(0, 20);

  return ok({ round: roundSnapshot(), history: points });
});
