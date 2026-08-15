import { handler, ok, fail } from '@/lib/api';
import { towersPickSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { getPendingBet, settleBet, updateBetState } from '@/lib/games/service';
import { towersMultiplier, TOWER_CONFIG, type TowerDifficulty } from '@/lib/games/engines';

interface TowerState {
  difficulty: TowerDifficulty;
  level: number;
  picks: number[];
  tower: number[][];
  houseEdge: number;
}

/** Pick a tile on the current row; a wrong pick ends the climb. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betId, column } = towersPickSchema.parse(await req.json());
  const bet = await getPendingBet(betId, user!.id, 'TOWERS');
  if (!bet) return fail('No active Towers round found', 404);

  const state = bet.result as unknown as TowerState;
  const { cols, rows } = TOWER_CONFIG[state.difficulty];
  if (column >= cols) return fail('Invalid column for this difficulty', 400);

  const safeColumns = state.tower[state.level];
  const safe = safeColumns.includes(column);

  if (!safe) {
    const settled = await settleBet({
      betId,
      userId: user!.id,
      payout: 0n,
      multiplier: 0,
      status: 'LOST',
      result: { ...state, picks: [...state.picks, column], busted: true },
    });
    return ok({
      safe: false,
      column,
      safeColumns,
      tower: state.tower,
      balance: settled.balance,
      serverSeed: bet.serverSeed,
    });
  }

  const level = state.level + 1;
  const picks = [...state.picks, column];
  const multiplier = towersMultiplier(state.difficulty, level, state.houseEdge);

  // Reaching the top pays out automatically.
  if (level >= rows) {
    const payout = BigInt(Math.floor(Number(bet.wager) * multiplier));
    const settled = await settleBet({
      betId,
      userId: user!.id,
      payout,
      multiplier,
      status: 'WON',
      result: { ...state, level, picks, completed: true },
    });
    return ok({
      safe: true,
      column,
      safeColumns,
      level,
      multiplier,
      payout,
      completed: true,
      balance: settled.balance,
      tower: state.tower,
      serverSeed: bet.serverSeed,
    });
  }

  await updateBetState(betId, user!.id, { ...state, level, picks });

  return ok({
    safe: true,
    column,
    safeColumns,
    level,
    multiplier,
    nextMultiplier: towersMultiplier(state.difficulty, level + 1, state.houseEdge),
    potentialPayout: BigInt(Math.floor(Number(bet.wager) * multiplier)),
  });
});
