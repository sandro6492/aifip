'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Check, X } from 'lucide-react';
import { Card, Button, Input, EmptyState, Badge } from '@/components/ui';
import { apiFetch, timeAgo } from '@/lib/utils';

interface FriendUser {
  id: string;
  username: string;
  level: number;
  lastSeenAt?: string;
}

export default function FriendsPage() {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState('');
  const [message, setMessage] = useState('');

  const { data } = useQuery({
    queryKey: ['friends'],
    queryFn: () =>
      apiFetch<{
        friends: FriendUser[];
        incoming: { id: string; user: FriendUser }[];
        outgoing: { id: string; user: FriendUser }[];
      }>('/api/friends'),
  });

  const add = useMutation({
    mutationFn: () =>
      apiFetch('/api/friends', { method: 'POST', body: JSON.stringify({ username }) }),
    onSuccess: () => {
      setMessage('Request sent!');
      setUsername('');
      queryClient.invalidateQueries({ queryKey: ['friends'] });
    },
    onError: (error: Error) => setMessage(error.message),
  });

  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      apiFetch('/api/friends', { method: 'PATCH', body: JSON.stringify({ id, accept }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['friends'] }),
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black">Friends</h1>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Add a friend</h2>
        <div className="flex gap-2">
          <Input
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <Button
            loading={add.isPending}
            disabled={username.length < 3}
            onClick={() => add.mutate()}
            icon={<UserPlus className="size-4" />}
          >
            Add
          </Button>
        </div>
        {message && <p className="text-xs text-cyan-300">{message}</p>}
      </Card>

      {(data?.incoming.length ?? 0) > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-bold">Incoming requests</h2>
          <div className="space-y-2">
            {data!.incoming.map((request) => (
              <div key={request.id} className="flex items-center gap-3">
                <span className="flex-1 font-medium">{request.user.username}</span>
                <Button
                  size="sm"
                  variant="success"
                  icon={<Check className="size-3.5" />}
                  onClick={() => respond.mutate({ id: request.id, accept: true })}
                />
                <Button
                  size="sm"
                  variant="danger"
                  icon={<X className="size-3.5" />}
                  onClick={() => respond.mutate({ id: request.id, accept: false })}
                />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-sm font-bold">Your friends ({data?.friends.length ?? 0})</h2>
        {!data?.friends.length ? (
          <EmptyState title="No friends yet" description="Add players by their username." />
        ) : (
          <div className="space-y-2">
            {data.friends.map((friend) => {
              const online =
                friend.lastSeenAt && Date.now() - new Date(friend.lastSeenAt).getTime() < 300_000;
              return (
                <Link
                  key={friend.id}
                  href={`/profile/${friend.username}`}
                  className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/5"
                >
                  <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-cyan-500 text-sm font-bold text-white">
                    {friend.username[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{friend.username}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Level {friend.level}
                      {friend.lastSeenAt && ` · ${timeAgo(friend.lastSeenAt)}`}
                    </p>
                  </div>
                  <Badge color={online ? 'green' : 'slate'}>{online ? 'Online' : 'Offline'}</Badge>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {(data?.outgoing.length ?? 0) > 0 && (
        <Card>
          <h2 className="mb-2 text-sm font-bold">Pending sent requests</h2>
          <div className="flex flex-wrap gap-2">
            {data!.outgoing.map((request) => (
              <Badge key={request.id} color="slate">
                {request.user.username}
              </Badge>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
