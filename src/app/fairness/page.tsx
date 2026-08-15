'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, RefreshCw, Check, X } from 'lucide-react';
import { Card, Button, Input, Badge, EmptyState } from '@/components/ui';
import { apiFetch, timeAgo } from '@/lib/utils';

interface FairnessData {
  active: { serverSeedHash: string; clientSeed: string; nonce: number; createdAt: string } | null;
  revealed: {
    id: string;
    serverSeed: string;
    serverSeedHash: string;
    clientSeed: string;
    nonce: number;
    revealedAt: string;
  }[];
}

interface VerifyResult {
  gameKey: string;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  multiplier: number;
  hashMatches: boolean;
}

/**
 * Provably fair centre: view the current commitment, rotate seeds to reveal the old
 * server seed, and verify any settled bet.
 */
export default function FairnessPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [newSeed, setNewSeed] = useState('');
  const [betId, setBetId] = useState('');
  const [verified, setVerified] = useState<VerifyResult | null>(null);
  const [verifyError, setVerifyError] = useState('');

  const { data } = useQuery({
    queryKey: ['fairness'],
    enabled: Boolean(session?.user),
    queryFn: () => apiFetch<FairnessData>('/api/fairness'),
  });

  const rotate = useMutation({
    mutationFn: () =>
      apiFetch('/api/fairness', {
        method: 'POST',
        body: JSON.stringify({ clientSeed: newSeed || Math.random().toString(36).slice(2, 12) }),
      }),
    onSuccess: () => {
      setNewSeed('');
      queryClient.invalidateQueries({ queryKey: ['fairness'] });
    },
  });

  async function verify() {
    setVerifyError('');
    setVerified(null);
    try {
      const result = await apiFetch<VerifyResult>('/api/fairness/verify', {
        method: 'POST',
        body: JSON.stringify({ betId: betId.trim() }),
      });
      setVerified(result);
    } catch (error) {
      setVerifyError(error instanceof Error ? error.message : 'Verification failed');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="text-center">
        <div className="mx-auto mb-3 inline-flex rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 p-3">
          <ShieldCheck className="size-6 text-white" />
        </div>
        <h1 className="text-3xl font-black">Provably fair</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--text-muted)]">
          Before every bet the server commits to a secret seed by publishing its SHA-256 hash.
          Your result comes from <code className="text-cyan-300">HMAC-SHA256(serverSeed, clientSeed:nonce)</code>.
          Rotate your seeds to reveal the old server seed and verify every past bet yourself.
        </p>
      </div>

      {session?.user ? (
        <>
          <Card className="space-y-3">
            <h2 className="font-bold">Your active seed pair</h2>
            {data?.active ? (
              <div className="space-y-2 text-xs">
                <Field label="Server seed hash (commitment)" value={data.active.serverSeedHash} />
                <Field label="Client seed" value={data.active.clientSeed} />
                <Field label="Bets made with this pair" value={String(data.active.nonce)} />
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">
                A seed pair is created automatically with your first bet.
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <Input
                placeholder="Your new client seed (optional)"
                value={newSeed}
                onChange={(e) => setNewSeed(e.target.value.replace(/[^\w-]/g, ''))}
              />
              <Button
                loading={rotate.isPending}
                onClick={() => rotate.mutate()}
                icon={<RefreshCw className="size-4" />}
              >
                Rotate
              </Button>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Rotating reveals your current server seed so all previous bets become verifiable.
            </p>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-bold">Verify a bet</h2>
            <div className="flex gap-2">
              <Input
                placeholder="Paste a bet ID"
                value={betId}
                onChange={(e) => setBetId(e.target.value)}
              />
              <Button onClick={verify} disabled={betId.length < 10}>
                Verify
              </Button>
            </div>

            {verifyError && <p className="text-sm text-rose-400">{verifyError}</p>}

            {verified && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-3 text-xs">
                <Badge color={verified.hashMatches ? 'green' : 'rose'}>
                  {verified.hashMatches ? (
                    <>
                      <Check className="size-3" /> Hash verified
                    </>
                  ) : (
                    <>
                      <X className="size-3" /> Hash mismatch
                    </>
                  )}
                </Badge>
                <Field label="Game" value={verified.gameKey} />
                <Field label="Server seed" value={verified.serverSeed} />
                <Field label="Server seed hash" value={verified.serverSeedHash} />
                <Field label="Client seed" value={verified.clientSeed} />
                <Field label="Nonce" value={String(verified.nonce)} />
                <Field label="Multiplier" value={`${verified.multiplier}×`} />
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Revealed seed history</h2>
            {!data?.revealed.length ? (
              <EmptyState
                title="Nothing revealed yet"
                description="Rotate your seed pair to reveal your first server seed."
              />
            ) : (
              <div className="space-y-3">
                {data.revealed.map((pair) => (
                  <div key={pair.id} className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs">
                    <p className="mb-1 text-[10px] text-[var(--text-muted)]">
                      Revealed {timeAgo(pair.revealedAt)} · {pair.nonce} bets
                    </p>
                    <Field label="Server seed" value={pair.serverSeed} />
                    <Field label="Client seed" value={pair.clientSeed} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : (
        <EmptyState
          title="Sign in to manage your seeds"
          description="Seed pairs are tied to your account."
        />
      )}

      <Card>
        <h2 className="mb-2 font-bold">How to verify manually</h2>
        <pre className="overflow-x-auto rounded-xl bg-black/40 p-4 text-[11px] leading-relaxed text-cyan-200">
{`const crypto = require('crypto');

// 1. Confirm the commitment
crypto.createHash('sha256').update(serverSeed).digest('hex') === serverSeedHash

// 2. Recompute the result stream
const hmac = crypto
  .createHmac('sha256', serverSeed)
  .update(\`\${clientSeed}:\${nonce}:0\`)
  .digest();

// 3. First float in [0,1)
const float =
  hmac[0] / 256 + hmac[1] / 256 ** 2 + hmac[2] / 256 ** 3 + hmac[3] / 256 ** 4;`}
        </pre>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[var(--text-muted)]">{label}</p>
      <p className="break-all font-mono text-[10px]">{value}</p>
    </div>
  );
}
