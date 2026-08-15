/** Platform-wide economic and gameplay constants. */

/** Exchange rate: 1 USD == 1000 coins, in both directions. */
export const COINS_PER_USD = Number(process.env.COINS_PER_USD ?? 1000);

/** Convert a USD amount to coins (deposit direction). */
export function usdToCoins(usd: number): bigint {
  return BigInt(Math.floor(usd * COINS_PER_USD));
}

/** Convert coins to USD (withdraw direction), rounded down to cents. */
export function coinsToUsd(coins: bigint): number {
  return Math.floor((Number(coins) / COINS_PER_USD) * 100) / 100;
}

export const MIN_DEPOSIT_USD = 5;
export const MAX_DEPOSIT_USD = 10000;
/** Withdrawals are paid in crypto only. */
export const MIN_WITHDRAW_COINS = 10_000n; // $10
export const MAX_WITHDRAW_COINS = 10_000_000n; // $10,000

export const SUPPORTED_DEPOSIT_ASSETS = [
  { symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin' },
  { symbol: 'ETH', name: 'Ethereum', network: 'ERC-20' },
  { symbol: 'USDT', name: 'Tether', network: 'TRC-20' },
  { symbol: 'USDC', name: 'USD Coin', network: 'ERC-20' },
  { symbol: 'LTC', name: 'Litecoin', network: 'Litecoin' },
  { symbol: 'SOL', name: 'Solana', network: 'Solana' },
] as const;

export type AssetSymbol = (typeof SUPPORTED_DEPOSIT_ASSETS)[number]['symbol'];

/** Daily reward ladder (7-day streak), in coins. */
export const DAILY_REWARDS = [1000n, 1500n, 2000n, 3000n, 4000n, 6000n, 10000n];

/** XP required to reach a given level (quadratic curve). */
export function xpForLevel(level: number): number {
  return Math.floor(100 * level ** 1.5);
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xp >= xpForLevel(level + 1) && level < 500) level++;
  return level;
}

/** XP granted per coin wagered. */
export const XP_PER_COIN_WAGERED = 0.01;

export const GAMES = [
  { key: 'COINFLIP', name: 'Coin Flip', slug: 'coinflip', emoji: '🪙', houseEdge: 0.02 },
  { key: 'CASES', name: 'Cases', slug: 'cases', emoji: '📦', houseEdge: 0.05 },
  { key: 'TOWERS', name: 'Towers', slug: 'towers', emoji: '🗼', houseEdge: 0.03 },
  { key: 'MINES', name: 'Mines', slug: 'mines', emoji: '💣', houseEdge: 0.02 },
  { key: 'CRASH', name: 'Crash', slug: 'crash', emoji: '📈', houseEdge: 0.01 },
  { key: 'WHEEL', name: 'Wheel', slug: 'wheel', emoji: '🎡', houseEdge: 0.03 },
  { key: 'DICE', name: 'Dice', slug: 'dice', emoji: '🎲', houseEdge: 0.02 },
  { key: 'SLOTS', name: 'Slots', slug: 'slots', emoji: '🎰', houseEdge: 0.04 },
  { key: 'BLACKJACK', name: 'Blackjack', slug: 'blackjack', emoji: '🃏', houseEdge: 0.005 },
] as const;

export const RARITY_META = {
  COMMON: { label: 'Common', color: '#9ca3af', glow: 'rgba(156,163,175,0.5)' },
  UNCOMMON: { label: 'Uncommon', color: '#22c55e', glow: 'rgba(34,197,94,0.5)' },
  RARE: { label: 'Rare', color: '#3b82f6', glow: 'rgba(59,130,246,0.5)' },
  EPIC: { label: 'Epic', color: '#a855f7', glow: 'rgba(168,85,247,0.55)' },
  LEGENDARY: { label: 'Legendary', color: '#f59e0b', glow: 'rgba(245,158,11,0.6)' },
  MYTHIC: { label: 'Mythic', color: '#ef4444', glow: 'rgba(239,68,68,0.65)' },
} as const;
