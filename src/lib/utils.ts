import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a coin amount with thousands separators. */
export function formatCoins(value: bigint | number | string): string {
  const n = typeof value === 'bigint' ? value : BigInt(Math.floor(Number(value)));
  return n.toLocaleString('en-US');
}

/** Compact notation for large numbers (leaderboards, stat cards). */
export function formatCompact(value: bigint | number | string): string {
  const n = Number(value);
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString('en-US');
}

export function formatMultiplier(value: number): string {
  return `${value.toFixed(2)}×`;
}

export function timeAgo(date: Date | string): string {
  const then = new Date(date).getTime();
  const seconds = Math.floor((Date.now() - then) / 1000);
  if (seconds < 60) return `${Math.max(0, seconds)}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Fetch helper that surfaces API error messages as thrown Errors. */
export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? 'Request failed');
  return data as T;
}

export const GAME_LABELS: Record<string, string> = {
  COINFLIP: 'Coin Flip',
  CASES: 'Cases',
  TOWERS: 'Towers',
  MINES: 'Mines',
  CRASH: 'Crash',
  WHEEL: 'Wheel',
  DICE: 'Dice',
  SLOTS: 'Slots',
  BLACKJACK: 'Blackjack',
};
