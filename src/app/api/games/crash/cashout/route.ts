import { handler, ok } from '@/lib/api';
import { crashCashoutSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { cashOut } from '@/lib/games/crash-engine';
import { prisma } from '@/lib/prisma';

/** Manual Crash cash-out at the live multiplier. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betId } = crashCashoutSchema.parse(await req.json());
  const result = await cashOut(betId, user!.id);
  const balance = await prisma.coinBalance.findUnique({ where: { userId: user!.id } });

  return ok({ ...result, balance: balance?.coins ?? 0n });
});
