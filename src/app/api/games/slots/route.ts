import { handler, ok } from '@/lib/api';
import { slotsSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet, settleBet } from '@/lib/games/service';
import { playSlots } from '@/lib/games/engines';

/** Slots — 5 reels, 3 rows, up to 9 paylines plus a scatter bonus round. */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betPerLine, lines } = slotsSchema.parse(await req.json());
  const totalWager = betPerLine * BigInt(lines);

  const { bet, seeds, game } = await placeBet({
    userId: user!.id,
    gameKey: 'SLOTS',
    wager: totalWager,
    result: { betPerLine: betPerLine.toString(), lines },
  });

  const outcome = playSlots(seeds, Number(betPerLine), lines);
  // House edge is applied to the gross payout so RTP stays configurable per game.
  const payout = BigInt(Math.floor(outcome.totalPayout * (1 - game.houseEdge)));
  const multiplier = Number(totalWager) > 0 ? Number(payout) / Number(totalWager) : 0;

  const settled = await settleBet({
    betId: bet.id,
    userId: user!.id,
    payout,
    multiplier,
    status: payout > 0n ? 'WON' : 'LOST',
    result: { grid: outcome.grid, wins: outcome.wins, bonus: outcome.bonus },
  });

  return ok({
    betId: bet.id,
    grid: outcome.grid,
    wins: outcome.wins,
    bonus: outcome.bonus,
    payout,
    multiplier,
    profit: settled.bet.profit,
    balance: settled.balance,
    serverSeedHash: seeds.serverSeedHash,
    nonce: seeds.nonce,
  });
});
