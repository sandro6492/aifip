import { prisma } from './prisma';
import { requireAdmin } from './auth';
import { forbidden } from './api';

/** Guard + audit-log helper shared by all admin endpoints. */
export async function adminGuard() {
  const admin = await requireAdmin();
  if (!admin) return { error: forbidden() as Response, admin: null };
  return { error: null, admin };
}

export function logAdmin(
  actorId: string,
  action: string,
  targetId?: string,
  meta?: Record<string, unknown>,
) {
  return prisma.adminLog.create({
    data: { actorId, action, targetId, meta: meta as never },
  });
}
