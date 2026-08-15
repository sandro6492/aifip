import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { signupSchema } from '@/lib/validation';
import { handler, ok, fail, tooMany } from '@/lib/api';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';
import { createToken, sendVerificationEmail, exposeLinks } from '@/lib/mail';
import { generateServerSeed, hashServerSeed, generateClientSeed } from '@/lib/provably-fair';
import { nanoid } from 'nanoid';

/** Create a real account: unique email/username, bcrypt hash, verification email. */
export const POST = handler(async (req: Request) => {
  const limit = rateLimit(clientKey(req, 'signup'), LIMITS.auth.limit, LIMITS.auth.window);
  if (!limit.success) return tooMany(limit.resetAt);

  const body = await req.json();
  const { email, username, password, referralCode } = signupSchema.parse(body);
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: normalizedEmail }, { username }] },
    select: { email: true, username: true },
  });
  if (existing) {
    return fail(
      existing.email === normalizedEmail ? 'That email is already registered' : 'Username is taken',
      409,
    );
  }

  const referrer = referralCode
    ? await prisma.user.findUnique({ where: { referralCode }, select: { id: true } })
    : null;

  const passwordHash = await hashPassword(password);
  const serverSeed = generateServerSeed();

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: normalizedEmail,
        username,
        passwordHash,
        referralCode: nanoid(8),
        referredById: referrer?.id,
        balance: { create: { coins: 0n } },
        // Every account starts with an active provably-fair seed pair.
        seeds: {
          create: {
            serverSeed,
            serverSeedHash: hashServerSeed(serverSeed),
            clientSeed: generateClientSeed(),
          },
        },
        notifications: {
          create: {
            title: 'Welcome to AIFIP',
            body: 'Claim your daily reward to get your first coins. Coins are virtual and have no cash value.',
            type: 'success',
          },
        },
      },
    });
    return created;
  });

  const token = await createToken(user.id, user.email, 'VERIFY_EMAIL');
  const link = await sendVerificationEmail(user.email, token);

  return ok({
    success: true,
    message: 'Account created. Check your email to verify your address.',
    ...(exposeLinks ? { devVerificationLink: link } : {}),
  });
});
