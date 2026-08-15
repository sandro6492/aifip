import { handler, ok } from '@/lib/api';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/** All open cases with their real drop tables and computed drop chances. */
export const GET = handler(async () => {
  const cases = await prisma.case.findMany({
    where: { enabled: true },
    orderBy: { price: 'asc' },
    include: { items: { include: { item: true } } },
  });

  return ok(
    cases.map((crate) => {
      const total = crate.items.reduce((sum, i) => sum + i.weight, 0);
      return {
        id: crate.id,
        name: crate.name,
        slug: crate.slug,
        price: crate.price,
        items: crate.items
          .map((entry) => ({
            id: entry.item.id,
            name: entry.item.name,
            rarity: entry.item.rarity,
            value: entry.item.value,
            chance: Number(((entry.weight / total) * 100).toFixed(3)),
          }))
          .sort((a, b) => Number(b.value) - Number(a.value)),
      };
    }),
  );
});
