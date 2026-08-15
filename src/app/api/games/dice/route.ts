import { handler, ok } from '@/lib/api';
import { diceSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet, settleBet } from '@/lib/games/service';
import { playDice } from '@/lib/games/engines';

/** Dice — roll 0.00–100.00 and bet over/under a target. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager, target, direction } = diceSchema.parse(await req.json());
  const { bet, seeds, game } = await placeBet({
    userId: user!.id,
    gameKey: 'DICE',
    wager,
    result: { target, direction },
  });

  const outcome = playDice(seeds, target, direction, game.houseEdge);
  const payout = outcome.won ? BigInt(Math.floor(Number(wager) * outcome.multiplier)) : 0n;

  const settled = await settleBet({
    betId: bet.id,
    userId: user!.id,
    payout,
    multiplier: outcome.multiplier,
    status: outcome.won ? 'WON' : 'LOST',
    result: outcome,
  });

  return ok({
    betId: bet.id,
    ...outcome,
    payout,
    profit: settled.bet.profit,
    balance: settled.balance,
    serverSeedHash: seeds.serverSeedHash,
    clientSeed: seeds.clientSeed,
    nonce: seeds.nonce,
  });
});
