'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { motion } from 'framer-motion';
import { LogIn, Mail, Lock } from 'lucide-react';
import { Button, Input, Card } from '@/components/ui';
import { ParticleBackground } from '@/components/ui/particles';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);

    const result = await signIn('credentials', { ...form, redirect: false });
    setLoading(false);

    if (result?.error) {
      setError(
        result.error === 'Account banned'
          ? 'This account has been banned.'
          : 'Incorrect email/username or password.',
      );
      return;
    }
    router.push(params.get('callbackUrl') ?? '/dashboard');
    router.refresh();
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
      <Card className="p-7">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 p-3">
            <LogIn className="size-6 text-white" />
          </div>
          <h1 className="text-2xl font-black">Welcome back</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Log in to keep playing</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Email or username"
            name="email"
            required
            autoComplete="username"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            suffix={<Mail className="size-4 text-slate-500" />}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            suffix={<Lock className="size-4 text-slate-500" />}
          />

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Log in
          </Button>
        </form>

        <div className="mt-5 space-y-2 text-center text-sm">
          <Link href="/forgot-password" className="block text-[var(--text-muted)] hover:text-cyan-400">
            Forgot your password?
          </Link>
          <p className="text-[var(--text-muted)]">
            New here?{' '}
            <Link href="/signup" className="font-semibold text-cyan-400 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </Card>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-[80vh] items-center justify-center px-4 py-12">
      <div className="gradient-mesh absolute inset-0" />
      <ParticleBackground density={40} />
      <div className="relative">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
