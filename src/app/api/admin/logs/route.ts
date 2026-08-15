import { handler, ok } from '@/lib/api';
import { adminGuard } from '@/lib/admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const GET = handler(async (req: Request) => {
  const { error } = await adminGuard();
  if (error) return error;

  const page = Math.max(1, Number(new URL(req.url).searchParams.get('page') ?? 1));
  const take = 50;

  const [logs, total] = await Promise.all([
    prisma.adminLog.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * take,
      take,
      include: { actor: { select: { username: true } } },
    }),
    prisma.adminLog.count(),
  ]);

  return ok({ logs, total, pages: Math.ceil(total / take) });
});
