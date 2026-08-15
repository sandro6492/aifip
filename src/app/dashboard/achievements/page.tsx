'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Trophy, Lock } from 'lucide-react';
import { Card, Badge } from '@/components/ui';
import { apiFetch, timeAgo, cn } from '@/lib/utils';

interface Achievement {
  id: string;
  key: string;
  name: string;
  description: string;
  xpReward: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

/** Achievements — unlocked automatically when real conditions are met. */
export default function AchievementsPage() {
  const { data: achievements } = useQuery({
    queryKey: ['achievements'],
    queryFn: () => apiFetch<Achievement[]>('/api/achievements'),
  });

  const unlockedCount = achievements?.filter((a) => a.unlocked).length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Achievements</h1>
        <Badge color="purple">
          {unlockedCount} / {achievements?.length ?? 0} unlocked
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {achievements?.map((achievement, index) => (
          <motion.div
            key={achievement.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
          >
            <Card
              hover
              className={cn(
                'flex items-start gap-3',
                !achievement.unlocked && 'opacity-60',
              )}
            >
              <div
                className={cn(
                  'flex size-11 shrink-0 items-center justify-center rounded-xl',
                  achievement.unlocked
                    ? 'bg-gradient-to-br from-amber-400 to-orange-600'
                    : 'bg-white/5',
                )}
              >
                {achievement.unlocked ? (
                  <Trophy className="size-5 text-white" />
                ) : (
                  <Lock className="size-4 text-slate-500" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-semibold">{achievement.name}</p>
                <p className="text-xs text-[var(--text-muted)]">{achievement.description}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <Badge color={achievement.unlocked ? 'green' : 'slate'}>
                    +{achievement.xpReward} XP
                  </Badge>
                  {achievement.unlockedAt && (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {timeAgo(achievement.unlockedAt)}
                    </span>
                  )}
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
