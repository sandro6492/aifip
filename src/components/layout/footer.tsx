import Link from 'next/link';
import { COINS_PER_USD } from '@/lib/constants';

/**
 * Footer. Repeats the platform's economics clearly:
 * coins are purchasable and withdrawable at a fixed 1000-coins-per-USD rate.
 */
export function Footer() {
  const year = new Date().getFullYear();

  const columns = [
    {
      title: 'Games',
      links: [
        { href: '/games/coinflip', label: 'Coin Flip' },
        { href: '/games/mines', label: 'Mines' },
        { href: '/games/crash', label: 'Crash' },
        { href: '/games/slots', label: 'Slots' },
        { href: '/games/blackjack', label: 'Blackjack' },
      ],
    },
    {
      title: 'Platform',
      links: [
        { href: '/leaderboard', label: 'Leaderboard' },
        { href: '/wallet', label: 'Wallet' },
        { href: '/wallet/deposit', label: 'Deposit' },
        { href: '/wallet/withdraw', label: 'Withdraw' },
        { href: '/fairness', label: 'Provably Fair' },
      ],
    },
    {
      title: 'Account',
      links: [
        { href: '/signup', label: 'Create account' },
        { href: '/login', label: 'Log in' },
        { href: '/dashboard', label: 'Dashboard' },
        { href: '/dashboard/settings', label: 'Settings' },
      ],
    },
  ];

  return (
    <footer className="mt-20 border-t border-white/5 bg-[var(--bg-elevated)]/50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-purple-600 font-black text-white">
                A
              </div>
              <span className="neon-text text-xl font-black">AIFIP</span>
            </div>
            <p className="mt-4 max-w-sm text-sm text-[var(--text-muted)]">
              Nine provably fair games running on a real coin economy. Every bet, balance
              and leaderboard entry comes from the database — no bots, no padded numbers.
            </p>
            <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-cyan-200">
              <strong className="block text-cyan-300">Exchange rate</strong>
              Deposit: $1 = {COINS_PER_USD.toLocaleString()} coins · Withdraw:{' '}
              {COINS_PER_USD.toLocaleString()} coins = $1. Payouts are sent in crypto.
            </div>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h4 className="mb-3 text-sm font-bold">{column.title}</h4>
              <ul className="space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-[var(--text-muted)] transition-colors hover:text-cyan-300"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/5 pt-6 sm:flex-row">
          <p className="text-xs text-[var(--text-muted)]">© {year} AIFIP. All rights reserved.</p>
          <p className="text-center text-xs text-[var(--text-muted)] sm:text-right">
            Play responsibly. You must be 18 or older to use this platform.
          </p>
        </div>
      </div>
    </footer>
  );
}
