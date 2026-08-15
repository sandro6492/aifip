'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, Badge, Button, EmptyState } from '@/components/ui';
import { apiFetch, timeAgo } from '@/lib/utils';

interface Log {
  id: string;
  action: string;
  targetId: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
  actor: { username: string };
}

/** Immutable audit trail of every admin action. */
export default function AdminLogsPage() {
  const [page, setPage] = useState(1);

  const { data } = useQuery({
    queryKey: ['admin-logs', page],
    queryFn: () => apiFetch<{ logs: Log[]; pages: number }>(`/api/admin/logs?page=${page}`),
  });

  return (
    <Card>
      <h2 className="mb-3 font-bold">Audit log</h2>
      {!data?.logs.length ? (
        <EmptyState title="No admin actions recorded" />
      ) : (
        <>
          <div className="divide-y divide-white/5">
            {data.logs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <Badge color="purple">{log.action}</Badge>
                <span className="font-medium">{log.actor.username}</span>
                <span className="flex-1 truncate text-xs text-[var(--text-muted)]">
                  {log.meta ? JSON.stringify(log.meta) : log.targetId ?? ''}
                </span>
                <span className="text-xs text-[var(--text-muted)]">{timeAgo(log.createdAt)}</span>
              </div>
            ))}
          </div>

          {data.pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-xs text-[var(--text-muted)]">
                Page {page} of {data.pages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= data.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
