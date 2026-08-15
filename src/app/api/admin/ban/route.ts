import { handler, ok } from '@/lib/api';
import { adminGuard, logAdmin } from '@/lib/admin';
import { adminBanSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';

/** Ban or unban a user. */
export const POST = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { userId, banned, reason } = adminBanSchema.parse(await req.json());

  const user = await prisma.user.update({
    where: { id: userId },
    data: { banned, banReason: banned ? (reason ?? 'No reason given') : null },
    select: { id: true, username: true, banned: true },
  });

  await logAdmin(admin!.id, banned ? 'user.ban' : 'user.unban', userId, { reason });

  return ok(user);
});
