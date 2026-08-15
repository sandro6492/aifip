'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Card, Badge, EmptyState, Button } from '@/components/ui';
import { apiFetch, formatCoins, formatMultiplier, timeAgo, GAME_LABELS, cn } from '@/lib/utils';

interface Tx {
  id: string;
  type: string;
  amount: string;
  balanceAfter: string;
  reference: string | null;
  createdAt: string;
}

const TYPES = ['ALL', 'BET', 'WIN', 'CLAIM', 'DEPOSIT', 'WITHDRAW', 'REFUND', 'ADMIN_ADJUST'];

/** Full match + transaction history, straight from the ledger. */
export default function HistoryPage() {
  const { data: session } = useSession();
  const [tab, setTab] = useState<'bets' | 'transactions'>('bets');
  const [type, setType] = useState('ALL');
  const [page, setPage] = useState(1);

  const { data: profile } = useQuery({
    queryKey: ['profile', session?.user?.username],
    enabled: Boolean(session?.user?.username) && tab === 'bets',
    queryFn: () =>
      apiFetch<{
        history: {
          id: string;
          gameKey: string;
          wager: string;
          payout: string;
          profit: string;
          multiplier: number;
          status: string;
          settledAt: string;
        }[];
      }>(`/api/profile/${session!.user.username}`),
  });

  const { data: transactions } = useQuery({
    queryKey: ['transactions', type, page],
    enabled: tab === 'transactions',
    queryFn: () =>
      apiFetch<{ items: Tx[]; pages: number }>(
        `/api/wallet/transactions?page=${page}&type=${type}`,
      ),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">History</h1>

      <div className="flex gap-2">
        {(['bets', 'transactions'] as const).map((value) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold capitalize transition-colors',
              tab === value ? 'bg-cyan-500/15 text-cyan-300' : 'text-[var(--text-muted)] hover:bg-white/5',
            )}
          >
            {value}
          </button>
        ))}
      </div>

      {tab === 'bets' ? (
        <Card>
          {!profile?.history.length ? (
            <EmptyState title="No bets recorded" description="Every settled bet is stored here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-xs text-[var(--text-muted)]">
                    <th className="pb-2">Game</th>
                    <th className="pb-2">Wager</th>
                    <th className="pb-2">Multiplier</th>
                    <th className="pb-2">Profit</th>
                    <th className="pb-2 text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {profile.history.map((bet) => (
                    <tr key={bet.id}>
                      <td className="py-2.5 font-medium">
                        {GAME_LABELS[bet.gameKey] ?? bet.gameKey}
                      </td>
                      <td className="py-2.5">{formatCoins(bet.wager)}</td>
                      <td className="py-2.5">{formatMultiplier(bet.multiplier)}</td>
                      <td
                        className={cn(
                          'py-2.5 font-bold',
                          Number(bet.profit) > 0
                            ? 'text-emerald-400'
                            : Number(bet.profit) < 0
                              ? 'text-rose-400'
                              : '',
                        )}
                      >
                        {Number(bet.profit) > 0 ? '+' : ''}
                        {formatCoins(bet.profit)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-[var(--text-muted)]">
                        {timeAgo(bet.settledAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {TYPES.map((value) => (
              <button
                key={value}
                onClick={() => {
                  setType(value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                  type === value
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'text-[var(--text-muted)] hover:bg-white/5',
                )}
              >
                {value}
              </button>
            ))}
          </div>

          {!transactions?.items.length ? (
            <EmptyState title="No transactions" description="Claims, bets and payouts appear here." />
          ) : (
            <>
              <div className="divide-y divide-white/5">
                {transactions.items.map((tx) => (
                  <div key={tx.id} className="flex items-center gap-3 py-2.5">
                    <Badge
                      color={
                        tx.type === 'WIN' || tx.type === 'CLAIM' || tx.type === 'DEPOSIT'
                          ? 'green'
                          : tx.type === 'BET' || tx.type === 'WITHDRAW'
                            ? 'rose'
                            : 'slate'
                      }
                    >
                      {tx.type}
                    </Badge>
                    <span className="flex-1 truncate text-xs text-[var(--text-muted)]">
                      {tx.reference ?? '—'}
                    </span>
                    <span
                      className={cn(
                        'text-sm font-bold',
                        Number(tx.amount) > 0 ? 'text-emerald-400' : 'text-rose-400',
                      )}
                    >
                      {Number(tx.amount) > 0 ? '+' : ''}
                      {formatCoins(tx.amount)}
                    </span>
                    <span className="hidden w-24 text-right text-xs text-[var(--text-muted)] sm:block">
                      {timeAgo(tx.createdAt)}
                    </span>
                  </div>
                ))}
              </div>

              {transactions.pages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-xs text-[var(--text-muted)]">
                    Page {page} of {transactions.pages}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= transactions.pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
