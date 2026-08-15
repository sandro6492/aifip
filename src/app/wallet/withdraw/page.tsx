'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { Card, Button, Badge, Input, EmptyState } from '@/components/ui';
import { apiFetch, formatCoins, timeAgo, cn } from '@/lib/utils';
import { COINS_PER_USD } from '@/lib/constants';
import { useBalanceStore } from '@/store';

interface WithdrawData {
  coinsPerUsd: number;
  minCoins: string;
  maxCoins: string;
  assets: string[];
  requests: {
    id: string;
    coinAmount: string;
    usdAmount: number;
    asset: string;
    address: string;
    status: string;
    txHash: string | null;
    createdAt: string;
  }[];
}

/** Withdraw coins to crypto at 1000 coins = $1. */
export default function WithdrawPage() {
  const queryClient = useQueryClient();
  const coins = useBalanceStore((s) => s.coins);
  const setCoins = useBalanceStore((s) => s.setCoins);

  const [amount, setAmount] = useState(10000);
  const [asset, setAsset] = useState('BTC');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { data, refetch } = useQuery({
    queryKey: ['withdraw'],
    queryFn: () => apiFetch<WithdrawData>('/api/wallet/withdraw'),
  });

  const usd = amount / COINS_PER_USD;
  const minCoins = Number(data?.minCoins ?? 10000);

  async function submit() {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const result = await apiFetch<{ usdAmount: number }>('/api/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({ coinAmount: String(amount), asset, address }),
      });
      setSuccess(
        `Withdrawal requested: $${result.usdAmount.toFixed(2)} in ${asset}. It will be reviewed shortly.`,
      );
      setAddress('');
      setCoins(coins - BigInt(amount));
      refetch();
      queryClient.invalidateQueries({ queryKey: ['balance'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request withdrawal');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-10 sm:px-6">
      <Link
        href="/wallet"
        className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)] hover:text-cyan-300"
      >
        <ArrowLeft className="size-4" />
        Back to wallet
      </Link>

      <div>
        <h1 className="text-3xl font-black">Withdraw</h1>
        <p className="mt-1 text-[var(--text-muted)]">
          {COINS_PER_USD.toLocaleString()} coins ={' '}
          <strong className="text-emerald-300">$1</strong>, paid out in crypto
        </p>
      </div>

      <Card className="space-y-4">
        <Input
          label="Coins to withdraw"
          type="number"
          min={minCoins}
          step={1000}
          value={amount}
          onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
        />

        <div className="flex flex-wrap gap-2">
          {[10000, 50000, 100000, 500000].map((value) => (
            <button
              key={value}
              onClick={() => setAmount(value)}
              className={cn(
                'rounded-lg border px-3 py-1 text-xs font-semibold transition-colors',
                amount === value
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                  : 'border-white/10 hover:border-white/30',
              )}
            >
              {formatCoins(value)}
            </button>
          ))}
          <button
            onClick={() => setAmount(Number(coins))}
            className="rounded-lg border border-white/10 px-3 py-1 text-xs font-semibold hover:border-white/30"
          >
            Max
          </button>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">Payout asset</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {(data?.assets ?? ['BTC', 'ETH', 'USDT', 'USDC', 'LTC', 'SOL']).map((symbol) => (
              <button
                key={symbol}
                onClick={() => setAsset(symbol)}
                className={cn(
                  'rounded-xl border py-2 text-xs font-bold transition-all',
                  asset === symbol
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                )}
              >
                {symbol}
              </button>
            ))}
          </div>
        </div>

        <Input
          label={`Your ${asset} wallet address`}
          placeholder="Paste your wallet address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />

        <div className="rounded-xl border border-white/10 bg-black/20 p-4 text-center">
          <p className="text-xs text-[var(--text-muted)]">You will receive</p>
          <p className="text-3xl font-black text-emerald-400">${usd.toFixed(2)}</p>
          <p className="text-xs text-[var(--text-muted)]">
            in {asset} for {formatCoins(amount)} coins
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            Coins are deducted immediately and released as crypto after review. Double-check your
            address — crypto transfers cannot be reversed. If a request is rejected, your coins are
            refunded in full.
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
            {error}
          </p>
        )}
        {success && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
            {success}
          </p>
        )}

        <Button
          className="w-full"
          size="lg"
          loading={loading}
          disabled={amount < minCoins || address.length < 16 || BigInt(amount) > coins}
          onClick={submit}
        >
          Request ${usd.toFixed(2)} payout
        </Button>
      </Card>

      {/* Request history */}
      <Card>
        <h2 className="mb-3 font-bold">Your withdrawal requests</h2>
        {!data?.requests.length ? (
          <EmptyState title="No withdrawals yet" />
        ) : (
          <div className="divide-y divide-white/5">
            {data.requests.map((request) => (
              <div key={request.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    ${request.usdAmount.toFixed(2)} in {request.asset}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {formatCoins(request.coinAmount)} coins · {timeAgo(request.createdAt)}
                  </p>
                </div>
                <Badge
                  color={
                    request.status === 'COMPLETED' || request.status === 'APPROVED'
                      ? 'green'
                      : request.status === 'REJECTED'
                        ? 'rose'
                        : 'amber'
                  }
                >
                  {request.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
