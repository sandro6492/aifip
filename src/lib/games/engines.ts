import { floats, float, randomInt, pickDistinct, shuffle, crashPoint } from '../provably-fair';

/**
 * Pure, server-side game engines.
 *
 * Each engine takes a provably-fair seed triple plus the player's choices and
 * returns a deterministic outcome. Nothing here trusts client input for randomness:
 * the client only supplies bet parameters, which the API layer validates.
 */

export interface Seeds {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}

// ─────────────────────────────── Coin Flip ───────────────────────────────

export type CoinSide = 'heads' | 'tails';

export function playCoinFlip(seeds: Seeds, pick: CoinSide, houseEdge = 0.02) {
  const roll = float(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
  const outcome: CoinSide = roll < 0.5 ? 'heads' : 'tails';
  const won = outcome === pick;
  const multiplier = won ? 2 * (1 - houseEdge) : 0;
  return { outcome, pick, won, multiplier, roll };
}

// ───────────────────────────────── Dice ──────────────────────────────────

export type DiceDirection = 'over' | 'under';

export function playDice(
  seeds: Seeds,
  target: number,
  direction: DiceDirection,
  houseEdge = 0.02,
) {
  const roll = Math.floor(float(seeds.serverSeed, seeds.clientSeed, seeds.nonce) * 10001) / 100; // 0.00 - 100.00
  const winChance = direction === 'over' ? 100 - target : target;
  const won = direction === 'over' ? roll > target : roll < target;
  const multiplier = won ? (100 / winChance) * (1 - houseEdge) : 0;
  return { roll, target, direction, won, winChance, multiplier };
}

// ───────────────────────────────── Mines ─────────────────────────────────

export const MINES_TILES = 25;

export function generateMineField(seeds: Seeds, mineCount: number): number[] {
  return pickDistinct(MINES_TILES, mineCount, seeds.serverSeed, seeds.clientSeed, seeds.nonce).sort(
    (a, b) => a - b,
  );
}

/** Fair multiplier after revealing `revealed` safe tiles out of 25 with `mines` mines. */
export function minesMultiplier(mineCount: number, revealed: number, houseEdge = 0.02): number {
  if (revealed === 0) return 1;
  const safe = MINES_TILES - mineCount;
  let probability = 1;
  for (let i = 0; i < revealed; i++) {
    probability *= (safe - i) / (MINES_TILES - i);
  }
  return Number(((1 / probability) * (1 - houseEdge)).toFixed(4));
}

// ───────────────────────────────── Towers ────────────────────────────────

export type TowerDifficulty = 'easy' | 'medium' | 'hard';

export const TOWER_CONFIG: Record<TowerDifficulty, { cols: number; safe: number; rows: number }> = {
  easy: { cols: 3, safe: 2, rows: 8 },
  medium: { cols: 3, safe: 1, rows: 8 },
  hard: { cols: 4, safe: 1, rows: 8 },
};

/** For each row, which column indices are safe. */
export function generateTower(seeds: Seeds, difficulty: TowerDifficulty): number[][] {
  const { cols, safe, rows } = TOWER_CONFIG[difficulty];
  const rolls = floats(seeds.serverSeed, seeds.clientSeed, seeds.nonce, rows * cols);
  const tower: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const order = Array.from({ length: cols }, (_, i) => i).sort(
      (a, b) => rolls[r * cols + a] - rolls[r * cols + b],
    );
    tower.push(order.slice(0, safe).sort((a, b) => a - b));
  }
  return tower;
}

export function towersMultiplier(
  difficulty: TowerDifficulty,
  level: number,
  houseEdge = 0.03,
): number {
  const { cols, safe } = TOWER_CONFIG[difficulty];
  const perRow = cols / safe;
  return Number((perRow ** level * (1 - houseEdge)).toFixed(4));
}

// ───────────────────────────────── Crash ─────────────────────────────────

export function getCrashPoint(seeds: Seeds): number {
  return crashPoint(seeds.serverSeed, seeds.clientSeed, seeds.nonce);
}

// ───────────────────────────────── Wheel ─────────────────────────────────

export interface WheelSegment {
  multiplier: number;
  color: string;
  weight: number;
}

export const WHEEL_SEGMENTS: WheelSegment[] = [
  { multiplier: 0, color: '#374151', weight: 25 },
  { multiplier: 1.5, color: '#22d3ee', weight: 20 },
  { multiplier: 1.7, color: '#38bdf8', weight: 15 },
  { multiplier: 2, color: '#a855f7', weight: 12 },
  { multiplier: 3, color: '#ec4899', weight: 9 },
  { multiplier: 5, color: '#f59e0b', weight: 6 },
  { multiplier: 10, color: '#ef4444', weight: 3 },
  { multiplier: 50, color: '#fde047', weight: 1 },
];

export function playWheel(seeds: Seeds, houseEdge = 0.03) {
  const total = WHEEL_SEGMENTS.reduce((s, x) => s + x.weight, 0);
  const roll = float(seeds.serverSeed, seeds.clientSeed, seeds.nonce) * total;
  let acc = 0;
  let index = 0;
  for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
    acc += WHEEL_SEGMENTS[i].weight;
    if (roll < acc) {
      index = i;
      break;
    }
  }
  const segment = WHEEL_SEGMENTS[index];
  const multiplier = Number((segment.multiplier * (1 - houseEdge)).toFixed(4));
  return { index, segment, multiplier, won: multiplier > 0 };
}

// ───────────────────────────────── Slots ─────────────────────────────────

export const SLOT_SYMBOLS = [
  { key: 'cherry', emoji: '🍒', weight: 28, pay3: 3, pay4: 8, pay5: 20 },
  { key: 'lemon', emoji: '🍋', weight: 24, pay3: 4, pay4: 10, pay5: 25 },
  { key: 'gem', emoji: '💎', weight: 18, pay3: 6, pay4: 15, pay5: 40 },
  { key: 'bell', emoji: '🔔', weight: 14, pay3: 8, pay4: 20, pay5: 60 },
  { key: 'star', emoji: '⭐', weight: 9, pay3: 12, pay4: 35, pay5: 100 },
  { key: 'seven', emoji: '7️⃣', weight: 5, pay3: 25, pay4: 80, pay5: 250 },
  { key: 'scatter', emoji: '🎰', weight: 2, pay3: 0, pay4: 0, pay5: 0 }, // triggers bonus
] as const;

export const REELS = 5;
export const ROWS = 3;

/** 9 paylines across a 5x3 grid, each entry is the row index per reel. */
export const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
];

function pickSymbol(roll: number) {
  const total = SLOT_SYMBOLS.reduce((s, x) => s + x.weight, 0);
  let acc = 0;
  const target = roll * total;
  for (const symbol of SLOT_SYMBOLS) {
    acc += symbol.weight;
    if (target < acc) return symbol;
  }
  return SLOT_SYMBOLS[0];
}

export function playSlots(seeds: Seeds, betPerLine: number, lines = PAYLINES.length) {
  const rolls = floats(seeds.serverSeed, seeds.clientSeed, seeds.nonce, REELS * ROWS + 8);
  const grid: string[][] = [];
  for (let r = 0; r < ROWS; r++) {
    const row: string[] = [];
    for (let c = 0; c < REELS; c++) row.push(pickSymbol(rolls[r * REELS + c]).key);
    grid.push(row);
  }

  const wins: { line: number; symbol: string; count: number; payout: number }[] = [];
  let totalPayout = 0;

  for (let l = 0; l < lines; l++) {
    const pattern = PAYLINES[l];
    const symbols = pattern.map((row, reel) => grid[row][reel]);
    const first = symbols[0];
    if (first === 'scatter') continue;
    let count = 1;
    while (count < REELS && symbols[count] === first) count++;
    if (count >= 3) {
      const meta = SLOT_SYMBOLS.find((s) => s.key === first)!;
      const pay = count === 3 ? meta.pay3 : count === 4 ? meta.pay4 : meta.pay5;
      const payout = pay * betPerLine;
      if (payout > 0) {
        wins.push({ line: l, symbol: first, count, payout });
        totalPayout += payout;
      }
    }
  }

  // Scatter bonus: 3+ scatters anywhere award free-spin multiplier round.
  const scatters = grid.flat().filter((s) => s === 'scatter').length;
  let bonus: { scatters: number; freeSpins: number; multiplier: number; payout: number } | null =
    null;
  if (scatters >= 3) {
    const freeSpins = scatters === 3 ? 5 : scatters === 4 ? 10 : 15;
    const multiplier = 1 + Math.floor(rolls[REELS * ROWS] * 3) + 1;
    const payout = freeSpins * multiplier * betPerLine;
    bonus = { scatters, freeSpins, multiplier, payout };
    totalPayout += payout;
  }

  return { grid, wins, bonus, totalPayout };
}

// ─────────────────────────────── Blackjack ───────────────────────────────

export type Suit = '♠' | '♥' | '♦' | '♣';
export type Card = { rank: string; suit: Suit };

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];

/** Build and shuffle a 6-deck shoe from the seed triple. */
export function buildShoe(seeds: Seeds, decks = 6): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) for (const rank of RANKS) shoe.push({ rank, suit });
  }
  return shuffle(shoe, seeds.serverSeed, seeds.clientSeed, seeds.nonce);
}

export function cardValue(card: Card): number {
  if (card.rank === 'A') return 11;
  if (['K', 'Q', 'J', '10'].includes(card.rank)) return 10;
  return parseInt(card.rank, 10);
}

/** Best (non-busting if possible) hand total, plus soft-ace flag. */
export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    total += cardValue(card);
    if (card.rank === 'A') aces++;
  }
  let soft = aces > 0;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
    soft = aces > 0;
  }
  return { total, soft };
}

export function isBlackjack(cards: Card[]): boolean {
  return cards.length === 2 && handValue(cards).total === 21;
}

export function canSplit(cards: Card[]): boolean {
  return cards.length === 2 && cardValue(cards[0]) === cardValue(cards[1]);
}

/** Dealer draws to 17 and stands on soft 17. */
export function playDealer(dealerCards: Card[], shoe: Card[], cursor: number) {
  const cards = [...dealerCards];
  let index = cursor;
  for (;;) {
    const { total, soft } = handValue(cards);
    if (total > 17) break;
    if (total === 17 && !soft) break;
    if (total === 17 && soft) break; // stand on soft 17
    cards.push(shoe[index++]);
    if (handValue(cards).total > 21) break;
  }
  return { cards, cursor: index };
}

// ───────────────────────────────── Cases ─────────────────────────────────

/** Weighted item roll for case opening. */
export function rollCaseItem<T extends { weight: number }>(items: T[], seeds: Seeds): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  const roll = float(seeds.serverSeed, seeds.clientSeed, seeds.nonce) * total;
  let acc = 0;
  for (const item of items) {
    acc += item.weight;
    if (roll < acc) return item;
  }
  return items[items.length - 1];
}

export { randomInt, generateMineField as mineField };
