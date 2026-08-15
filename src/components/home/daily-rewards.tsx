'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Gift, Check, Lock } from 'lucide-react';
import { apiFetch, formatCoins, cn } from '@/lib/utils';
import { Button, Card } from '@/components/ui';
import { fireConfetti } from '@/lib/confetti';
import { useSound } from '@/hooks/use-sound';
import { useBalanceStore } from '@/store';

interface DailyData {
  day: number;
  canClaim: boolean;
  nextClaimAt: string | null;
  rewards: { day: number; amount: string }[];
}

/** 7-day daily reward ladder, claimable straight from the landing page. */
export function DailyRewards() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const playSound = useSound();
  const setCoins = useBalanceStore((s) => s.setCoins);

  const { data } = useQuery({
    queryKey: ['daily'],
    enabled: Boolean(session?.user),
    queryFn: () => apiFetch<DailyData>('/api/wallet/daily'),
  });

  const claim = useMutation({
    mutationFn: () => apiFetch<{ amount: string; balance: string }>('/api/wallet/daily', { method: 'POST' }),
    onSuccess: (result) => {
      setCoins(result.balance);
      fireConfetti('medium');
      playSound('cash');
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['balance'] });
    },
  });

  // Default ladder shown to logged-out visitors.
  const rewards =
    data?.rewards ??
    [1000, 1500, 2000, 3000, 4000, 6000, 10000].map((amount, i) => ({
      day: i + 1,
      amount: String(amount),
    }));

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <Card className="relative overflow-hidden">
        <div className="absolute -left-10 -top-10 size-40 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <Gift className="size-3.5" />
              Daily rewards
            </div>
            <h2 className="text-2xl font-black">Claim free coins every day</h2>
            <p className="mt-1 max-w-md text-sm text-[var(--text-muted)]">
              Log in seven days in a row to reach the 10,000 coin bonus. Miss a day and the
              streak restarts.
            </p>
          </div>

          {session?.user ? (
            <Button
              size="lg"
              loading={claim.isPending}
              disabled={!data?.canClaim}
              onClick={() => claim.mutate()}
              icon={<Gift className="size-4" />}
            >
              {data?.canClaim ? `Claim day ${data.day}` : 'Come back tomorrow'}
            </Button>
          ) : (
            <Link href="/signup">
              <Button size="lg">Sign up to claim</Button>
            </Link>
          )}
        </div>

        <div className="relative mt-6 grid grid-cols-4 gap-2 sm:grid-cols-7">
          {rewards.map((reward) => {
            const claimed = data ? reward.day < data.day : false;
            const current = data?.day === reward.day;
            return (
              <motion.div
                key={reward.day}
                whileHover={{ scale: 1.04 }}
                className={cn(
                  'rounded-xl border p-3 text-center transition-colors',
                  current && data?.canClaim
                    ? 'border-amber-400/60 bg-amber-500/10 glow-cyan'
                    : claimed
                      ? 'border-emerald-500/30 bg-emerald-500/5'
                      : 'border-white/10 bg-white/[0.02]',
                )}
              >
                <p className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
                  Day {reward.day}
                </p>
                <p className="mt-1 text-sm font-bold">{formatCoins(reward.amount)}</p>
                <div className="mt-1 flex justify-center">
                  {claimed ? (
                    <Check className="size-3.5 text-emerald-400" />
                  ) : current && data?.canClaim ? (
                    <Gift className="size-3.5 text-amber-400" />
                  ) : (
                    <Lock className="size-3 text-slate-600" />
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
