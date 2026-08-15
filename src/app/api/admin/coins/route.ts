import { handler, ok } from '@/lib/api';
import { adminGuard, logAdmin } from '@/lib/admin';
import { adminAdjustSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { credit, debit } from '@/lib/coins';

/** Adjust a user's coin balance up or down. Always audit-logged. */
export const POST = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { userId, amount, reason } = adminAdjustSchema.parse(await req.json());

  const balance = await prisma.$transaction(async (tx) =>
    amount >= 0n
      ? credit(tx, userId, amount, 'ADMIN_ADJUST', admin!.id, { reason })
      : debit(tx, userId, -amount, 'ADMIN_ADJUST', admin!.id, { reason }),
  );

  await logAdmin(admin!.id, 'coins.adjust', userId, { amount: amount.toString(), reason });
  await prisma.notification.create({
    data: {
      userId,
      title: 'Balance adjusted',
      body: `${amount >= 0n ? '+' : ''}${amount} coins by an administrator.${reason ? ` Reason: ${reason}` : ''}`,
      type: amount >= 0n ? 'success' : 'warning',
    },
  });

  return ok({ balance });
});
