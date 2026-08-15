import { prisma } from '@/lib/prisma';
import { handler, ok, fail } from '@/lib/api';
import { consumeToken } from '@/lib/mail';
import { z } from 'zod';

export const POST = handler(async (req: Request) => {
  const { token } = z.object({ token: z.string().min(10) }).parse(await req.json());
  const record = await consumeToken(token, 'VERIFY_EMAIL');
  if (!record?.userId) return fail('This verification link is invalid or has expired', 400);

  await prisma.user.update({
    where: { id: record.userId },
    data: { emailVerified: new Date() },
  });

  return ok({ success: true, message: 'Email verified. Welcome aboard!' });
});
