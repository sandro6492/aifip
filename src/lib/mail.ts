import crypto from 'crypto';
import { prisma } from './prisma';

/**
 * Email verification / password reset tokens.
 *
 * No SMTP provider is wired up in this environment. Tokens are persisted and the
 * delivery step logs the link to the server console; in development the link is also
 * returned to the caller so the flow is testable end to end. Plug a real transport
 * (Resend, SES, Postmark) into `sendMail` for production.
 */

export type TokenPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD';

const TTL: Record<TokenPurpose, number> = {
  VERIFY_EMAIL: 24 * 60 * 60 * 1000,
  RESET_PASSWORD: 60 * 60 * 1000,
};

export async function createToken(userId: string, email: string, purpose: TokenPurpose) {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.verificationToken.create({
    data: {
      identifier: email,
      token,
      purpose,
      userId,
      expires: new Date(Date.now() + TTL[purpose]),
    },
  });
  return token;
}

export async function consumeToken(token: string, purpose: TokenPurpose) {
  const record = await prisma.verificationToken.findUnique({ where: { token } });
  if (!record || record.purpose !== purpose) return null;
  if (record.expires < new Date()) {
    await prisma.verificationToken.delete({ where: { token } }).catch(() => {});
    return null;
  }
  await prisma.verificationToken.delete({ where: { token } });
  return record;
}

function baseUrl() {
  return process.env.NEXTAUTH_URL ?? 'http://localhost:3000';
}

/** Replace this with a real email transport in production. */
async function sendMail(to: string, subject: string, body: string) {
  console.log(`\n[mail] To: ${to}\n[mail] Subject: ${subject}\n[mail] ${body}\n`);
}

export async function sendVerificationEmail(email: string, token: string) {
  const link = `${baseUrl()}/verify-email?token=${token}`;
  await sendMail(email, 'Verify your AIFIP account', `Confirm your email: ${link}`);
  return link;
}

export async function sendResetEmail(email: string, token: string) {
  const link = `${baseUrl()}/reset-password?token=${token}`;
  await sendMail(email, 'Reset your AIFIP password', `Reset your password: ${link}`);
  return link;
}

/** Dev-only convenience so the UI can surface the link when no mailer exists. */
export const exposeLinks = process.env.NODE_ENV !== 'production';
