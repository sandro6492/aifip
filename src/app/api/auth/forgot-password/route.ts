import { prisma } from '@/lib/prisma';
import { forgotPasswordSchema } from '@/lib/validation';
import { handler, ok, tooMany } from '@/lib/api';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';
import { createToken, sendResetEmail, exposeLinks } from '@/lib/mail';

/**
 * Always responds with success so the endpoint cannot be used to enumerate accounts.
 */
export const POST = handler(async (req: Request) => {
  const limit = rateLimit(clientKey(req, 'forgot'), LIMITS.auth.limit, LIMITS.auth.window);
  if (!limit.success) return tooMany(limit.resetAt);

  const { email } = forgotPasswordSchema.parse(await req.json());
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });

  let link: string | undefined;
  if (user) {
    const token = await createToken(user.id, user.email, 'RESET_PASSWORD');
    link = await sendResetEmail(user.email, token);
  }

  return ok({
    success: true,
    message: 'If that email is registered, a reset link is on its way.',
    ...(exposeLinks && link ? { devResetLink: link } : {}),
  });
});
