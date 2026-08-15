import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { credit } from '@/lib/coins';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const items = await prisma.inventoryItem.findMany({
    where: { userId: user.id, sold: false },
    include: { item: true },
    orderBy: { createdAt: 'desc' },
  });

  return ok({
    items: items.map((entry) => ({
      id: entry.id,
      itemId: entry.item.id,
      name: entry.item.name,
      rarity: entry.item.rarity,
      value: entry.item.value,
      createdAt: entry.createdAt,
    })),
    totalValue: items.reduce((sum, i) => sum + i.item.value, 0n),
  });
});

/** Sell an inventory item back for its coin value. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { inventoryId } = z.object({ inventoryId: z.string().cuid() }).parse(await req.json());

  const entry = await prisma.inventoryItem.findUnique({
    where: { id: inventoryId },
    include: { item: true },
  });
  if (!entry || entry.userId !== user.id || entry.sold) return fail('Item not available', 404);

  const balance = await prisma.$transaction(async (tx) => {
    const sold = await tx.inventoryItem.updateMany({
      where: { id: inventoryId, sold: false },
      data: { sold: true },
    });
    if (sold.count === 0) throw new Error('Item already sold');
    return credit(tx, user.id, entry.item.value, 'CLAIM', `sell:${entry.item.id}`, {
      item: entry.item.name,
    });
  });

  return ok({ sold: true, amount: entry.item.value, balance });
});
