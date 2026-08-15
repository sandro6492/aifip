'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { Card, Button, Input, Badge, EmptyState } from '@/components/ui';
import { apiFetch, formatCoins, timeAgo, cn } from '@/lib/utils';

interface RequestRow {
  id: string;
  coinAmount?: string;
  usdAmount: number;
  asset: string | null;
  address: string | null;
  status: string;
  txHash: string | null;
  createdAt: string;
  user: { username: string; email: string; level: number };
}

/** Withdraw + deposit request queues. Rejecting a withdrawal refunds the coins. */
export default function AdminRequestsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('PENDING');
  const [txHash, setTxHash] = useState<Record<string, string>>({});

  const { data } = useQuery({
    queryKey: ['admin-requests', status],
    refetchInterval: 20_000,
    queryFn: () =>
      apiFetch<{ withdrawals: RequestRow[]; deposits: RequestRow[] }>(
        `/api/admin/requests?status=${status}`,
      ),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-requests'] });

  const resolveWithdraw = useMutation({
    mutationFn: (payload: { id: string; status: string; txHash?: string }) =>
      apiFetch('/api/admin/requests', { method: 'PATCH', body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });

  const resolveDeposit = useMutation({
    mutationFn: (payload: { id: string; status: string; txHash?: string }) =>
      apiFetch('/api/admin/requests', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {['PENDING', 'COMPLETED', 'REJECTED', 'ALL'].map((value) => (
          <button
            key={value}
            onClick={() => setStatus(value)}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors',
              status === value
                ? 'bg-rose-500/15 text-rose-300'
                : 'text-[var(--text-muted)] hover:bg-white/5',
            )}
          >
            {value}
          </button>
        ))}
      </div>

      {/* Withdrawals */}
      <Card>
        <h2 className="mb-3 font-bold">Withdraw requests ({data?.withdrawals.length ?? 0})</h2>
        {!data?.withdrawals.length ? (
          <EmptyState title="No withdrawal requests" />
        ) : (
          <div className="space-y-3">
            {data.withdrawals.map((request) => (
              <div key={request.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {request.user.username}{' '}
                      <span className="text-xs text-[var(--text-muted)]">
                        ({request.user.email})
                      </span>
                    </p>
                    <p className="text-sm">
                      <strong className="text-emerald-400">${request.usdAmount.toFixed(2)}</strong>{' '}
                      in {request.asset} for {formatCoins(request.coinAmount ?? 0)} coins
                    </p>
                    <p className="mt-1 break-all font-mono text-[10px] text-[var(--text-muted)]">
                      {request.address}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {timeAgo(request.createdAt)}
                    </p>
                  </div>
                  <Badge
                    color={
                      request.status === 'COMPLETED'
                        ? 'green'
                        : request.status === 'REJECTED'
                          ? 'rose'
                          : 'amber'
                    }
                  >
                    {request.status}
                  </Badge>
                </div>

                {request.status === 'PENDING' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Input
                      placeholder="Transaction hash (after sending)"
                      value={txHash[request.id] ?? ''}
                      onChange={(e) => setTxHash({ ...txHash, [request.id]: e.target.value })}
                      className="min-w-40 flex-1"
                    />
                    <Button
                      size="sm"
                      variant="success"
                      icon={<Check className="size-3.5" />}
                      loading={resolveWithdraw.isPending}
                      onClick={() =>
                        resolveWithdraw.mutate({
                          id: request.id,
                          status: 'COMPLETED',
                          txHash: txHash[request.id],
                        })
                      }
                    >
                      Mark paid
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<X className="size-3.5" />}
                      loading={resolveWithdraw.isPending}
                      onClick={() =>
                        resolveWithdraw.mutate({ id: request.id, status: 'REJECTED' })
                      }
                    >
                      Reject &amp; refund
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Deposits */}
      <Card>
        <h2 className="mb-3 font-bold">Deposit requests ({data?.deposits.length ?? 0})</h2>
        {!data?.deposits.length ? (
          <EmptyState title="No deposit requests" />
        ) : (
          <div className="space-y-3">
            {data.deposits.map((request) => (
              <div key={request.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{request.user.username}</p>
                    <p className="text-sm">
                      ${request.usdAmount.toFixed(2)} → {formatCoins(request.coinAmount ?? 0)} coins
                      {request.asset && ` · ${request.asset}`}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {timeAgo(request.createdAt)}
                    </p>
                  </div>
                  <Badge
                    color={
                      request.status === 'COMPLETED'
                        ? 'green'
                        : request.status === 'REJECTED'
                          ? 'rose'
                          : 'amber'
                    }
                  >
                    {request.status}
                  </Badge>
                </div>

                {request.status === 'PENDING' && (
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant="success"
                      loading={resolveDeposit.isPending}
                      onClick={() =>
                        resolveDeposit.mutate({ id: request.id, status: 'COMPLETED' })
                      }
                    >
                      Confirm &amp; credit coins
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={resolveDeposit.isPending}
                      onClick={() => resolveDeposit.mutate({ id: request.id, status: 'REJECTED' })}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
