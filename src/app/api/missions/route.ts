import { handler, ok, unauthorized, fail } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { credit } from '@/lib/coins';
import { z } from 'zod';
import { periodKey } from '@/lib/periods';

export const dynamic = 'force-dynamic';

/** Mission progress is recomputed from real bet rows, so it can never drift. */
export const GET = handler(async () => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const missions = await prisma.mission.findMany({ orderBy: { reward: 'asc' } });
  const now = new Date();
  const dayStart = new Date(now.toISOString().slice(0, 10) + 'T00:00:00Z');
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [dayBets, weekBets] = await Promise.all([
    prisma.bet.findMany({
      where: { userId: user.id, createdAt: { gte: dayStart } },
      select: { wager: true, status: true, gameKey: true },
    }),
    prisma.bet.findMany({
      where: { userId: user.id, createdAt: { gte: weekStart } },
      select: { wager: true, status: true, gameKey: true },
    }),
  ]);

  function progressFor(key: string) {
    const bets = key.startsWith('daily') ? dayBets : weekBets;
    if (key.includes('_bets_')) return bets.length;
    if (key.includes('_wager_')) return Number(bets.reduce((s, b) => s + b.wager, 0n));
    if (key.includes('_win_')) return bets.filter((b) => b.status === 'WON').length;
    if (key.includes('_games_')) return new Set(bets.map((b) => b.gameKey)).size;
    return 0;
  }

  const claims = await prisma.userMission.findMany({
    where: { userId: user.id, periodKey: { in: [periodKey('DAILY'), periodKey('WEEKLY')] } },
  });

  return ok(
    missions.map((mission) => {
      const progress = Math.min(progressFor(mission.key), mission.target);
      const record = claims.find((c) => c.missionId === mission.id);
      return {
        id: mission.id,
        key: mission.key,
        name: mission.name,
        description: mission.description,
        period: mission.period,
        target: mission.target,
        reward: mission.reward,
        progress,
        complete: progress >= mission.target,
        claimed: record?.claimed ?? false,
      };
    }),
  );
});

/** Claim a completed mission's reward. */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { missionId } = z.object({ missionId: z.string().cuid() }).parse(await req.json());
  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission) return fail('Mission not found', 404);

  const key = periodKey(mission.period);
  const existing = await prisma.userMission.findUnique({
    where: { userId_missionId_periodKey: { userId: user.id, missionId, periodKey: key } },
  });
  if (existing?.claimed) return fail('Already claimed', 409);

  // Re-verify completion server-side before paying out.
  const res = await fetch(new URL('/api/missions', process.env.NEXTAUTH_URL).toString(), {
    headers: { cookie: req.headers.get('cookie') ?? '' },
  });
  const missions = (await res.json()) as { id: string; complete: boolean }[];
  const current = missions.find((m) => m.id === missionId);
  if (!current?.complete) return fail('Mission is not complete yet', 400);

  const balance = await prisma.$transaction(async (tx) => {
    await tx.userMission.upsert({
      where: { userId_missionId_periodKey: { userId: user.id, missionId, periodKey: key } },
      create: {
        userId: user.id,
        missionId,
        periodKey: key,
        progress: mission.target,
        claimed: true,
      },
      update: { claimed: true },
    });
    return credit(tx, user.id, mission.reward, 'CLAIM', `mission:${mission.key}`, {
      mission: mission.key,
    });
  });

  return ok({ reward: mission.reward, balance });
});
