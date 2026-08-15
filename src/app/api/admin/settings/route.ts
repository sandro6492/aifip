import { handler, ok } from '@/lib/api';
import { adminGuard, logAdmin } from '@/lib/admin';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

/** Platform settings, including the crypto receiving addresses. */
export const GET = handler(async () => {
  const { error } = await adminGuard();
  if (error) return error;

  const settings = await prisma.setting.findMany({ orderBy: { key: 'asc' } });
  return ok(settings);
});

export const PATCH = handler(async (req: Request) => {
  const { error, admin } = await adminGuard();
  if (error) return error;

  const { entries } = z
    .object({
      entries: z.array(z.object({ key: z.string().max(64), value: z.string().max(300) })).max(50),
    })
    .parse(await req.json());

  for (const entry of entries) {
    await prisma.setting.upsert({
      where: { key: entry.key },
      create: entry,
      update: { value: entry.value },
    });
  }

  await logAdmin(admin!.id, 'settings.update', undefined, { keys: entries.map((e) => e.key) });

  return ok({ success: true });
});
