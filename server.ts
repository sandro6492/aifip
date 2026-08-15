/**
 * Custom Next.js server with Socket.io.
 *
 * Runs the Next request handler and the websocket layer in one process so API routes
 * can push live events through the in-process event bus (src/lib/events.ts).
 *
 * The online-player count is derived from actually connected sockets — never faked.
 */
import { createServer } from 'node:http';
import next from 'next';
import { Server as SocketServer } from 'socket.io';
import { getToken } from 'next-auth/jwt';
import { gameBus } from './src/lib/events';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = Number(process.env.PORT ?? 3000);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

async function main() {
  await app.prepare();

  const httpServer = createServer((req, res) => handle(req, res));

  const io = new SocketServer(httpServer, {
    path: '/api/socket',
    cors: { origin: true, credentials: true },
  });

  /** userId -> number of open sockets (a user may have several tabs). */
  const onlineUsers = new Map<string, number>();
  /** Anonymous visitors are tracked separately by socket id. */
  const guests = new Set<string>();

  function onlineCount() {
    return { users: onlineUsers.size, total: onlineUsers.size + guests.size };
  }

  function broadcastOnline() {
    io.emit('online', onlineCount());
  }

  io.use(async (socket, nextFn) => {
    try {
      // Reuse the NextAuth JWT from the handshake cookies — no separate auth scheme.
      const token = await getToken({
        req: { headers: { cookie: socket.handshake.headers.cookie ?? '' } } as never,
        secret: process.env.NEXTAUTH_SECRET,
      });
      socket.data.userId = token?.uid ?? null;
      socket.data.username = token?.username ?? null;
    } catch {
      socket.data.userId = null;
    }
    nextFn();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string | null;

    if (userId) {
      onlineUsers.set(userId, (onlineUsers.get(userId) ?? 0) + 1);
      socket.join(`user:${userId}`);
    } else {
      guests.add(socket.id);
    }
    broadcastOnline();
    socket.emit('online', onlineCount());

    socket.on('join', (room: string) => {
      if (typeof room === 'string' && /^[\w:-]{1,64}$/.test(room)) socket.join(room);
    });

    socket.on('leave', (room: string) => {
      if (typeof room === 'string') socket.leave(room);
    });

    socket.on('disconnect', () => {
      if (userId) {
        const count = (onlineUsers.get(userId) ?? 1) - 1;
        if (count <= 0) onlineUsers.delete(userId);
        else onlineUsers.set(userId, count);
      } else {
        guests.delete(socket.id);
      }
      broadcastOnline();
    });
  });

  // Bridge server-side events (bets settled, chat, notifications) to clients.
  gameBus.on('win', (payload) => io.emit('win', payload));
  gameBus.on('chat', (payload) => io.emit('chat', payload));
  gameBus.on('crash', (payload) => io.emit('crash', payload));
  gameBus.on('balance', (payload: { userId: string; balance: string }) => {
    io.to(`user:${payload.userId}`).emit('balance', payload);
  });
  gameBus.on('notification', (payload: { userId: string }) => {
    io.to(`user:${payload.userId}`).emit('notification', payload);
  });

  // Expose the live count to server components / REST callers.
  (globalThis as { __onlineCount?: () => { users: number; total: number } }).__onlineCount =
    onlineCount;

  httpServer.listen(port, hostname, () => {
    console.log(`> AIFIP ready on http://${hostname}:${port}`);
  });
}

main().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
