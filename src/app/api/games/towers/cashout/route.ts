import { handler, ok, fail } from '@/lib/api';
import { minesCashoutSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { getPendingBet, settleBet } from '@/lib/games/service';
import { towersMultiplier, type TowerDifficulty } from '@/lib/games/engines';

interface TowerState {
  difficulty: TowerDifficulty;
  level: number;
  tower: number[][];
  houseEdge: number;
}

/** Bank the current Towers multiplier. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betId } = minesCashoutSchema.parse(await req.json());
  const bet = await getPendingBet(betId, user!.id, 'TOWERS');
  if (!bet) return fail('No active Towers round found', 404);

  const state = bet.result as unknown as TowerState;
  if (state.level === 0) return fail('Climb at least one level first', 400);

  const multiplier = towersMultiplier(state.difficulty, state.level, state.houseEdge);
  const payout = BigInt(Math.floor(Number(bet.wager) * multiplier));

  const settled = await settleBet({
    betId,
    userId: user!.id,
    payout,
    multiplier,
    status: 'WON',
    result: { ...state, cashedOut: true },
  });

  return ok({
    multiplier,
    payout,
    profit: settled.bet.profit,
    balance: settled.balance,
    tower: state.tower,
    serverSeed: bet.serverSeed,
  });
});
