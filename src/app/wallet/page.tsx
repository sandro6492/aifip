'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, Coins, Gift } from 'lucide-react';
import { useState } from 'react';
import { Card, Button, Badge, Input } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { apiFetch, formatCoins } from '@/lib/utils';
import { COINS_PER_USD } from '@/lib/constants';
import { useBalanceStore } from '@/store';

/** Wallet overview: balance, USD equivalent, promo redemption. */
export default function WalletPage() {
  const setCoins = useBalanceStore((s) => s.setCoins);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const { data: balance, refetch } = useQuery({
    queryKey: ['balance'],
    queryFn: () => apiFetch<{ coins: string; usdValue: number }>('/api/wallet/balance'),
  });

  async function redeem() {
    setLoading(true);
    setMessage('');
    try {
      const result = await apiFetch<{ amount: string; balance: string }>('/api/wallet/promo', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setCoins(result.balance);
      setMessage(`Redeemed ${formatCoins(result.amount)} coins!`);
      setCode('');
      refetch();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-black">Wallet</h1>

      {/* Balance */}
      <Card className="relative overflow-hidden">
        <div className="absolute -right-10 -top-10 size-40 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[var(--text-muted)]">Available balance</p>
            <p className="flex items-center gap-2 text-4xl font-black">
              <Coins className="size-8 text-amber-400" />
              <CountUp value={Number(balance?.coins ?? 0)} />
            </p>
            <p className="mt-1 text-sm text-emerald-300">
              ≈ ${(balance?.usdValue ?? 0).toFixed(2)} withdrawable in crypto
            </p>
          </div>

          <div className="flex gap-2">
            <Link href="/wallet/deposit">
              <Button icon={<ArrowDownToLine className="size-4" />}>Deposit</Button>
            </Link>
            <Link href="/wallet/withdraw">
              <Button variant="secondary" icon={<ArrowUpFromLine className="size-4" />}>
                Withdraw
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Rate explainer */}
      <Card className="border-cyan-500/25 bg-cyan-500/[0.04]">
        <h2 className="font-bold">Exchange rate</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <Badge color="green">Deposit</Badge>
            <p className="mt-2 text-lg font-black">
              $1 = {COINS_PER_USD.toLocaleString()} coins
            </p>
            <p className="text-xs text-[var(--text-muted)]">Pay by crypto or card</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <Badge color="amber">Withdraw</Badge>
            <p className="mt-2 text-lg font-black">
              {COINS_PER_USD.toLocaleString()} coins = $1
            </p>
            <p className="text-xs text-[var(--text-muted)]">Paid out in crypto</p>
          </div>
        </div>
      </Card>

      {/* Promo code */}
      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 font-bold">
          <Gift className="size-4 text-purple-400" />
          Redeem a promo code
        </h2>
        <div className="flex gap-2">
          <Input
            placeholder="ENTER CODE"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <Button loading={loading} disabled={code.length < 3} onClick={redeem}>
            Redeem
          </Button>
        </div>
        {message && <p className="text-sm text-cyan-300">{message}</p>}
      </Card>

      <Link href="/dashboard/history" className="block text-center text-sm text-cyan-400 hover:underline">
        View full transaction history →
      </Link>
    </div>
  );
}
