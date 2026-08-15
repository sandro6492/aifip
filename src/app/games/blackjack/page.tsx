'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSession } from 'next-auth/react';
import { Button, Card, Badge } from '@/components/ui';
import { GameShell, BetControls, FairnessPanel } from '@/components/games/shell';
import { useGameAction } from '@/hooks/use-game';
import { useSound } from '@/hooks/use-sound';
import { formatCoins, cn } from '@/lib/utils';

interface Card_ {
  rank: string;
  suit: string;
}

interface Hand {
  cards: Card_[];
  wager: string;
  doubled: boolean;
  stood: boolean;
  busted: boolean;
  outcome?: 'WIN' | 'LOSE' | 'PUSH' | 'BLACKJACK';
  payout?: string;
  value: { total: number; soft: boolean };
}

interface BJState {
  hands: Hand[];
  activeHand: number;
  dealer: Card_[];
  dealerValue: { total: number; soft: boolean };
  insurance: string | null;
  insuranceOffered: boolean;
  finished: boolean;
}

interface BJResponse {
  betId?: string;
  state: BJState;
  finished: boolean;
  canSplit?: boolean;
  canDouble?: boolean;
  insuranceOffered?: boolean;
  payout?: string;
  balance?: string;
  serverSeedHash?: string;
  serverSeed?: string;
  nonce?: number;
}

/** Blackjack with split, double and insurance. All rules enforced server-side. */
export default function BlackjackPage() {
  const { data: session } = useSession();
  const { call, loading, error } = useGameAction<never>();
  const playSound = useSound();

  const [wager, setWager] = useState(1000);
  const [betId, setBetId] = useState<string | null>(null);
  const [state, setState] = useState<BJState | null>(null);
  const [meta, setMeta] = useState<BJResponse | null>(null);

  async function deal() {
    const data = (await call('/api/games/blackjack/start', {
      wager: String(wager),
    })) as BJResponse | null;
    if (!data) return;
    setBetId(data.betId ?? null);
    setState(data.state);
    setMeta(data);
    playSound('flip');
    if (data.finished) settleFeedback(data);
  }

  async function act(action: 'hit' | 'stand' | 'double' | 'split' | 'insurance') {
    if (!betId || loading) return;
    const data = (await call('/api/games/blackjack/action', { betId, action })) as
      | BJResponse
      | null;
    if (!data) return;
    setState(data.state);
    setMeta({ ...meta, ...data });
    playSound('reveal');
    if (data.finished) settleFeedback(data);
  }

  function settleFeedback(data: BJResponse) {
    const won = data.state.hands.some((h) => h.outcome === 'WIN' || h.outcome === 'BLACKJACK');
    if (won) {
      playSound('win');
      void import('@/lib/confetti').then((m) => m.fireConfetti('medium'));
    } else {
      playSound('lose');
    }
    setBetId(null);
  }

  const inHand = Boolean(betId) && !state?.finished;
  const activeHand = state?.hands[state.activeHand];

  return (
    <GameShell
      title="Blackjack"
      emoji="🃏"
      description="Beat the dealer — split, double, insure"
      sidebar={
        <>
          <BetControls wager={wager} setWager={setWager} disabled={inHand}>
            {!inHand ? (
              <Button
                className="w-full"
                size="lg"
                loading={loading}
                disabled={!session?.user || wager < 100}
                onClick={deal}
              >
                Deal for {formatCoins(wager)}
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" loading={loading} onClick={() => act('hit')}>
                  Hit
                </Button>
                <Button size="sm" variant="secondary" loading={loading} onClick={() => act('stand')}>
                  Stand
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={loading}
                  disabled={activeHand?.cards.length !== 2}
                  onClick={() => act('double')}
                >
                  Double
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={loading}
                  disabled={!meta?.canSplit}
                  onClick={() => act('split')}
                >
                  Split
                </Button>
                {state?.insuranceOffered && !state.insurance && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="col-span-2"
                    loading={loading}
                    onClick={() => act('insurance')}
                  >
                    Insurance ({formatCoins(Math.floor(wager / 2))})
                  </Button>
                )}
              </div>
            )}

            {error && <p className="text-xs text-rose-400">{error}</p>}
          </BetControls>

          <Card className="space-y-1 text-xs text-[var(--text-muted)]">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Table rules</h3>
            <p>· Blackjack pays 3:2</p>
            <p>· Dealer stands on all 17s</p>
            <p>· Insurance pays 2:1</p>
            <p>· Split up to 4 hands</p>
            <p>· 6-deck shoe, shuffled per hand</p>
          </Card>

          <FairnessPanel
            serverSeedHash={meta?.serverSeedHash}
            nonce={meta?.nonce}
            serverSeed={meta?.serverSeed}
          />
        </>
      }
    >
      <Card className="min-h-[30rem] bg-gradient-to-b from-emerald-950/40 to-slate-950/60 p-6">
        {/* Dealer */}
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-sm font-bold">Dealer</span>
            {state && (
              <Badge color="slate">
                {state.dealerValue.total}
                {state.dealerValue.soft && !state.finished ? '+' : ''}
              </Badge>
            )}
          </div>
          <div className="flex gap-2">
            <AnimatePresence>
              {state?.dealer.map((card, index) => (
                <PlayingCard key={`d-${index}`} card={card} delay={index * 0.1} />
              ))}
              {state && !state.finished && <PlayingCard key="hole" hidden delay={0.15} />}
              {!state && <PlaceholderCards />}
            </AnimatePresence>
          </div>
        </div>

        {/* Player hands */}
        <div className="space-y-6">
          {state?.hands.map((hand, handIndex) => (
            <div
              key={handIndex}
              className={cn(
                'rounded-xl p-3 transition-colors',
                !state.finished && handIndex === state.activeHand
                  ? 'bg-cyan-500/10 ring-1 ring-cyan-400/40'
                  : '',
              )}
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold">
                  {state.hands.length > 1 ? `Hand ${handIndex + 1}` : 'Your hand'}
                </span>
                <Badge color={hand.busted ? 'rose' : 'cyan'}>{hand.value.total}</Badge>
                <span className="text-xs text-[var(--text-muted)]">
                  {formatCoins(hand.wager)} coins
                </span>
                {hand.outcome && (
                  <Badge
                    color={
                      hand.outcome === 'LOSE'
                        ? 'rose'
                        : hand.outcome === 'PUSH'
                          ? 'slate'
                          : 'green'
                    }
                  >
                    {hand.outcome === 'BLACKJACK' ? 'Blackjack!' : hand.outcome}
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {hand.cards.map((card, index) => (
                  <PlayingCard key={`${handIndex}-${index}`} card={card} delay={index * 0.1} />
                ))}
              </div>
            </div>
          ))}

          {!state && (
            <div>
              <p className="mb-2 text-sm font-bold">Your hand</p>
              <div className="flex gap-2">
                <PlaceholderCards />
              </div>
            </div>
          )}
        </div>

        {state?.finished && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 text-center"
          >
            <p className="text-lg font-black">
              {meta?.payout && Number(meta.payout) > 0 ? (
                <span className="text-emerald-400">Paid out {formatCoins(meta.payout)} coins</span>
              ) : (
                <span className="text-rose-400">Dealer takes it</span>
              )}
            </p>
          </motion.div>
        )}
      </Card>
    </GameShell>
  );
}

function PlayingCard({
  card,
  hidden,
  delay = 0,
}: {
  card?: Card_;
  hidden?: boolean;
  delay?: number;
}) {
  const red = card?.suit === '♥' || card?.suit === '♦';

  return (
    <motion.div
      initial={{ opacity: 0, y: -30, rotateY: 180 }}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      transition={{ delay, type: 'spring', stiffness: 200, damping: 18 }}
      className={cn(
        'flex h-24 w-16 flex-col items-center justify-center rounded-lg border-2 shadow-xl sm:h-28 sm:w-20',
        hidden
          ? 'border-purple-400/30 bg-gradient-to-br from-purple-800 to-indigo-900'
          : 'border-white/20 bg-white',
      )}
    >
      {hidden ? (
        <span className="text-2xl opacity-50">🂠</span>
      ) : (
        <>
          <span className={cn('text-xl font-black', red ? 'text-rose-600' : 'text-slate-900')}>
            {card?.rank}
          </span>
          <span className={cn('text-2xl', red ? 'text-rose-600' : 'text-slate-900')}>
            {card?.suit}
          </span>
        </>
      )}
    </motion.div>
  );
}

function PlaceholderCards() {
  return (
    <>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="h-24 w-16 rounded-lg border-2 border-dashed border-white/10 sm:h-28 sm:w-20"
        />
      ))}
    </>
  );
}
