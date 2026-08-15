import { handValue, type Card } from './engines';

/** Shared Blackjack state shapes + serialization, kept out of route files. */

export interface BJHand {
  cards: Card[];
  wager: string;
  doubled: boolean;
  stood: boolean;
  busted: boolean;
  /** Set once the hand is compared against the dealer. */
  outcome?: 'WIN' | 'LOSE' | 'PUSH' | 'BLACKJACK';
  payout?: string;
}

export interface BJState {
  shoe: Card[];
  cursor: number;
  hands: BJHand[];
  activeHand: number;
  dealer: Card[];
  insurance: string | null;
  insuranceOffered: boolean;
  finished: boolean;
  baseWager: string;
}

/**
 * Strip the undealt shoe before sending state to the client so upcoming cards stay secret.
 * The dealer's hole card is hidden until the hand is finished.
 */
export function publicState(state: BJState, reveal: boolean) {
  return {
    hands: state.hands.map((hand) => ({
      ...hand,
      value: handValue(hand.cards),
    })),
    activeHand: state.activeHand,
    dealer: reveal ? state.dealer : [state.dealer[0]],
    dealerValue: reveal ? handValue(state.dealer) : handValue([state.dealer[0]]),
    insurance: state.insurance,
    insuranceOffered: state.insuranceOffered,
    finished: state.finished,
  };
}
