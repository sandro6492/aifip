import { handler, ok, fail } from '@/lib/api';
import { minesCashoutSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { getPendingBet, settleBet } from '@/lib/games/service';
import { minesMultiplier } from '@/lib/games/engines';

interface MinesState {
  mineCount: number;
  revealed: number[];
  mines: number[];
  houseEdge: number;
}

/** Cash out the current Mines round at the multiplier earned so far. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betId } = minesCashoutSchema.parse(await req.json());
  const bet = await getPendingBet(betId, user!.id, 'MINES');
  if (!bet) return fail('No active Mines round found', 404);

  const state = bet.result as unknown as MinesState;
  if (state.revealed.length === 0) return fail('Reveal at least one tile first', 400);

  const multiplier = minesMultiplier(state.mineCount, state.revealed.length, state.houseEdge);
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
    mines: state.mines,
    serverSeed: bet.serverSeed,
  });
});
