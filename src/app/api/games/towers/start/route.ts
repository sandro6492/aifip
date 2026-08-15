import { handler, ok } from '@/lib/api';
import { towersStartSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet } from '@/lib/games/service';
import { generateTower, towersMultiplier, TOWER_CONFIG } from '@/lib/games/engines';
import { prisma } from '@/lib/prisma';

/** Start a Towers climb. The safe-tile layout is fixed server-side at round start. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager, difficulty } = towersStartSchema.parse(await req.json());
  const { bet, seeds, game } = await placeBet({
    userId: user!.id,
    gameKey: 'TOWERS',
    wager,
    result: { difficulty, level: 0, picks: [] },
  });

  const tower = generateTower(seeds, difficulty);
  await prisma.bet.update({
    where: { id: bet.id },
    data: { result: { difficulty, level: 0, picks: [], tower, houseEdge: game.houseEdge } },
  });

  return ok({
    betId: bet.id,
    difficulty,
    config: TOWER_CONFIG[difficulty],
    level: 0,
    nextMultiplier: towersMultiplier(difficulty, 1, game.houseEdge),
    serverSeedHash: seeds.serverSeedHash,
    nonce: seeds.nonce,
  });
});
