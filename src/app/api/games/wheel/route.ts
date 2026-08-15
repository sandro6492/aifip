import { handler, ok } from '@/lib/api';
import { wheelSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet, settleBet } from '@/lib/games/service';
import { playWheel, WHEEL_SEGMENTS } from '@/lib/games/engines';

/** Wheel — weighted multiplier segments. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager } = wheelSchema.parse(await req.json());
  const { bet, seeds, game } = await placeBet({
    userId: user!.id,
    gameKey: 'WHEEL',
    wager,
    result: {},
  });

  const outcome = playWheel(seeds, game.houseEdge);
  const payout = BigInt(Math.floor(Number(wager) * outcome.multiplier));

  const settled = await settleBet({
    betId: bet.id,
    userId: user!.id,
    payout,
    multiplier: outcome.multiplier,
    status: outcome.won ? 'WON' : 'LOST',
    // Spread into a plain object so it satisfies Prisma's JSON input type.
    result: { ...outcome, segment: { ...outcome.segment } },
  });

  return ok({
    betId: bet.id,
    index: outcome.index,
    segment: outcome.segment,
    multiplier: outcome.multiplier,
    won: outcome.won,
    segments: WHEEL_SEGMENTS,
    payout,
    profit: settled.bet.profit,
    balance: settled.balance,
    serverSeedHash: seeds.serverSeedHash,
    nonce: seeds.nonce,
  });
});
