import { handler, ok, unauthorized, tooMany } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { chatSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { rateLimit, clientKey, LIMITS } from '@/lib/rate-limit';
import { emitGameEvent } from '@/lib/events';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const messages = await prisma.chatMessage.findMany({
    where: { deleted: false },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { user: { select: { username: true, image: true, level: true, role: true } } },
  });

  return ok(
    messages.reverse().map((m) => ({
      id: m.id,
      message: m.message,
      createdAt: m.createdAt,
      username: m.user.username,
      image: m.user.image,
      level: m.user.level,
      role: m.user.role,
    })),
  );
});

/** Post a chat message. Content is stored escaped-by-default and rendered as text. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const limit = rateLimit(clientKey(req, 'chat', user.id), LIMITS.chat.limit, LIMITS.chat.window);
  if (!limit.success) return tooMany(limit.resetAt);

  const { message } = chatSchema.parse(await req.json());

  const created = await prisma.chatMessage.create({
    data: { userId: user.id, message },
    include: { user: { select: { username: true, image: true, level: true, role: true } } },
  });

  const payload = {
    id: created.id,
    message: created.message,
    createdAt: created.createdAt,
    username: created.user.username,
    image: created.user.image,
    level: created.user.level,
    role: created.user.role,
  };
  emitGameEvent('chat', payload);

  return ok(payload);
});
