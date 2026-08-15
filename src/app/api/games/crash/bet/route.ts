import { handler, ok } from '@/lib/api';
import { crashBetSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet } from '@/lib/games/service';
import { joinRound, roundSnapshot } from '@/lib/games/crash-engine';

/** Join the current Crash round during its betting phase. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager, autoCashout } = crashBetSchema.parse(await req.json());
  const { bet } = await placeBet({
    userId: user!.id,
    gameKey: 'CRASH',
    wager,
    result: { autoCashout: autoCashout ?? null },
  });

  joinRound({
    betId: bet.id,
    userId: user!.id,
    username: user!.username,
    wager: wager.toString(),
    autoCashout,
  });

  return ok({ betId: bet.id, round: roundSnapshot() });
});
