import { handler, ok } from '@/lib/api';
import { adminGuard } from '@/lib/admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** Searchable user list with balances and wager totals. */
export const GET = handler(async (req: Request) => {
  const { error } = await adminGuard();
  if (error) return error;

  const url = new URL(req.url);
  const q = url.searchParams.get('q')?.trim() ?? '';
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
  const take = 25;

  const where = q
    ? {
        OR: [
          { username: { contains: q, mode: 'insensitive' as const } },
          { email: { contains: q, mode: 'insensitive' as const } },
        ],
      }
    : {};

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * take,
      take,
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        banned: true,
        level: true,
        xp: true,
        createdAt: true,
        lastSeenAt: true,
        emailVerified: true,
        balance: { select: { coins: true } },
        _count: { select: { bets: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return ok({ users, total, page, pages: Math.ceil(total / take) });
});
