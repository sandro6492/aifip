'use client';

import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { Card, Spinner } from '@/components/ui';
import { apiFetch } from '@/lib/utils';

function VerifyInner() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('No verification token provided.');
      return;
    }
    apiFetch<{ message: string }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then((result) => {
        setState('ok');
        setMessage(result.message);
      })
      .catch((error: Error) => {
        setState('error');
        setMessage(error.message);
      });
  }, [token]);

  return (
    <Card className="w-full max-w-md p-8 text-center">
      <div className="mx-auto mb-4 inline-flex rounded-2xl bg-gradient-to-br from-cyan-500 to-purple-600 p-3">
        <MailCheck className="size-6 text-white" />
      </div>
      <h1 className="text-2xl font-black">Email verification</h1>

      <div className="mt-4">
        {state === 'loading' ? (
          <div className="flex justify-center">
            <Spinner />
          </div>
        ) : (
          <p
            className={
              state === 'ok'
                ? 'rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300'
                : 'rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300'
            }
          >
            {message}
          </p>
        )}
      </div>

      <Link href="/dashboard" className="mt-6 block font-semibold text-cyan-400 hover:underline">
        Go to dashboard
      </Link>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <Suspense fallback={null}>
        <VerifyInner />
      </Suspense>
    </div>
  );
}
