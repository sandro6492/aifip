import { handler, ok, unauthorized } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { clientSeedSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { generateServerSeed, hashServerSeed } from '@/lib/provably-fair';

export const dynamic = 'force-dynamic';

/** Current seed pair (server seed stays hidden until rotation) + revealed history. */
export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const active = await prisma.seedPair.findFirst({
    where: { userId: user.id, active: true },
    select: { id: true, serverSeedHash: true, clientSeed: true, nonce: true, createdAt: true },
  });

  const revealed = await prisma.seedPair.findMany({
    where: { userId: user.id, active: false },
    orderBy: { revealedAt: 'desc' },
    take: 10,
    select: {
      id: true,
      serverSeed: true,
      serverSeedHash: true,
      clientSeed: true,
      nonce: true,
      revealedAt: true,
    },
  });

  return ok({ active, revealed });
});

/**
 * Rotate seeds: reveals the old server seed (so past bets can be verified) and
 * commits to a fresh one with the user's chosen client seed.
 */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { clientSeed } = clientSeedSchema.parse(await req.json());
  const serverSeed = generateServerSeed();

  const result = await prisma.$transaction(async (tx) => {
    const old = await tx.seedPair.findFirst({ where: { userId: user.id, active: true } });
    if (old) {
      await tx.seedPair.update({
        where: { id: old.id },
        data: { active: false, revealedAt: new Date() },
      });
    }
    const created = await tx.seedPair.create({
      data: {
        userId: user.id,
        serverSeed,
        serverSeedHash: hashServerSeed(serverSeed),
        clientSeed,
      },
    });
    return { revealed: old, active: created };
  });

  return ok({
    revealedServerSeed: result.revealed?.serverSeed ?? null,
    revealedHash: result.revealed?.serverSeedHash ?? null,
    active: {
      serverSeedHash: result.active.serverSeedHash,
      clientSeed: result.active.clientSeed,
      nonce: result.active.nonce,
    },
  });
});
