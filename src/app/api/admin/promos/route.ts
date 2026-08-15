import { handler, ok } from '@/lib/api';
import { adminGuard, logAdmin } from '@/lib/admin';
import { adminPromoSchema } from '@/lib/validation';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const { error } = await adminGuard();
  if (error) return error;

  const promos = await prisma.promoCode.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { _count: { select: { redemptions: true } } },
  });

  return ok(promos);
});

export const POST = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { code, amount, maxUses, expiresAt } = adminPromoSchema.parse(await req.json());

  const promo = await prisma.promoCode.create({
    data: {
      code: code.toUpperCase(),
      amount,
      maxUses,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  });

  await logAdmin(admin!.id, 'promo.create', promo.id, { code: promo.code });

  return ok(promo);
});

export const PATCH = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { id, active } = z
    .object({ id: z.string().cuid(), active: z.boolean() })
    .parse(await req.json());

  const promo = await prisma.promoCode.update({ where: { id }, data: { active } });
  await logAdmin(admin!.id, 'promo.toggle', id, { active });

  return ok(promo);
});
