'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { motion } from 'framer-motion';
import { UserPlus, Mail, Lock, User, Gift } from 'lucide-react';
import { Button, Input, Card } from '@/components/ui';
import { ParticleBackground } from '@/components/ui/particles';
import { apiFetch } from '@/lib/utils';

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({
    email: '',
    username: '',
    password: '',
    referralCode: params.get('ref') ?? '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await apiFetch<{ devVerificationLink?: string }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(form),
      });

      // Sign the user straight in after a successful registration.
      const signInResult = await signIn('credentials', {
        email: form.email,
        password: form.password,
        redirect: false,
      });

      if (result.devVerificationLink) {
        setNotice(`Verification link (dev): ${result.devVerificationLink}`);
      }

      if (signInResult?.ok) router.push('/dashboard');
      else setError('Account created — please log in.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
      <Card className="p-7">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 p-3">
            <UserPlus className="size-6 text-white" />
          </div>
          <h1 className="text-2xl font-black">Create your account</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Free to join. Claim daily coins right away.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            suffix={<Mail className="size-4 text-slate-500" />}
          />
          <Input
            label="Username"
            name="username"
            required
            minLength={3}
            maxLength={20}
            placeholder="neonplayer"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            suffix={<User className="size-4 text-slate-500" />}
          />
          <Input
            label="Password"
            name="password"
            type="password"
            required
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            suffix={<Lock className="size-4 text-slate-500" />}
          />
          <Input
            label="Referral code (optional)"
            name="referralCode"
            placeholder="Friend's code"
            value={form.referralCode}
            onChange={(e) => setForm({ ...form, referralCode: e.target.value })}
            suffix={<Gift className="size-4 text-slate-500" />}
          />

          <p className="text-xs text-[var(--text-muted)]">
            Passwords need an uppercase letter, a lowercase letter and a number.
          </p>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="break-all rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-300">
              {notice}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Create account
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-[var(--text-muted)]">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-cyan-400 hover:underline">
            Log in
          </Link>
        </p>
      </Card>
    </motion.div>
  );
}

export default function SignupPage() {
  return (
    <div className="relative flex min-h-[80vh] items-center justify-center px-4 py-12">
      <div className="gradient-mesh absolute inset-0" />
      <ParticleBackground density={40} />
      <div className="relative">
        <Suspense fallback={null}>
          <SignupForm />
        </Suspense>
      </div>
    </div>
  );
}
