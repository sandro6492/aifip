import { handler, ok, unauthorized } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Paginated, fully real transaction history. */
export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
  const type = url.searchParams.get('type');
  const take = 25;

  const where = {
    userId: user.id,
    ...(type && type !== 'ALL' ? { type: type as never } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * take,
      take,
    }),
    prisma.transaction.count({ where }),
  ]);

  return ok({ items, total, page, pages: Math.ceil(total / take) });
});
