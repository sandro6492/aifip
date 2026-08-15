'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Global UI + session-adjacent state (Zustand). */

interface UIState {
  soundEnabled: boolean;
  theme: 'dark' | 'light';
  chatOpen: boolean;
  toggleSound: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleChat: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      soundEnabled: true,
      theme: 'dark',
      chatOpen: false,
      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
      setTheme: (theme) => set({ theme }),
      toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen })),
    }),
    { name: 'aifip-ui' },
  ),
);

interface BalanceState {
  coins: bigint;
  /** Set from the server; the socket pushes updates after every settled bet. */
  setCoins: (coins: bigint | string) => void;
}

export const useBalanceStore = create<BalanceState>((set) => ({
  coins: 0n,
  setCoins: (coins) => set({ coins: typeof coins === 'bigint' ? coins : BigInt(coins) }),
}));

interface OnlineState {
  users: number;
  total: number;
  setOnline: (payload: { users: number; total: number }) => void;
}

export const useOnlineStore = create<OnlineState>((set) => ({
  users: 0,
  total: 0,
  setOnline: (payload) => set(payload),
}));
