import crypto from 'crypto';

/**
 * Provably fair core.
 *
 * Demonstration of verifiable fairness only — this is a virtual coin platform.
 * Every outcome is derived server-side from HMAC_SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`).
 * The server seed hash is published before play; the seed itself is revealed on rotation,
 * so any user can recompute every result.
 */

export function generateServerSeed(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateClientSeed(): string {
  return crypto.randomBytes(8).toString('hex');
}

export function hashServerSeed(serverSeed: string): string {
  return crypto.createHash('sha256').update(serverSeed).digest('hex');
}

/** Raw HMAC bytes for a given seed triple + cursor. */
function hmacBytes(serverSeed: string, clientSeed: string, nonce: number, cursor: number): Buffer {
  return crypto
    .createHmac('sha256', serverSeed)
    .update(`${clientSeed}:${nonce}:${cursor}`)
    .digest();
}

/**
 * Deterministic stream of floats in [0, 1).
 * Uses 4 bytes per float (Stake-style), 8 floats per HMAC round.
 */
export function floats(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  count: number,
): number[] {
  const out: number[] = [];
  let cursor = 0;
  while (out.length < count) {
    const buf = hmacBytes(serverSeed, clientSeed, nonce, cursor);
    for (let i = 0; i + 4 <= buf.length && out.length < count; i += 4) {
      const value =
        buf[i] / 256 + buf[i + 1] / 256 ** 2 + buf[i + 2] / 256 ** 3 + buf[i + 3] / 256 ** 4;
      out.push(value);
    }
    cursor += 1;
  }
  return out;
}

/** Single float in [0, 1). */
export function float(serverSeed: string, clientSeed: string, nonce: number): number {
  return floats(serverSeed, clientSeed, nonce, 1)[0];
}

/** Integer in [min, max] inclusive. */
export function randomInt(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  min: number,
  max: number,
): number {
  const f = float(serverSeed, clientSeed, nonce);
  return min + Math.floor(f * (max - min + 1));
}

/**
 * Fisher-Yates shuffle driven by the provably fair float stream.
 * Used for card decks (Blackjack) and mine placement.
 */
export function shuffle<T>(items: T[], serverSeed: string, clientSeed: string, nonce: number): T[] {
  const arr = [...items];
  const rolls = floats(serverSeed, clientSeed, nonce, arr.length);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rolls[arr.length - 1 - i] * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Pick `count` distinct indices from [0, size). */
export function pickDistinct(
  size: number,
  count: number,
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): number[] {
  const pool = Array.from({ length: size }, (_, i) => i);
  return shuffle(pool, serverSeed, clientSeed, nonce).slice(0, count);
}

/**
 * Crash multiplier from a seed triple.
 * 1% instant-bust house edge, heavy tail otherwise.
 */
export function crashPoint(serverSeed: string, clientSeed: string, nonce: number): number {
  const hmac = crypto
    .createHmac('sha256', serverSeed)
    .update(`${clientSeed}:${nonce}:crash`)
    .digest('hex');
  const h = parseInt(hmac.slice(0, 13), 16);
  const e = 2 ** 52;
  if (h % 100 === 0) return 1.0; // instant bust — the house edge
  const result = Math.floor((100 * e - h) / (e - h)) / 100;
  return Math.max(1.0, Math.min(result, 10000));
}

/** Verify a revealed server seed matches its published hash. */
export function verifySeed(serverSeed: string, publishedHash: string): boolean {
  return hashServerSeed(serverSeed) === publishedHash;
}
