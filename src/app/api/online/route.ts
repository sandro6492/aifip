import { handler, ok } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Real online count.
 *
 * Primary source is the live Socket.io connection registry (set by server.ts).
 * Falls back to users seen in the last 5 minutes when the socket layer is unavailable
 * (e.g. during `next build`). Never returns an invented number.
 */
export const GET = handler(async () => {
  const live = (globalThis as { __onlineCount?: () => { users: number; total: number } })
    .__onlineCount;

  if (live) return ok({ ...live(), source: 'sockets' });

  const users = await prisma.user.count({
    where: { lastSeenAt: { gte: new Date(Date.now() - 5 * 60 * 1000) } },
  });
  return ok({ users, total: users, source: 'recent-activity' });
});
