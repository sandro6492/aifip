import { handler, ok } from '@/lib/api';
import { adminGuard, logAdmin } from '@/lib/admin';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const { error } = await adminGuard();
  if (error) return error;

  const games = await prisma.game.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { bets: true } } },
  });

  return ok(games);
});

/** Toggle a game or tune its limits and house edge. */
export const PATCH = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const data = z
    .object({
      id: z.string().cuid(),
      enabled: z.boolean().optional(),
      houseEdge: z.number().min(0).max(0.2).optional(),
      minBet: z.union([z.string(), z.number()]).optional(),
      maxBet: z.union([z.string(), z.number()]).optional(),
    })
    .parse(await req.json());

  const game = await prisma.game.update({
    where: { id: data.id },
    data: {
      ...(data.enabled !== undefined ? { enabled: data.enabled } : {}),
      ...(data.houseEdge !== undefined ? { houseEdge: data.houseEdge } : {}),
      ...(data.minBet !== undefined ? { minBet: BigInt(data.minBet) } : {}),
      ...(data.maxBet !== undefined ? { maxBet: BigInt(data.maxBet) } : {}),
    },
  });

  await logAdmin(admin!.id, 'game.update', game.id, { ...data });

  return ok(game);
});
