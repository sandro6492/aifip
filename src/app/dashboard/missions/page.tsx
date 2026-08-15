'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Target, Check } from 'lucide-react';
import { Card, Badge, Button, EmptyState } from '@/components/ui';
import { apiFetch, formatCoins, cn } from '@/lib/utils';
import { useBalanceStore } from '@/store';
import { fireConfetti } from '@/lib/confetti';

interface Mission {
  id: string;
  name: string;
  description: string;
  period: string;
  target: number;
  reward: string;
  progress: number;
  complete: boolean;
  claimed: boolean;
}

/** Daily/weekly missions — progress recomputed from real bets on every load. */
export default function MissionsPage() {
  const queryClient = useQueryClient();
  const setCoins = useBalanceStore((s) => s.setCoins);

  const { data: missions } = useQuery({
    queryKey: ['missions'],
    queryFn: () => apiFetch<Mission[]>('/api/missions'),
  });

  const claim = useMutation({
    mutationFn: (missionId: string) =>
      apiFetch<{ balance: string }>('/api/missions', {
        method: 'POST',
        body: JSON.stringify({ missionId }),
      }),
    onSuccess: (result) => {
      setCoins(result.balance);
      fireConfetti('small');
      queryClient.invalidateQueries({ queryKey: ['missions'] });
      queryClient.invalidateQueries({ queryKey: ['balance'] });
    },
  });

  const groups = [
    { period: 'DAILY', title: 'Daily missions' },
    { period: 'WEEKLY', title: 'Weekly missions' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Missions</h1>

      {!missions?.length ? (
        <EmptyState title="No missions available" />
      ) : (
        groups.map((group) => (
          <div key={group.period}>
            <h2 className="mb-3 flex items-center gap-2 font-bold">
              <Target className="size-4 text-cyan-400" />
              {group.title}
            </h2>
            <div className="space-y-3">
              {missions
                .filter((mission) => mission.period === group.period)
                .map((mission) => {
                  const percent = Math.min(100, (mission.progress / mission.target) * 100);
                  return (
                    <Card key={mission.id}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{mission.name}</p>
                            {mission.claimed && (
                              <Badge color="green">
                                <Check className="size-3" /> Claimed
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)]">{mission.description}</p>
                        </div>
                        <Badge color="amber">+{formatCoins(mission.reward)}</Badge>
                      </div>

                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${percent}%` }}
                          className={cn(
                            'h-full rounded-full',
                            mission.complete
                              ? 'bg-gradient-to-r from-emerald-500 to-green-400'
                              : 'bg-gradient-to-r from-cyan-500 to-purple-500',
                          )}
                        />
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs text-[var(--text-muted)]">
                          {mission.progress.toLocaleString()} / {mission.target.toLocaleString()}
                        </span>
                        <Button
                          size="sm"
                          disabled={!mission.complete || mission.claimed}
                          loading={claim.isPending && claim.variables === mission.id}
                          onClick={() => claim.mutate(mission.id)}
                        >
                          {mission.claimed ? 'Claimed' : 'Claim'}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
