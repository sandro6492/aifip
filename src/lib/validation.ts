import { z } from 'zod';
import { MIN_DEPOSIT_USD, MAX_DEPOSIT_USD } from './constants';

/** Zod schemas — every API route validates its input through one of these. */

export const usernameSchema = z
  .string()
  .min(3, 'Username must be at least 3 characters')
  .max(20, 'Username must be at most 20 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers and underscores');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100, 'Password is too long')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/[0-9]/, 'Password needs a number');

export const signupSchema = z.object({
  email: z.string().email('Enter a valid email').max(200),
  username: usernameSchema,
  password: passwordSchema,
  referralCode: z.string().max(32).optional().or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().min(3).max(200),
  password: z.string().min(1).max(100),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

/** Wagers are integers of coins, sent as strings to survive BigInt precision. */
export const wagerSchema = z
  .union([z.string(), z.number()])
  .transform((v) => BigInt(Math.floor(Number(v))))
  .refine((v) => v > 0n, 'Wager must be positive')
  .refine((v) => v <= 100_000_000n, 'Wager is too large');

export const coinFlipSchema = z.object({
  wager: wagerSchema,
  pick: z.enum(['heads', 'tails']),
});

export const diceSchema = z.object({
  wager: wagerSchema,
  target: z.number().min(2).max(98),
  direction: z.enum(['over', 'under']),
});

export const minesStartSchema = z.object({
  wager: wagerSchema,
  mineCount: z.number().int().min(1).max(24),
});

export const minesRevealSchema = z.object({
  betId: z.string().cuid(),
  tile: z.number().int().min(0).max(24),
});

export const minesCashoutSchema = z.object({ betId: z.string().cuid() });

export const towersStartSchema = z.object({
  wager: wagerSchema,
  difficulty: z.enum(['easy', 'medium', 'hard']),
});

export const towersPickSchema = z.object({
  betId: z.string().cuid(),
  column: z.number().int().min(0).max(3),
});

export const crashBetSchema = z.object({
  wager: wagerSchema,
  autoCashout: z.number().min(1.01).max(10000).optional(),
});

export const crashCashoutSchema = z.object({ betId: z.string().cuid() });

export const wheelSchema = z.object({ wager: wagerSchema });

export const slotsSchema = z.object({
  betPerLine: wagerSchema,
  lines: z.number().int().min(1).max(9).default(9),
});

export const blackjackStartSchema = z.object({
  wager: wagerSchema,
});

export const blackjackActionSchema = z.object({
  betId: z.string().cuid(),
  action: z.enum(['hit', 'stand', 'double', 'split', 'insurance']),
  handIndex: z.number().int().min(0).max(3).default(0),
});

export const caseOpenSchema = z.object({
  caseId: z.string().cuid(),
});

export const promoSchema = z.object({
  code: z.string().min(3).max(32).trim(),
});

export const depositSchema = z.object({
  method: z.enum(['CRYPTO', 'CARD']),
  usdAmount: z
    .number()
    .min(MIN_DEPOSIT_USD, `Minimum deposit is $${MIN_DEPOSIT_USD}`)
    .max(MAX_DEPOSIT_USD, `Maximum deposit is $${MAX_DEPOSIT_USD}`),
  asset: z.string().max(16).optional(),
});

export const withdrawSchema = z.object({
  coinAmount: wagerSchema,
  asset: z.string().min(2).max(16),
  address: z.string().min(16, 'Enter a valid wallet address').max(120),
});

export const clientSeedSchema = z.object({
  clientSeed: z.string().min(1).max(64).regex(/^[\w-]+$/, 'Invalid seed characters'),
});

export const chatSchema = z.object({
  message: z.string().min(1).max(240).trim(),
});

export const settingsSchema = z.object({
  soundEnabled: z.boolean().optional(),
  theme: z.enum(['dark', 'light']).optional(),
  image: z.string().url().max(400).optional().or(z.literal('')),
});

export const adminAdjustSchema = z.object({
  userId: z.string().cuid(),
  amount: z.union([z.string(), z.number()]).transform((v) => BigInt(Math.floor(Number(v)))),
  reason: z.string().max(200).optional(),
});

export const adminBanSchema = z.object({
  userId: z.string().cuid(),
  banned: z.boolean(),
  reason: z.string().max(200).optional(),
});

export const adminPromoSchema = z.object({
  code: z.string().min(3).max(32),
  amount: z.union([z.string(), z.number()]).transform((v) => BigInt(Math.floor(Number(v)))),
  maxUses: z.number().int().min(1).max(100000).default(1),
  expiresAt: z.string().datetime().optional(),
});

export const adminRequestSchema = z.object({
  id: z.string().cuid(),
  status: z.enum(['APPROVED', 'REJECTED', 'COMPLETED']),
  txHash: z.string().max(200).optional(),
  note: z.string().max(300).optional(),
});
