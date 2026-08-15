'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Check, Volume2, Sun, Moon } from 'lucide-react';
import { Card, Button, Input, Badge } from '@/components/ui';
import { apiFetch } from '@/lib/utils';
import { useUIStore } from '@/store';

interface Settings {
  username: string;
  email: string;
  image: string | null;
  soundEnabled: boolean;
  theme: string;
  emailVerified: string | null;
  referralCode: string;
  _count: { referrals: number };
}

/** Account settings: profile image, sound, theme, referral link. */
export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { soundEnabled, toggleSound, theme, setTheme } = useUIStore();
  const [image, setImage] = useState('');
  const [copied, setCopied] = useState(false);

  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<Settings>('/api/settings'),
  });

  useEffect(() => {
    if (data?.image) setImage(data.image);
  }, [data]);

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  });

  const referralLink =
    typeof window !== 'undefined' && data
      ? `${window.location.origin}/signup?ref=${data.referralCode}`
      : '';

  function copy() {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Settings</h1>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Account</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Username</p>
            <p className="font-semibold">{data?.username ?? '—'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Email</p>
            <p className="flex items-center gap-2 font-semibold">
              {data?.email ?? '—'}
              <Badge color={data?.emailVerified ? 'green' : 'amber'}>
                {data?.emailVerified ? 'Verified' : 'Unverified'}
              </Badge>
            </p>
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Profile picture</h2>
        <Input
          label="Image URL"
          placeholder="https://…"
          value={image}
          onChange={(e) => setImage(e.target.value)}
        />
        <Button size="sm" loading={save.isPending} onClick={() => save.mutate({ image })}>
          Save
        </Button>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Preferences</h2>

        <button
          onClick={() => {
            toggleSound();
            save.mutate({ soundEnabled: !soundEnabled });
          }}
          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 transition-colors hover:bg-white/5"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            <Volume2 className="size-4 text-cyan-400" />
            Sound effects
          </span>
          <Badge color={soundEnabled ? 'green' : 'slate'}>{soundEnabled ? 'On' : 'Off'}</Badge>
        </button>

        <button
          onClick={() => {
            const next = theme === 'dark' ? 'light' : 'dark';
            setTheme(next);
            save.mutate({ theme: next });
          }}
          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 transition-colors hover:bg-white/5"
        >
          <span className="flex items-center gap-2 text-sm font-medium">
            {theme === 'dark' ? (
              <Moon className="size-4 text-purple-400" />
            ) : (
              <Sun className="size-4 text-amber-400" />
            )}
            Theme
          </span>
          <Badge color="purple">{theme === 'dark' ? 'Dark' : 'Light'}</Badge>
        </button>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Referrals</h2>
        <p className="text-xs text-[var(--text-muted)]">
          Share your link — you have referred {data?._count.referrals ?? 0} player
          {data?._count.referrals === 1 ? '' : 's'}.
        </p>
        <div className="flex gap-2">
          <input
            readOnly
            value={referralLink}
            className="flex-1 truncate rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs"
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={copy}
            icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
