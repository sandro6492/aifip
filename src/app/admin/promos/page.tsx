'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Card, Button, Input, Badge, EmptyState } from '@/components/ui';
import { apiFetch, formatCoins, timeAgo } from '@/lib/utils';

interface Promo {
  id: string;
  code: string;
  amount: string;
  maxUses: number;
  uses: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
  _count: { redemptions: number };
}

/** Create and manage promo codes. */
export default function AdminPromosPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ code: '', amount: '5000', maxUses: 100 });
  const [error, setError] = useState('');

  const { data: promos } = useQuery({
    queryKey: ['admin-promos'],
    queryFn: () => apiFetch<Promo[]>('/api/admin/promos'),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin-promos'] });

  const create = useMutation({
    mutationFn: () =>
      apiFetch('/api/admin/promos', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: form.amount, maxUses: Number(form.maxUses) }),
      }),
    onSuccess: () => {
      setForm({ code: '', amount: '5000', maxUses: 100 });
      setError('');
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  const toggle = useMutation({
    mutationFn: (payload: { id: string; active: boolean }) =>
      apiFetch('/api/admin/promos', { method: 'PATCH', body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-5">
      <Card className="space-y-3">
        <h2 className="font-bold">Create a promo code</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Code"
            placeholder="WELCOME2026"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
          />
          <Input
            label="Coins"
            type="number"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
          />
          <Input
            label="Max uses"
            type="number"
            value={form.maxUses}
            onChange={(e) => setForm({ ...form, maxUses: Number(e.target.value) })}
          />
        </div>
        {error && <p className="text-xs text-rose-400">{error}</p>}
        <Button
          loading={create.isPending}
          disabled={form.code.length < 3}
          onClick={() => create.mutate()}
          icon={<Plus className="size-4" />}
        >
          Create code
        </Button>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">Active codes</h2>
        {!promos?.length ? (
          <EmptyState title="No promo codes yet" />
        ) : (
          <div className="divide-y divide-white/5">
            {promos.map((promo) => (
              <div key={promo.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-mono font-bold text-cyan-300">{promo.code}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {formatCoins(promo.amount)} coins · {promo.uses}/{promo.maxUses} used ·{' '}
                    {timeAgo(promo.createdAt)}
                  </p>
                </div>
                <Badge color={promo.active ? 'green' : 'slate'}>
                  {promo.active ? 'Active' : 'Disabled'}
                </Badge>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={toggle.isPending}
                  onClick={() => toggle.mutate({ id: promo.id, active: !promo.active })}
                >
                  {promo.active ? 'Disable' : 'Enable'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
