import { handler, ok } from '@/lib/api';
import { minesStartSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet } from '@/lib/games/service';
import { generateMineField, minesMultiplier } from '@/lib/games/engines';

/**
 * Start a Mines round. The mine field is generated and stored server-side up front;
 * the client only ever learns which tiles it has already revealed.
 */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager, mineCount } = minesStartSchema.parse(await req.json());
  const { bet, seeds, game } = await placeBet({
    userId: user!.id,
    gameKey: 'MINES',
    wager,
    result: { mineCount, revealed: [], mines: [] },
  });

  const mines = generateMineField(seeds, mineCount);

  await import('@/lib/prisma').then(({ prisma }) =>
    prisma.bet.update({
      where: { id: bet.id },
      data: { result: { mineCount, revealed: [], mines, houseEdge: game.houseEdge } },
    }),
  );

  return ok({
    betId: bet.id,
    mineCount,
    revealed: [],
    nextMultiplier: minesMultiplier(mineCount, 1, game.houseEdge),
    serverSeedHash: seeds.serverSeedHash,
    clientSeed: seeds.clientSeed,
    nonce: seeds.nonce,
  });
});
