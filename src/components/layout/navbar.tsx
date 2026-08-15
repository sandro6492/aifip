'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import {
  Menu,
  X,
  Coins,
  Bell,
  LogOut,
  User,
  Settings,
  LayoutDashboard,
  Shield,
  Wallet,
  Trophy,
  Gamepad2,
  Volume2,
  VolumeX,
  Sun,
  Moon,
} from 'lucide-react';
import { Button, Badge } from '@/components/ui';
import { CountUp } from '@/components/ui/count-up';
import { apiFetch, cn } from '@/lib/utils';
import { useBalanceStore, useUIStore, useOnlineStore } from '@/store';
import { useSocketEvent } from '@/hooks/use-socket';

const NAV_LINKS = [
  { href: '/games', label: 'Games', icon: Gamepad2 },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
];

export function Navbar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const coins = useBalanceStore((s) => s.coins);
  const setCoins = useBalanceStore((s) => s.setCoins);
  const online = useOnlineStore((s) => s.total);
  const { soundEnabled, toggleSound, theme, setTheme } = useUIStore();

  // Balance is fetched once and then kept live over the socket.
  useQuery({
    queryKey: ['balance'],
    enabled: Boolean(session?.user),
    refetchInterval: 30_000,
    queryFn: async () => {
      const data = await apiFetch<{ coins: string }>('/api/wallet/balance');
      setCoins(data.coins);
      return data;
    },
  });

  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    enabled: Boolean(session?.user),
    refetchInterval: 60_000,
    queryFn: () => apiFetch<{ unread: number }>('/api/notifications'),
  });

  useSocketEvent<{ balance: string }>('balance', (payload) => setCoins(payload.balance));

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-[var(--bg-base)]/80 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        {/* Logo */}
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <div className="absolute inset-0 animate-glow rounded-lg bg-cyan-500/50" />
            <div className="relative flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-purple-600 font-black text-white">
              A
            </div>
          </div>
          <span className="neon-text hidden text-xl font-black sm:block">AIFIP</span>
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                pathname.startsWith(link.href)
                  ? 'bg-cyan-500/10 text-cyan-300'
                  : 'text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--text-primary)]',
              )}
            >
              <link.icon className="size-4" />
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex-1" />

        {/* Live online counter — sourced from real socket connections */}
        <div className="hidden items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 sm:flex">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          <span className="text-xs font-semibold text-emerald-300">
            <CountUp value={online} /> online
          </span>
        </div>

        {status === 'loading' ? (
          <div className="h-9 w-28 animate-pulse rounded-xl bg-white/5" />
        ) : session?.user ? (
          <div className="flex items-center gap-2">
            {/* Balance */}
            <Link
              href="/wallet"
              className="glass flex items-center gap-2 rounded-xl px-3 py-2 transition-colors hover:bg-white/10"
            >
              <Coins className="size-4 text-amber-400" />
              <CountUp value={Number(coins)} className="text-sm font-bold" />
            </Link>

            {/* Notifications */}
            <Link
              href="/dashboard/notifications"
              className="relative rounded-xl p-2 text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
            >
              <Bell className="size-5" />
              {(notifications?.unread ?? 0) > 0 && (
                <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                  {notifications!.unread > 9 ? '9+' : notifications!.unread}
                </span>
              )}
            </Link>

            {/* Avatar menu */}
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-cyan-500 text-sm font-bold text-white"
              >
                {session.user.username?.[0]?.toUpperCase() ?? 'U'}
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      className="glass-strong absolute right-0 z-20 mt-2 w-56 rounded-xl p-2 shadow-2xl"
                    >
                      <div className="border-b border-white/10 px-3 py-2">
                        <p className="truncate text-sm font-semibold">{session.user.username}</p>
                        <Badge color="purple" className="mt-1">
                          Level {session.user.level ?? 1}
                        </Badge>
                      </div>

                      {[
                        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
                        { href: `/profile/${session.user.username}`, label: 'Profile', icon: User },
                        { href: '/dashboard/settings', label: 'Settings', icon: Settings },
                        ...(session.user.role === 'ADMIN'
                          ? [{ href: '/admin', label: 'Admin Panel', icon: Shield }]
                          : []),
                      ].map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <item.icon className="size-4" />
                          {item.label}
                        </Link>
                      ))}

                      <div className="my-1 border-t border-white/10" />

                      <button
                        onClick={toggleSound}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
                      >
                        {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
                        Sound {soundEnabled ? 'on' : 'off'}
                      </button>
                      <button
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
                      >
                        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
                        {theme === 'dark' ? 'Light' : 'Dark'} mode
                      </button>
                      <button
                        onClick={() => signOut({ callbackUrl: '/' })}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-400 transition-colors hover:bg-rose-500/10"
                      >
                        <LogOut className="size-4" />
                        Sign out
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Log in
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Sign up</Button>
            </Link>
          </div>
        )}

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg p-2 text-[var(--text-muted)] md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </nav>

      {/* Mobile nav */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-white/5 md:hidden"
          >
            <div className="space-y-1 px-4 py-3">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-[var(--text-muted)] hover:bg-white/5"
                >
                  <link.icon className="size-4" />
                  {link.label}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
