'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, Button, Badge } from '@/components/ui';
import { apiFetch, formatCoins, GAME_LABELS } from '@/lib/utils';

interface AdminGame {
  id: string;
  key: string;
  name: string;
  enabled: boolean;
  houseEdge: number;
  minBet: string;
  maxBet: string;
  _count: { bets: number };
}

/** Enable/disable games and tune their limits. */
export default function AdminGamesPage() {
  const queryClient = useQueryClient();

  const { data: games } = useQuery({
    queryKey: ['admin-games'],
    queryFn: () => apiFetch<AdminGame[]>('/api/admin/games'),
  });

  const update = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/api/admin/games', { method: 'PATCH', body: JSON.stringify(payload) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-games'] }),
  });

  return (
    <Card>
      <h2 className="mb-3 font-bold">Games</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs text-[var(--text-muted)]">
              <th className="pb-2">Game</th>
              <th className="pb-2">Edge</th>
              <th className="pb-2">Limits</th>
              <th className="pb-2">Bets</th>
              <th className="pb-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {games?.map((game) => (
              <tr key={game.id}>
                <td className="py-3 font-medium">{GAME_LABELS[game.key] ?? game.name}</td>
                <td className="py-3">{(game.houseEdge * 100).toFixed(1)}%</td>
                <td className="py-3 text-xs text-[var(--text-muted)]">
                  {formatCoins(game.minBet)} – {formatCoins(game.maxBet)}
                </td>
                <td className="py-3">{game._count.bets}</td>
                <td className="py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Badge color={game.enabled ? 'green' : 'rose'}>
                      {game.enabled ? 'Live' : 'Disabled'}
                    </Badge>
                    <Button
                      size="sm"
                      variant={game.enabled ? 'danger' : 'success'}
                      loading={update.isPending}
                      onClick={() => update.mutate({ id: game.id, enabled: !game.enabled })}
                    >
                      {game.enabled ? 'Disable' : 'Enable'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
