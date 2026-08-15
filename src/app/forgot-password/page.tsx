'use client';

import { useState } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { Button, Input, Card } from '@/components/ui';
import { apiFetch } from '@/lib/utils';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [devLink, setDevLink] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const result = await apiFetch<{ message: string; devResetLink?: string }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: JSON.stringify({ email }) },
      );
      setMessage(result.message);
      if (result.devResetLink) setDevLink(result.devResetLink);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md p-7">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 p-3">
            <KeyRound className="size-6 text-white" />
          </div>
          <h1 className="text-2xl font-black">Reset your password</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            We&apos;ll email you a secure reset link.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Button type="submit" className="w-full" size="lg" loading={loading}>
            Send reset link
          </Button>
        </form>

        {message && (
          <p className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-300">
            {message}
          </p>
        )}
        {devLink && (
          <a
            href={devLink}
            className="mt-2 block break-all rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300"
          >
            Dev link: {devLink}
          </a>
        )}

        <p className="mt-5 text-center text-sm text-[var(--text-muted)]">
          <Link href="/login" className="font-semibold text-cyan-400 hover:underline">
            Back to login
          </Link>
        </p>
      </Card>
    </div>
  );
}
