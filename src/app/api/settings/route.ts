import { handler, ok, unauthorized } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { settingsSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const session = await requireUser();
  if (!session) return unauthorized();

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.id },
    select: {
      username: true,
      email: true,
      image: true,
      soundEnabled: true,
      theme: true,
      emailVerified: true,
      referralCode: true,
      createdAt: true,
      _count: { select: { referrals: true } },
    },
  });

  return ok(user);
});

export const PATCH = handler(async (req: Request) => {
  const session = await requireUser();
  if (!session) return unauthorized();

  const data = settingsSchema.parse(await req.json());
  const user = await prisma.user.update({
    where: { id: session.id },
    data: {
      ...(data.soundEnabled !== undefined ? { soundEnabled: data.soundEnabled } : {}),
      ...(data.theme ? { theme: data.theme } : {}),
      ...(data.image !== undefined ? { image: data.image || null } : {}),
    },
    select: { soundEnabled: true, theme: true, image: true },
  });

  return ok(user);
});
