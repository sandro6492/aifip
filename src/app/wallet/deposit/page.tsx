'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, Bitcoin, CreditCard, Copy, Check, AlertTriangle } from 'lucide-react';
import { Card, Button, Badge, Input, Spinner } from '@/components/ui';
import { apiFetch, formatCoins, cn } from '@/lib/utils';
import { COINS_PER_USD, MIN_DEPOSIT_USD } from '@/lib/constants';

interface DepositOptions {
  coinsPerUsd: number;
  assets: {
    symbol: string;
    name: string;
    network: string;
    address: string;
    configured: boolean;
  }[];
}

/**
 * Deposit page.
 * Fixed rate: $1 → 1,000 coins. Crypto addresses come from platform settings,
 * configured by the owner in the admin panel.
 */
export default function DepositPage() {
  const [method, setMethod] = useState<'CRYPTO' | 'CARD'>('CRYPTO');
  const [asset, setAsset] = useState('BTC');
  const [usd, setUsd] = useState(10);
  const [request, setRequest] = useState<{ address: string | null; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['deposit-options'],
    queryFn: () => apiFetch<DepositOptions>('/api/wallet/deposit'),
  });

  const selectedAsset = data?.assets.find((a) => a.symbol === asset);
  const coins = Math.floor(usd * COINS_PER_USD);

  async function submit() {
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch<{ address: string | null; message: string }>(
        '/api/wallet/deposit',
        {
          method: 'POST',
          body: JSON.stringify({ method, usdAmount: usd, asset: method === 'CRYPTO' ? asset : undefined }),
        },
      );
      setRequest(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create deposit');
    } finally {
      setLoading(false);
    }
  }

  function copyAddress() {
    if (!request?.address) return;
    navigator.clipboard.writeText(request.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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
        <h1 className="text-3xl font-black">Deposit</h1>
        <p className="mt-1 text-[var(--text-muted)]">
          $1 = <strong className="text-cyan-300">{COINS_PER_USD.toLocaleString()} coins</strong>
        </p>
      </div>

      {request ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="space-y-4 border-emerald-500/30 bg-emerald-500/[0.04]">
            <Badge color="green">Deposit request created</Badge>
            <p className="text-sm">{request.message}</p>

            {request.address && (
              <div>
                <p className="mb-1.5 text-xs text-[var(--text-muted)]">
                  Send {asset} to this address:
                </p>
                <div className="flex gap-2">
                  <code className="flex-1 truncate rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-xs">
                    {request.address}
                  </code>
                  <Button
                    variant="secondary"
                    onClick={copyAddress}
                    icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>
                Coins are credited once the payment is confirmed. Only send the selected asset on
                the correct network — funds sent on the wrong network cannot be recovered.
              </p>
            </div>

            <Button variant="secondary" className="w-full" onClick={() => setRequest(null)}>
              Make another deposit
            </Button>
          </Card>
        </motion.div>
      ) : (
        <>
          {/* Method */}
          <Card className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'CRYPTO', label: 'Crypto', icon: Bitcoin },
                  { key: 'CARD', label: 'Card', icon: CreditCard },
                ] as const
              ).map((option) => (
                <button
                  key={option.key}
                  onClick={() => setMethod(option.key)}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition-all',
                    method === option.key
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                  )}
                >
                  <option.icon className="size-4" />
                  {option.label}
                </button>
              ))}
            </div>

            {method === 'CRYPTO' && (
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">Choose an asset</p>
                {isLoading ? (
                  <Spinner />
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {data?.assets.map((option) => (
                      <button
                        key={option.symbol}
                        onClick={() => setAsset(option.symbol)}
                        className={cn(
                          'rounded-xl border px-2 py-2.5 text-xs font-bold transition-all',
                          asset === option.symbol
                            ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                            : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                        )}
                      >
                        <span className="block">{option.symbol}</span>
                        <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                          {option.network}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {selectedAsset && !selectedAsset.configured && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-300">
                    <AlertTriangle className="size-3.5" />
                    No receiving address configured for {asset} yet.
                  </p>
                )}
              </div>
            )}

            {/* Amount */}
            <div>
              <Input
                label="Amount in USD"
                type="number"
                min={MIN_DEPOSIT_USD}
                step={1}
                value={usd}
                onChange={(e) => setUsd(Math.max(0, Number(e.target.value)))}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {[5, 10, 25, 50, 100, 250].map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setUsd(amount)}
                    className={cn(
                      'rounded-lg border px-3 py-1 text-xs font-semibold transition-colors',
                      usd === amount
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-white/10 hover:border-white/30',
                    )}
                  >
                    ${amount}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversion preview */}
            <div className="rounded-xl border border-white/10 bg-black/20 p-4 text-center">
              <p className="text-xs text-[var(--text-muted)]">You will receive</p>
              <p className="text-3xl font-black text-amber-400">{formatCoins(coins)}</p>
              <p className="text-xs text-[var(--text-muted)]">coins for ${usd.toFixed(2)}</p>
            </div>

            {error && (
              <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
                {error}
              </p>
            )}

            <Button
              className="w-full"
              size="lg"
              loading={loading}
              disabled={usd < MIN_DEPOSIT_USD}
              onClick={submit}
            >
              Continue with {method === 'CRYPTO' ? asset : 'card'}
            </Button>
          </Card>
        </>
      )}
    </div>
  );
}
