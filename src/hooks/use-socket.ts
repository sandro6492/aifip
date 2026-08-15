'use client';

import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useBalanceStore, useOnlineStore } from '@/store';

/**
 * Shared Socket.io client.
 *
 * Connects to the same origin (the custom server hosts both Next and the websocket),
 * so it works behind any proxy without hardcoded hosts.
 */
let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: '/api/socket', transports: ['websocket', 'polling'] });
  }
  return socket;
}

/** Wire global events (balance, online count) exactly once per app mount. */
export function useGlobalSocket() {
  const setCoins = useBalanceStore((s) => s.setCoins);
  const setOnline = useOnlineStore((s) => s.setOnline);
  const bound = useRef(false);

  useEffect(() => {
    if (bound.current) return;
    bound.current = true;

    const s = getSocket();
    s.on('balance', (payload: { balance: string }) => setCoins(payload.balance));
    s.on('online', (payload: { users: number; total: number }) => setOnline(payload));

    return () => {
      s.off('balance');
      s.off('online');
    };
  }, [setCoins, setOnline]);
}

/** Subscribe to a single socket event for the lifetime of a component. */
export function useSocketEvent<T>(event: string, handler: (payload: T) => void) {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    const s = getSocket();
    const listener = (payload: T) => ref.current(payload);
    s.on(event, listener);
    return () => {
      s.off(event, listener);
    };
  }, [event]);
}
