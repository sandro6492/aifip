import { handler, ok, fail } from '@/lib/api';
import { minesRevealSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { getPendingBet, settleBet, updateBetState } from '@/lib/games/service';
import { minesMultiplier, MINES_TILES } from '@/lib/games/engines';

interface MinesState {
  mineCount: number;
  revealed: number[];
  mines: number[];
  houseEdge: number;
}

/** Reveal one tile. Hitting a mine settles the bet as a loss immediately. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betId, tile } = minesRevealSchema.parse(await req.json());
  const bet = await getPendingBet(betId, user!.id, 'MINES');
  if (!bet) return fail('No active Mines round found', 404);

  const state = bet.result as unknown as MinesState;
  if (state.revealed.includes(tile)) return fail('Tile already revealed', 400);

  const hitMine = state.mines.includes(tile);

  if (hitMine) {
    const settled = await settleBet({
      betId,
      userId: user!.id,
      payout: 0n,
      multiplier: 0,
      status: 'LOST',
      result: { ...state, revealed: [...state.revealed, tile], hitMine: tile, busted: true },
    });
    return ok({
      hitMine: true,
      tile,
      mines: state.mines,
      payout: 0,
      balance: settled.balance,
      serverSeed: bet.serverSeed,
    });
  }

  const revealed = [...state.revealed, tile];
  const safeTilesLeft = MINES_TILES - state.mineCount - revealed.length;
  const currentMultiplier = minesMultiplier(state.mineCount, revealed.length, state.houseEdge);

  // Revealing every safe tile auto-cashes out at the maximum multiplier.
  if (safeTilesLeft === 0) {
    const payout = BigInt(Math.floor(Number(bet.wager) * currentMultiplier));
    const settled = await settleBet({
      betId,
      userId: user!.id,
      payout,
      multiplier: currentMultiplier,
      status: 'WON',
      result: { ...state, revealed, cleared: true },
    });
    return ok({
      hitMine: false,
      tile,
      revealed,
      multiplier: currentMultiplier,
      payout,
      cleared: true,
      balance: settled.balance,
      mines: state.mines,
      serverSeed: bet.serverSeed,
    });
  }

  await updateBetState(betId, user!.id, { ...state, revealed });

  return ok({
    hitMine: false,
    tile,
    revealed,
    multiplier: currentMultiplier,
    nextMultiplier: minesMultiplier(state.mineCount, revealed.length + 1, state.houseEdge),
    potentialPayout: BigInt(Math.floor(Number(bet.wager) * currentMultiplier)),
  });
});
