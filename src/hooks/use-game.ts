'use client';

import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/utils';
import { useBalanceStore } from '@/store';
import { useSound } from '@/hooks/use-sound';
import { confettiForMultiplier } from '@/lib/confetti';

/**
 * Shared game-call hook.
 *
 * Centralises POSTing to a game endpoint, syncing the balance from the server response,
 * error surfacing, and win feedback (sound + confetti).
 */
export function useGameAction<TResult extends { balance?: string; multiplier?: number }>() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setCoins = useBalanceStore((s) => s.setCoins);
  const playSound = useSound();
  const queryClient = useQueryClient();

  const call = useCallback(
    async (
      url: string,
      body?: unknown,
      options?: { celebrate?: boolean; silent?: boolean },
    ): Promise<TResult | null> => {
      setLoading(true);
      setError('');
      try {
        const result = await apiFetch<TResult>(url, {
          method: 'POST',
          body: JSON.stringify(body ?? {}),
        });

        // The server is the single source of truth for the balance.
        if (result.balance !== undefined) setCoins(result.balance);

        if (options?.celebrate && result.multiplier && result.multiplier > 1) {
          confettiForMultiplier(result.multiplier);
          playSound(result.multiplier >= 10 ? 'bigwin' : 'win');
        } else if (options?.celebrate && !options.silent) {
          playSound('lose');
        }

        queryClient.invalidateQueries({ queryKey: ['feed'] });
        return result;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [setCoins, playSound, queryClient],
  );

  return { call, loading, error, setError };
}
