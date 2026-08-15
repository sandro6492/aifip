'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { COINS_PER_USD } from '@/lib/constants';
import { cn } from '@/lib/utils';

const FAQS = [
  {
    q: 'What are coins worth?',
    a: `Coins are the platform currency. They are bought and cashed out at a fixed rate of ${COINS_PER_USD.toLocaleString()} coins per US dollar — deposit $1 and you receive ${COINS_PER_USD.toLocaleString()} coins; withdraw ${COINS_PER_USD.toLocaleString()} coins and you receive $1.`,
  },
  {
    q: 'How do I deposit?',
    a: 'Open the Wallet, choose Deposit, and pick either crypto (BTC, ETH, USDT, USDC, LTC, SOL) or card. Crypto deposits show the platform receiving address for your chosen asset. Coins are credited once the payment is confirmed.',
  },
  {
    q: 'How do withdrawals work?',
    a: 'Withdrawals are paid out in crypto. Enter the coin amount and your wallet address — the coins leave your balance immediately and the payout is released after review. If a request is rejected, your coins are returned in full.',
  },
  {
    q: 'What does "provably fair" mean here?',
    a: 'Before each bet the server commits to a secret seed by publishing its SHA-256 hash. Your result is derived from HMAC(serverSeed, clientSeed:nonce). Rotate your seeds any time to reveal the old server seed and verify every past bet independently.',
  },
  {
    q: 'Are the leaderboards and player counts real?',
    a: 'Yes. The online counter reflects actual open sessions, the win feed streams real settled bets, and leaderboards are aggregated straight from bet rows. Nothing is padded with bots — if a board is empty, that is the honest state.',
  },
  {
    q: 'Can the site change my result after I bet?',
    a: 'No. Multi-step games (Mines, Towers, Blackjack) generate the entire layout or shoe at round start and store it, so the outcome is fixed before you make a single move.',
  },
];

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h2 className="mb-8 text-center text-3xl font-black sm:text-4xl">
        Frequently asked <span className="neon-text">questions</span>
      </h2>

      <div className="space-y-3">
        {FAQS.map((faq, index) => (
          <div key={faq.q} className="glass overflow-hidden rounded-xl">
            <button
              onClick={() => setOpen(open === index ? null : index)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="font-semibold">{faq.q}</span>
              <ChevronDown
                className={cn(
                  'size-4 shrink-0 text-cyan-400 transition-transform',
                  open === index && 'rotate-180',
                )}
              />
            </button>
            <AnimatePresence initial={false}>
              {open === index && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-4 text-sm text-[var(--text-muted)]">{faq.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  );
}
