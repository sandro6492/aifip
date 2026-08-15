'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { Card, Button, EmptyState, Badge } from '@/components/ui';
import { apiFetch, timeAgo, cn } from '@/lib/utils';

interface Notification {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<{ items: Notification[]; unread: number }>('/api/notifications'),
  });

  const markRead = useMutation({
    mutationFn: (id?: string) =>
      apiFetch('/api/notifications', { method: 'PATCH', body: JSON.stringify({ id }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Notifications</h1>
        {(data?.unread ?? 0) > 0 && (
          <Button
            size="sm"
            variant="secondary"
            icon={<CheckCheck className="size-4" />}
            loading={markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            Mark all read
          </Button>
        )}
      </div>

      {!data?.items.length ? (
        <EmptyState
          icon={<Bell className="size-8" />}
          title="Nothing here yet"
          description="Wins, withdrawals and achievements will show up here."
        />
      ) : (
        <div className="space-y-2">
          {data.items.map((notification) => (
            <Card
              key={notification.id}
              className={cn(
                'flex items-start gap-3 transition-colors',
                !notification.read && 'border-cyan-500/30 bg-cyan-500/[0.04]',
              )}
              onClick={() => !notification.read && markRead.mutate(notification.id)}
            >
              <div
                className={cn(
                  'mt-1 size-2 shrink-0 rounded-full',
                  notification.type === 'success'
                    ? 'bg-emerald-400'
                    : notification.type === 'warning'
                      ? 'bg-amber-400'
                      : 'bg-cyan-400',
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{notification.title}</p>
                  {!notification.read && <Badge color="cyan">New</Badge>}
                </div>
                <p className="text-sm text-[var(--text-muted)]">{notification.body}</p>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  {timeAgo(notification.createdAt)}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
