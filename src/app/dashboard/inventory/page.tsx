'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Card, Badge, Button, EmptyState } from '@/components/ui';
import { apiFetch, formatCoins, timeAgo } from '@/lib/utils';
import { RARITY_META } from '@/lib/constants';
import { useBalanceStore } from '@/store';

interface InventoryItem {
  id: string;
  name: string;
  rarity: keyof typeof RARITY_META;
  value: string;
  createdAt: string;
}

/** Inventory of items won from cases, sellable back for coins. */
export default function InventoryPage() {
  const queryClient = useQueryClient();
  const setCoins = useBalanceStore((s) => s.setCoins);

  const { data } = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiFetch<{ items: InventoryItem[]; totalValue: string }>('/api/inventory'),
  });

  const sell = useMutation({
    mutationFn: (inventoryId: string) =>
      apiFetch<{ balance: string }>('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({ inventoryId }),
      }),
    onSuccess: (result) => {
      setCoins(result.balance);
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['balance'] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Inventory</h1>
        {data && (
          <Badge color="amber">Total value: {formatCoins(data.totalValue)} coins</Badge>
        )}
      </div>

      {!data?.items.length ? (
        <EmptyState
          title="Your inventory is empty"
          description="Open a case to win items — they land here automatically."
          action={
            <Link href="/games/cases">
              <Button size="sm">Open a case</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
            >
              <Card
                hover
                className="text-center"
                style={{
                  borderColor: `${RARITY_META[item.rarity].color}44`,
                }}
              >
                <div
                  className="mx-auto flex size-16 items-center justify-center rounded-xl border-2 text-3xl"
                  style={{
                    borderColor: RARITY_META[item.rarity].color,
                    boxShadow: `0 0 22px ${RARITY_META[item.rarity].glow}`,
                  }}
                >
                  🎁
                </div>
                <p
                  className="mt-3 font-bold"
                  style={{ color: RARITY_META[item.rarity].color }}
                >
                  {item.name}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {RARITY_META[item.rarity].label} · {timeAgo(item.createdAt)}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3 w-full"
                  loading={sell.isPending && sell.variables === item.id}
                  onClick={() => sell.mutate(item.id)}
                >
                  Sell for {formatCoins(item.value)}
                </Button>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
