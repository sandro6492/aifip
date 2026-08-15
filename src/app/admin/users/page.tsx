'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Ban, CheckCircle, Coins } from 'lucide-react';
import { Card, Button, Input, Badge, Modal, EmptyState } from '@/components/ui';
import { apiFetch, formatCoins, timeAgo } from '@/lib/utils';

interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: string;
  banned: boolean;
  level: number;
  createdAt: string;
  lastSeenAt: string;
  emailVerified: string | null;
  balance: { coins: string } | null;
  _count: { bets: number };
}

/** User management: search, ban/unban, adjust balances. */
export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const { data } = useQuery({
    queryKey: ['admin-users', query, page],
    queryFn: () =>
      apiFetch<{ users: AdminUser[]; pages: number }>(
        `/api/admin/users?q=${encodeURIComponent(query)}&page=${page}`,
      ),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-users'] });

  const ban = useMutation({
    mutationFn: (payload: { userId: string; banned: boolean; reason?: string }) =>
      apiFetch('/api/admin/ban', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });

  const adjust = useMutation({
    mutationFn: () =>
      apiFetch('/api/admin/coins', {
        method: 'POST',
        body: JSON.stringify({ userId: target!.id, amount, reason }),
      }),
    onSuccess: () => {
      setTarget(null);
      setAmount('');
      setReason('');
      invalidate();
    },
  });

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex gap-2">
          <Input
            placeholder="Search by username or email"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            suffix={<Search className="size-4 text-slate-500" />}
          />
        </div>
      </Card>

      <Card>
        {!data?.users.length ? (
          <EmptyState title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs text-[var(--text-muted)]">
                  <th className="pb-2">User</th>
                  <th className="pb-2">Balance</th>
                  <th className="pb-2">Bets</th>
                  <th className="pb-2">Joined</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.users.map((user) => (
                  <tr key={user.id}>
                    <td className="py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{user.username}</span>
                        {user.role === 'ADMIN' && <Badge color="rose">Admin</Badge>}
                        {user.banned && <Badge color="rose">Banned</Badge>}
                        {!user.emailVerified && <Badge color="amber">Unverified</Badge>}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">{user.email}</p>
                    </td>
                    <td className="py-3 font-bold text-amber-300">
                      {formatCoins(user.balance?.coins ?? 0)}
                    </td>
                    <td className="py-3">{user._count.bets}</td>
                    <td className="py-3 text-xs text-[var(--text-muted)]">
                      {timeAgo(user.createdAt)}
                    </td>
                    <td className="py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Coins className="size-3.5" />}
                          onClick={() => setTarget(user)}
                        >
                          Coins
                        </Button>
                        <Button
                          size="sm"
                          variant={user.banned ? 'success' : 'danger'}
                          loading={ban.isPending && ban.variables?.userId === user.id}
                          icon={
                            user.banned ? (
                              <CheckCircle className="size-3.5" />
                            ) : (
                              <Ban className="size-3.5" />
                            )
                          }
                          onClick={() =>
                            ban.mutate({
                              userId: user.id,
                              banned: !user.banned,
                              reason: 'Admin action',
                            })
                          }
                        >
                          {user.banned ? 'Unban' : 'Ban'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(data?.pages ?? 1) > 1 && (
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-xs text-[var(--text-muted)]">
              Page {page} of {data!.pages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= (data?.pages ?? 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={`Adjust balance — ${target?.username}`}
      >
        <div className="space-y-3">
          <p className="text-sm text-[var(--text-muted)]">
            Current balance: {formatCoins(target?.balance?.coins ?? 0)} coins. Use a negative
            amount to deduct.
          </p>
          <Input
            label="Amount (coins)"
            type="number"
            placeholder="e.g. 5000 or -2500"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Input
            label="Reason"
            placeholder="Support credit, correction…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              loading={adjust.isPending}
              disabled={!amount}
              onClick={() => adjust.mutate()}
            >
              Apply
            </Button>
            <Button variant="secondary" onClick={() => setTarget(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
