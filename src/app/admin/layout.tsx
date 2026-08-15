'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useEffect } from 'react';
import { Shield, Users, Gamepad2, Ticket, Wallet, ScrollText, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Spinner, EmptyState } from '@/components/ui';

const LINKS = [
  { href: '/admin', label: 'Overview', icon: Shield },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/requests', label: 'Withdrawals', icon: Wallet },
  { href: '/admin/games', label: 'Games', icon: Gamepad2 },
  { href: '/admin/promos', label: 'Promo codes', icon: Ticket },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
  { href: '/admin/logs', label: 'Audit log', icon: ScrollText },
];

/** Admin shell — client-side gate; every API route re-checks the role server-side. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login?callbackUrl=/admin');
  }, [status, router]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  if (session?.user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <EmptyState
          icon={<Shield className="size-8" />}
          title="Admins only"
          description="Your account does not have access to this area."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-gradient-to-br from-rose-500 to-purple-600 p-2.5">
          <Shield className="size-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-black">Admin panel</h1>
          <p className="text-xs text-[var(--text-muted)]">Signed in as {session.user.username}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav className="glass flex gap-1 overflow-x-auto rounded-2xl p-2 lg:flex-col lg:overflow-visible">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                pathname === link.href
                  ? 'bg-rose-500/15 text-rose-300'
                  : 'text-[var(--text-muted)] hover:bg-white/5 hover:text-white',
              )}
            >
              <link.icon className="size-4" />
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
