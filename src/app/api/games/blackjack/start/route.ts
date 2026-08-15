import { handler, ok } from '@/lib/api';
import { blackjackStartSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet, settleBet } from '@/lib/games/service';
import { buildShoe, isBlackjack, canSplit } from '@/lib/games/engines';
import { prisma } from '@/lib/prisma';
import { publicState, type BJState, type BJHand } from '@/lib/games/blackjack-state';

/**
 * Deal a new Blackjack hand.
 * A 6-deck shoe is shuffled from the provably-fair seed triple and stored with the bet,
 * so every card that will be drawn is fixed before the player acts.
 */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { wager } = blackjackStartSchema.parse(await req.json());
  const { bet, seeds } = await placeBet({
    userId: user!.id,
    gameKey: 'BLACKJACK',
    wager,
    result: {},
  });

  const shoe = buildShoe(seeds);
  const playerCards = [shoe[0], shoe[2]];
  const dealerCards = [shoe[1], shoe[3]];

  const state: BJState = {
    shoe,
    cursor: 4,
    hands: [
      { cards: playerCards, wager: wager.toString(), doubled: false, stood: false, busted: false },
    ],
    activeHand: 0,
    dealer: dealerCards,
    insurance: null,
    insuranceOffered: dealerCards[0].rank === 'A',
    finished: false,
    baseWager: wager.toString(),
  };

  const playerBJ = isBlackjack(playerCards);
  const dealerBJ = isBlackjack(dealerCards);

  // Natural blackjacks resolve immediately (3:2, or push against a dealer natural).
  if (playerBJ || dealerBJ) {
    state.finished = true;
    let payout = 0n;
    let outcome: BJHand['outcome'];

    if (playerBJ && dealerBJ) {
      payout = wager;
      outcome = 'PUSH';
    } else if (playerBJ) {
      payout = wager + (wager * 3n) / 2n;
      outcome = 'BLACKJACK';
    } else {
      outcome = 'LOSE';
    }

    state.hands[0].outcome = outcome;
    state.hands[0].payout = payout.toString();

    const settled = await settleBet({
      betId: bet.id,
      userId: user!.id,
      payout,
      multiplier: Number(payout) / Number(wager),
      status: outcome === 'PUSH' ? 'PUSHED' : payout > 0n ? 'WON' : 'LOST',
      result: publicState(state, true),
    });

    return ok({
      betId: bet.id,
      state: publicState(state, true),
      finished: true,
      payout,
      balance: settled.balance,
      serverSeedHash: seeds.serverSeedHash,
      serverSeed: bet.serverSeed,
    });
  }

  await prisma.bet.update({
    where: { id: bet.id },
    data: { result: state as never },
  });

  return ok({
    betId: bet.id,
    state: publicState(state, false),
    finished: false,
    canSplit: canSplit(playerCards),
    canDouble: true,
    insuranceOffered: state.insuranceOffered,
    serverSeedHash: seeds.serverSeedHash,
    nonce: seeds.nonce,
  });
});

