'use client';

import { useState, useMemo } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { Button, Card, Badge, Spinner } from '@/components/ui';
import { GameShell, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { apiFetch, formatCoins, cn } from '@/lib/utils';
import { RARITY_META } from '@/lib/constants';

interface CaseItem {
  id: string;
  name: string;
  rarity: keyof typeof RARITY_META;
  value: string;
  chance: number;
}

interface Crate {
  id: string;
  name: string;
  slug: string;
  price: string;
  items: CaseItem[];
}

interface OpenResult {
  item: { id: string; name: string; rarity: keyof typeof RARITY_META; value: string };
  pool: { id: string; name: string; rarity: keyof typeof RARITY_META; value: string }[];
  payout: string;
  profit: string;
  balance: string;
  serverSeedHash: string;
  nonce: number;
}

const REEL_LENGTH = 60;
const WINNER_INDEX = 50;
const ITEM_WIDTH = 128;

/** Case opening with a CS-style spinning reel that lands on the server's item. */
export default function CasesPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<never>();
  const playSound = useSound();
  const controls = useAnimation();

  const [selected, setSelected] = useState<Crate | null>(null);
  const [result, setResult] = useState<OpenResult | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [reel, setReel] = useState<OpenResult['pool']>([]);

  const { data: crates, isLoading } = useQuery({
    queryKey: ['cases'],
    queryFn: () => apiFetch<Crate[]>('/api/games/cases/list'),
  });

  const active = selected ?? crates?.[0] ?? null;

  // Idle reel preview built from the selected case's drop table.
  const previewReel = useMemo(() => {
    if (!active) return [];
    return Array.from(
      { length: REEL_LENGTH },
      (_, i) => active.items[i % active.items.length],
    );
  }, [active]);

  async function open() {
    if (!active || spinning || loading) return;
    setSpinning(true);
    setResult(null);
    playSound('click');

    const data = (await call('/api/games/cases/open', { caseId: active.id })) as OpenResult | null;
    if (!data) {
      setSpinning(false);
      return;
    }

    // Build a reel where the winning item sits at a fixed index.
    const strip = Array.from(
      { length: REEL_LENGTH },
      () => data.pool[Math.floor(Math.random() * data.pool.length)],
    );
    strip[WINNER_INDEX] = data.item;
    setReel(strip);

    await controls.set({ x: 0 });
    await controls.start({
      x: -(WINNER_INDEX * ITEM_WIDTH) + ITEM_WIDTH * 1.5,
      transition: { duration: 5.5, ease: [0.12, 0.7, 0.2, 1] },
    });

    setSpinning(false);
    setResult(data);

    const profitable = Number(data.profit) > 0;
    playSound(profitable ? 'bigwin' : 'lose');
    if (profitable) {
      const { fireConfetti } = await import('@/lib/confetti');
      fireConfetti(Number(data.item.value) > 40000 ? 'large' : 'medium');
    }
  }

  const displayReel = reel.length > 0 ? reel : previewReel;

  return (
    <GameShell
      title="Cases"
      emoji="📦"
      description="Open crates for rare items"
      sidebar={
        <>
          <Card className="space-y-3">
            <h3 className="text-sm font-bold">Choose a case</h3>
            {isLoading ? (
              <Spinner />
            ) : (
              <div className="space-y-2">
                {crates?.map((crate) => (
                  <button
                    key={crate.id}
                    disabled={spinning}
                    onClick={() => {
                      setSelected(crate);
                      setResult(null);
                      setReel([]);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all disabled:opacity-50',
                      active?.id === crate.id
                        ? 'border-cyan-400/60 bg-cyan-500/10'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Package className="size-4 text-cyan-400" />
                      {crate.name}
                    </span>
                    <span className="text-xs font-bold text-amber-300">
                      {formatCoins(crate.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <Button
              className="w-full"
              size="lg"
              loading={loading || spinning}
              disabled={!session?.user || !active}
              onClick={open}
            >
              Open for {active ? formatCoins(active.price) : '—'}
            </Button>

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </Card>

          {active && (
            <Card>
              <h3 className="mb-2 text-sm font-bold">Drop chances</h3>
              <div className="max-h-72 space-y-1.5 overflow-y-auto text-xs">
                {active.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <span
                      className="truncate font-medium"
                      style={{ color: RARITY_META[item.rarity].color }}
                    >
                      {item.name}
                    </span>
                    <span className="shrink-0 text-[var(--text-muted)]">
                      {item.chance.toFixed(2)}% · {formatCoins(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <FairnessPanel serverSeedHash={result?.serverSeedHash} nonce={result?.nonce} />
        </>
      }
    >
      <Card className="overflow-hidden p-0">
        {/* Spinner reel */}
        <div className="relative h-44 overflow-hidden border-b border-white/5 bg-black/30">
          <div className="absolute left-1/2 top-0 z-20 h-full w-0.5 -translate-x-1/2 bg-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.9)]" />
          <div className="absolute left-1/2 top-0 z-20 -ml-2 size-0 border-x-8 border-t-10 border-x-transparent border-t-cyan-400" />

          <motion.div
            animate={controls}
            className="absolute top-1/2 flex -translate-y-1/2 gap-2 px-2"
          >
            {displayReel.map((item, index) => (
              <div
                key={index}
                className="flex h-32 w-30 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border p-2"
                style={{
                  width: ITEM_WIDTH - 8,
                  borderColor: `${RARITY_META[item?.rarity ?? 'COMMON'].color}55`,
                  background: `linear-gradient(180deg, ${RARITY_META[item?.rarity ?? 'COMMON'].color}18, transparent)`,
                }}
              >
                <span className="text-3xl">🎁</span>
                <p
                  className="line-clamp-2 text-center text-[10px] font-bold"
                  style={{ color: RARITY_META[item?.rarity ?? 'COMMON'].color }}
                >
                  {item?.name}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {formatCoins(item?.value ?? 0)}
                </p>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Result */}
        <div className="flex min-h-40 items-center justify-center p-6">
          {result ? (
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-center"
            >
              <div
                className="mx-auto flex size-24 items-center justify-center rounded-2xl border-2 text-5xl"
                style={{
                  borderColor: RARITY_META[result.item.rarity].color,
                  boxShadow: `0 0 40px ${RARITY_META[result.item.rarity].glow}`,
                }}
              >
                🎁
              </div>
              <p
                className="mt-3 text-xl font-black"
                style={{ color: RARITY_META[result.item.rarity].color }}
              >
                {result.item.name}
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <Badge color="slate">{RARITY_META[result.item.rarity].label}</Badge>
                <Badge color={Number(result.profit) > 0 ? 'green' : 'rose'}>
                  {formatCoins(result.item.value)} coins
                </Badge>
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Added to your inventory — sell it any time from your profile.
              </p>
            </motion.div>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">
              {spinning ? 'Opening…' : 'Pick a case and open it'}
            </p>
          )}
        </div>
      </Card>
    </GameShell>
  );
}
