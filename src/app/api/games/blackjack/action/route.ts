import { handler, ok, fail } from '@/lib/api';
import { blackjackActionSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { getPendingBet, settleBet, updateBetState } from '@/lib/games/service';
import { handValue, isBlackjack, canSplit, playDealer } from '@/lib/games/engines';
import { debit } from '@/lib/coins';
import { prisma } from '@/lib/prisma';
import { publicState, type BJState, type BJHand } from '@/lib/games/blackjack-state';

/**
 * Blackjack actions: hit, stand, double, split, insurance.
 *
 * All rule enforcement happens here; the client can only request an action.
 * When every hand is resolved the dealer plays out and payouts are computed.
 */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { betId, action } = blackjackActionSchema.parse(await req.json());
  const bet = await getPendingBet(betId, user!.id, 'BLACKJACK');
  if (!bet) return fail('No active Blackjack hand found', 404);

  const state = bet.result as unknown as BJState;
  if (state.finished) return fail('This hand is already finished', 400);

  const hand = state.hands[state.activeHand];
  if (!hand) return fail('Invalid hand', 400);

  switch (action) {
    case 'insurance': {
      if (!state.insuranceOffered || state.insurance)
        return fail('Insurance is not available', 400);
      // Insurance costs half the base wager and pays 2:1 if the dealer has blackjack.
      const cost = BigInt(state.baseWager) / 2n;
      await prisma.$transaction((tx) =>
        debit(tx, user!.id, cost, 'BET', betId, { game: 'BLACKJACK', kind: 'insurance' }),
      );
      state.insurance = cost.toString();
      break;
    }

    case 'hit': {
      hand.cards.push(state.shoe[state.cursor++]);
      if (handValue(hand.cards).total > 21) {
        hand.busted = true;
        hand.stood = true;
      }
      break;
    }

    case 'stand': {
      hand.stood = true;
      break;
    }

    case 'double': {
      if (hand.cards.length !== 2) return fail('You can only double on your first two cards', 400);
      const extra = BigInt(hand.wager);
      await prisma.$transaction((tx) =>
        debit(tx, user!.id, extra, 'BET', betId, { game: 'BLACKJACK', kind: 'double' }),
      );
      hand.wager = (BigInt(hand.wager) * 2n).toString();
      hand.doubled = true;
      hand.cards.push(state.shoe[state.cursor++]);
      hand.stood = true;
      if (handValue(hand.cards).total > 21) hand.busted = true;
      break;
    }

    case 'split': {
      if (!canSplit(hand.cards)) return fail('This hand cannot be split', 400);
      if (state.hands.length >= 4) return fail('Maximum of 4 hands reached', 400);
      const extra = BigInt(hand.wager);
      await prisma.$transaction((tx) =>
        debit(tx, user!.id, extra, 'BET', betId, { game: 'BLACKJACK', kind: 'split' }),
      );
      const moved = hand.cards.pop()!;
      hand.cards.push(state.shoe[state.cursor++]);
      const newHand: BJHand = {
        cards: [moved, state.shoe[state.cursor++]],
        wager: hand.wager,
        doubled: false,
        stood: false,
        busted: false,
      };
      state.hands.splice(state.activeHand + 1, 0, newHand);
      break;
    }
  }

  // Advance to the next unfinished hand.
  while (
    state.activeHand < state.hands.length &&
    (state.hands[state.activeHand].stood || state.hands[state.activeHand].busted)
  ) {
    state.activeHand++;
  }

  const allDone = state.activeHand >= state.hands.length;

  if (!allDone) {
    await updateBetState(betId, user!.id, state as never);
    const current = state.hands[state.activeHand];
    return ok({
      state: publicState(state, false),
      finished: false,
      canSplit: canSplit(current.cards) && state.hands.length < 4,
      canDouble: current.cards.length === 2,
    });
  }

  // ── Dealer turn & settlement ──────────────────────────────────────────
  const anyLive = state.hands.some((h) => !h.busted);
  let dealerCards = state.dealer;
  let cursor = state.cursor;

  if (anyLive) {
    const played = playDealer(state.dealer, state.shoe, state.cursor);
    dealerCards = played.cards;
    cursor = played.cursor;
  }

  state.dealer = dealerCards;
  state.cursor = cursor;
  state.finished = true;

  const dealerTotal = handValue(dealerCards).total;
  const dealerBust = dealerTotal > 21;
  const dealerBJ = isBlackjack(dealerCards);

  let totalPayout = 0n;
  let totalStaked = 0n;

  for (const h of state.hands) {
    const wagerAmount = BigInt(h.wager);
    totalStaked += wagerAmount;
    const total = handValue(h.cards).total;

    if (h.busted) {
      h.outcome = 'LOSE';
      h.payout = '0';
      continue;
    }
    if (dealerBust || total > dealerTotal) {
      h.outcome = 'WIN';
      h.payout = (wagerAmount * 2n).toString();
      totalPayout += wagerAmount * 2n;
    } else if (total === dealerTotal) {
      h.outcome = 'PUSH';
      h.payout = wagerAmount.toString();
      totalPayout += wagerAmount;
    } else {
      h.outcome = 'LOSE';
      h.payout = '0';
    }
  }

  // Insurance pays 2:1 (stake returned + 2x) when the dealer shows a natural.
  if (state.insurance) {
    const stake = BigInt(state.insurance);
    totalStaked += stake;
    if (dealerBJ) totalPayout += stake * 3n;
  }

  const settled = await settleBet({
    betId,
    userId: user!.id,
    payout: totalPayout,
    multiplier: totalStaked > 0n ? Number(totalPayout) / Number(totalStaked) : 0,
    status:
      totalPayout > totalStaked ? 'WON' : totalPayout === totalStaked ? 'PUSHED' : 'LOST',
    result: publicState(state, true) as never,
  });

  return ok({
    state: publicState(state, true),
    finished: true,
    payout: totalPayout,
    profit: settled.bet.profit,
    balance: settled.balance,
    serverSeed: bet.serverSeed,
  });
});
