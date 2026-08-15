import { handler, ok, unauthorized } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    prisma.notification.count({ where: { userId: user.id, read: false } }),
  ]);

  return ok({ items, unread });
});

/** Mark one or all notifications as read. */
export const PATCH = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id } = z.object({ id: z.string().cuid().optional() }).parse(await req.json());

  await prisma.notification.updateMany({
    where: { userId: user.id, ...(id ? { id } : {}) },
    data: { read: true },
  });

  return ok({ success: true });
});
