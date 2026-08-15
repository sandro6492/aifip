'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Users, Dices, Coins, Wallet } from 'lucide-react';
import { Card, Badge } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { apiFetch, formatCoins, GAME_LABELS } from '@/lib/utils';

interface AdminStats {
  users: number;
  newUsers: number;
  bets: number;
  betsToday: number;
  totalWagered: string;
  totalPaidOut: string;
  houseProfit: string;
  pendingWithdrawals: number;
  pendingDeposits: number;
  perGame: { game: string; bets: number; wagered: string; houseProfit: string }[];
  chart: { day: string; wagered: number; houseProfit: number; bets: number }[];
}

/** Operational dashboard with real aggregates and an animated chart. */
export default function AdminOverview() {
  const { data } = useQuery({
    queryKey: ['admin-stats'],
    refetchInterval: 30_000,
    queryFn: () => apiFetch<AdminStats>('/api/admin/stats'),
  });

  const cards = [
    {
      icon: Users,
      label: 'Users',
      value: data?.users ?? 0,
      sub: `+${data?.newUsers ?? 0} this week`,
      color: 'from-cyan-500 to-blue-600',
    },
    {
      icon: Dices,
      label: 'Bets',
      value: data?.bets ?? 0,
      sub: `${data?.betsToday ?? 0} today`,
      color: 'from-purple-500 to-fuchsia-600',
    },
    {
      icon: Coins,
      label: 'Total wagered',
      value: Number(data?.totalWagered ?? 0),
      sub: `Paid out ${formatCoins(data?.totalPaidOut ?? 0)}`,
      color: 'from-amber-500 to-orange-600',
      compact: true,
    },
    {
      icon: Wallet,
      label: 'House profit',
      value: Number(data?.houseProfit ?? 0),
      sub: `${data?.pendingWithdrawals ?? 0} withdrawals pending`,
      color: 'from-emerald-500 to-green-600',
      compact: true,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} hover className="relative overflow-hidden">
            <div
              className={`absolute -right-6 -top-6 size-20 rounded-full bg-gradient-to-br ${card.color} opacity-20 blur-2xl`}
            />
            <div className={`mb-2 inline-flex rounded-lg bg-gradient-to-br ${card.color} p-2`}>
              <card.icon className="size-4 text-white" />
            </div>
            <p className="text-xl font-black">
              <CountUp value={card.value} compact={card.compact} />
            </p>
            <p className="text-xs text-[var(--text-muted)]">{card.label}</p>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">{card.sub}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-4 font-bold">Last 7 days</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.chart ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="day"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                tickFormatter={(value: string) => value.slice(5)}
              />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  background: '#0b0e1e',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="wagered" fill="#22d3ee" radius={[6, 6, 0, 0]} name="Wagered" />
              <Bar dataKey="houseProfit" fill="#a855f7" radius={[6, 6, 0, 0]} name="House profit" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">Per game</h2>
        {!data?.perGame.length ? (
          <p className="text-sm text-[var(--text-muted)]">No bets recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs text-[var(--text-muted)]">
                  <th className="pb-2">Game</th>
                  <th className="pb-2">Bets</th>
                  <th className="pb-2">Wagered</th>
                  <th className="pb-2 text-right">House profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.perGame.map((row) => (
                  <tr key={row.game}>
                    <td className="py-2 font-medium">{GAME_LABELS[row.game] ?? row.game}</td>
                    <td className="py-2">{row.bets}</td>
                    <td className="py-2">{formatCoins(row.wagered)}</td>
                    <td className="py-2 text-right">
                      <Badge color={Number(row.houseProfit) >= 0 ? 'green' : 'rose'}>
                        {formatCoins(row.houseProfit)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
