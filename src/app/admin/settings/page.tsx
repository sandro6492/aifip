'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, Bitcoin, AlertTriangle } from 'lucide-react';
import { Card, Button, Input, Badge } from '@/components/ui';
import { apiFetch } from '@/lib/utils';
import { SUPPORTED_DEPOSIT_ASSETS, COINS_PER_USD } from '@/lib/constants';

interface Setting {
  key: string;
  value: string;
  updatedAt: string;
}

/**
 * Platform settings.
 *
 * This is where the operator pastes the crypto receiving addresses shown to users
 * on the deposit page. Until an address is set, that asset is unavailable for deposits.
 */
export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const { data: settings } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiFetch<Setting[]>('/api/admin/settings'),
  });

  useEffect(() => {
    if (settings) {
      setValues(Object.fromEntries(settings.map((s) => [s.key, s.value])));
    }
  }, [settings]);

  const save = useMutation({
    mutationFn: () =>
      apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          entries: Object.entries(values).map(([key, value]) => ({ key, value })),
        }),
      }),
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Bitcoin className="size-5 text-amber-400" />
          <h2 className="font-bold">Crypto receiving addresses</h2>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            These addresses are shown to players on the deposit page. Assets left blank are
            disabled for deposits. Double-check every address and network before saving.
          </p>
        </div>

        <div className="space-y-3">
          {SUPPORTED_DEPOSIT_ASSETS.map((asset) => {
            const key = `deposit_address_${asset.symbol}`;
            const filled = Boolean(values[key]);
            return (
              <div key={asset.symbol}>
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-xs font-bold">{asset.symbol}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {asset.name} · {asset.network}
                  </span>
                  <Badge color={filled ? 'green' : 'slate'}>
                    {filled ? 'Configured' : 'Not set'}
                  </Badge>
                </div>
                <Input
                  placeholder={`Your ${asset.symbol} address (${asset.network})`}
                  value={values[key] ?? ''}
                  onChange={(e) => setValues({ ...values, [key]: e.target.value.trim() })}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <Button loading={save.isPending} onClick={() => save.mutate()} icon={<Save className="size-4" />}>
            Save addresses
          </Button>
          {saved && <span className="text-sm text-emerald-400">Saved!</span>}
        </div>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">Exchange rate</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Deposits credit <strong className="text-cyan-300">{COINS_PER_USD.toLocaleString()} coins per $1</strong>{' '}
          and withdrawals pay <strong className="text-cyan-300">$1 per {COINS_PER_USD.toLocaleString()} coins</strong>.
          Change this by setting the <code className="text-cyan-300">COINS_PER_USD</code> environment
          variable and restarting the server.
        </p>
      </Card>
    </div>
  );
}
