import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { GameError, InsufficientFundsError } from './errors';

/**
 * Shared API helpers: consistent JSON shapes, BigInt-safe serialization,
 * and centralized error mapping.
 */

/** JSON.stringify replacer — Prisma BigInt columns are not natively serializable. */
export function serialize<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_key, value) => (typeof value === 'bigint' ? value.toString() : value)),
  );
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(serialize(data), init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export const unauthorized = () => fail('You must be signed in', 401);
export const forbidden = () => fail('Not allowed', 403);
export const tooMany = (resetAt: number) =>
  fail('Too many requests — slow down', 429, { resetAt });

/** Wrap a route handler with uniform error handling. */
export function handler<T extends unknown[]>(
  fn: (...args: T) => Promise<Response>,
): (...args: T) => Promise<Response> {
  return async (...args: T) => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof ZodError) {
        return fail(error.issues[0]?.message ?? 'Invalid input', 422, {
          issues: error.issues,
        });
      }
      if (error instanceof InsufficientFundsError) {
        return fail('Not enough coins', 402);
      }
      if (error instanceof GameError) {
        return fail(error.message, 400);
      }
      console.error('[api]', error);
      const message =
        process.env.NODE_ENV === 'development' && error instanceof Error
          ? error.message
          : 'Something went wrong';
      return fail(message, 500);
    }
  };
}
