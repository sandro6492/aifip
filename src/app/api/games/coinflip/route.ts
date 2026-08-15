import { handler, ok } from '@/lib/api';
import { coinFlipSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet, settleBet } from '@/lib/games/service';
import { playCoinFlip } from '@/lib/games/engines';

/** Coin Flip — instant, single-roll game. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager, pick } = coinFlipSchema.parse(await req.json());
  const { bet, seeds, game } = await placeBet({
    userId: user!.id,
    gameKey: 'COINFLIP',
    wager,
    result: { pick },
  });

  const outcome = playCoinFlip(seeds, pick, game.houseEdge);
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
    leveledUp: settled.leveledUp,
    level: settled.level,
  });
});
