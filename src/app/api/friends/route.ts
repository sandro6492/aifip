import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const [friends, incoming, outgoing] = await Promise.all([
    prisma.friendship.findMany({
      where: { accepted: true, OR: [{ fromId: user.id }, { toId: user.id }] },
      include: {
        from: { select: { id: true, username: true, image: true, level: true, lastSeenAt: true } },
        to: { select: { id: true, username: true, image: true, level: true, lastSeenAt: true } },
      },
    }),
    prisma.friendship.findMany({
      where: { toId: user.id, accepted: false },
      include: { from: { select: { id: true, username: true, image: true, level: true } } },
    }),
    prisma.friendship.findMany({
      where: { fromId: user.id, accepted: false },
      include: { to: { select: { id: true, username: true, image: true, level: true } } },
    }),
  ]);

  return ok({
    friends: friends.map((f) => (f.fromId === user.id ? f.to : f.from)),
    incoming: incoming.map((f) => ({ id: f.id, user: f.from })),
    outgoing: outgoing.map((f) => ({ id: f.id, user: f.to })),
  });
});

/** Send a friend request by username. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { username } = z.object({ username: z.string().min(3).max(20) }).parse(await req.json());

  const target = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (!target) return fail('Player not found', 404);
  if (target.id === user.id) return fail('You cannot add yourself', 400);

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { fromId: user.id, toId: target.id },
        { fromId: target.id, toId: user.id },
      ],
    },
  });
  if (existing) return fail('A request already exists', 409);

  await prisma.friendship.create({ data: { fromId: user.id, toId: target.id } });
  await prisma.notification.create({
    data: {
      userId: target.id,
      title: 'New friend request',
      body: `${user.username} wants to be your friend.`,
      type: 'info',
    },
  });

  return ok({ success: true });
});

/** Accept or decline an incoming request. */
export const PATCH = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id, accept } = z
    .object({ id: z.string().cuid(), accept: z.boolean() })
    .parse(await req.json());

  const request = await prisma.friendship.findUnique({ where: { id } });
  if (!request || request.toId !== user.id) return fail('Request not found', 404);

  if (accept) await prisma.friendship.update({ where: { id }, data: { accepted: true } });
  else await prisma.friendship.delete({ where: { id } });

  return ok({ success: true });
});
