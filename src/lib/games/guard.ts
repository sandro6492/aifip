import { requireUser } from '../auth';
import { rateLimit, clientKey, LIMITS } from '../rate-limit';
import { unauthorized, tooMany } from '../api';

/**
 * Common gate for every game endpoint: authentication + per-user bet rate limiting.
 * Returns either an error Response or the authenticated user.
 */
export async function gameGuard(req: Request) {
  const user = await requireUser();
  if (!user) return { error: unauthorized() as Response, user: null };

  const limit = rateLimit(clientKey(req, 'bet', user.id), LIMITS.bet.limit, LIMITS.bet.window);
  if (!limit.success) return { error: tooMany(limit.resetAt) as Response, user: null };

  return { error: null, user };
}
