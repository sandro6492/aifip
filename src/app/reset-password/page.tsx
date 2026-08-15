'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Button, Input, Card } from '@/components/ui';
import { apiFetch } from '@/lib/utils';

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
      setTimeout(() => router.push('/login'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md p-7">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 inline-flex rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 p-3">
          <ShieldCheck className="size-6 text-white" />
        </div>
        <h1 className="text-2xl font-black">Choose a new password</h1>
      </div>

      {done ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-center text-sm text-emerald-300">
          Password updated. Redirecting to login…
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="New password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
          />
          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              {error}
            </div>
          )}
          <Button type="submit" className="w-full" size="lg" loading={loading} disabled={!token}>
            Update password
          </Button>
          {!token && (
            <p className="text-center text-xs text-rose-400">
              This link is missing its token — request a new one.
            </p>
          )}
        </form>
      )}

      <p className="mt-5 text-center text-sm">
        <Link href="/login" className="font-semibold text-cyan-400 hover:underline">
          Back to login
        </Link>
      </p>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <Suspense fallback={null}>
        <ResetForm />
      </Suspense>
    </div>
  );
}
