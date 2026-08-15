import { EventEmitter } from 'events';

/**
 * Process-local event bus bridging API route handlers to the Socket.io server.
 *
 * Next.js route handlers and the Socket.io server share one Node process (server.ts),
 * so an EventEmitter is enough. For multi-node deployments, replace this with a
 * Redis pub/sub adapter — the emit/subscribe surface stays identical.
 */

export type GameEventType = 'win' | 'balance' | 'chat' | 'online' | 'crash' | 'notification';

export interface WinEvent {
  id: string;
  username: string;
  image: string | null;
  game: string;
  wager: string;
  payout: string;
  profit: string;
  multiplier: number;
  createdAt: string;
}

class GameBus extends EventEmitter {}

const globalForBus = globalThis as unknown as { gameBus?: GameBus };
export const gameBus = globalForBus.gameBus ?? new GameBus();
gameBus.setMaxListeners(200);
globalForBus.gameBus = gameBus;

export function emitGameEvent(type: GameEventType, payload: unknown) {
  gameBus.emit(type, payload);
  gameBus.emit('*', { type, payload });
}
