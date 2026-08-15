import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { resetPasswordSchema } from '@/lib/validation';
import { handler, ok, fail, tooMany } from '@/lib/api';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';
import { consumeToken } from '@/lib/mail';

export const POST = handler(async (req: Request) => {
  const limit = rateLimit(clientKey(req, 'reset'), LIMITS.auth.limit, LIMITS.auth.window);
  if (!limit.success) return tooMany(limit.resetAt);

  const { token, password } = resetPasswordSchema.parse(await req.json());
  const record = await consumeToken(token, 'RESET_PASSWORD');
  if (!record?.userId) return fail('This reset link is invalid or has expired', 400);

  await prisma.user.update({
    where: { id: record.userId },
    data: { passwordHash: await hashPassword(password) },
  });

  return ok({ success: true, message: 'Password updated. You can sign in now.' });
});
