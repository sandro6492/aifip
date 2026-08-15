import { handler, ok, fail } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { hashServerSeed } from '@/lib/provably-fair';
import { z } from 'zod';

/**
 * Verify a settled bet: re-derives the hash from the revealed server seed and returns
 * the exact seed triple so anyone can recompute the result independently.
 */
export const POST = handler(async (req: Request) => {
  const { betId } = z.object({ betId: z.string().cuid() }).parse(await req.json());

  const bet = await prisma.bet.findUnique({
    where: { id: betId },
    select: {
      id: true,
      gameKey: true,
      serverSeed: true,
      serverSeedHash: true,
      clientSeed: true,
      nonce: true,
      result: true,
      status: true,
      multiplier: true,
    },
  });
  if (!bet) return fail('Bet not found', 404);
  if (bet.status === 'PENDING')
    return fail('This bet is still in progress — verify it once it settles', 400);

  return ok({
    ...bet,
    hashMatches: hashServerSeed(bet.serverSeed) === bet.serverSeedHash,
  });
});
