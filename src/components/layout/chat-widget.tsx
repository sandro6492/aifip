'use client';

import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, Send } from 'lucide-react';
import { apiFetch, timeAgo, cn } from '@/lib/utils';
import { useSocketEvent } from '@/hooks/use-socket';
import { Button } from '@/components/ui';

interface ChatMessage {
  id: string;
  message: string;
  username: string;
  level: number;
  role: string;
  createdAt: string;
}

/** Global chat, live over Socket.io. Messages render as plain text (no HTML injection). */
export function ChatWidget() {
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data } = useQuery({
    queryKey: ['chat'],
    enabled: open,
    queryFn: () => apiFetch<ChatMessage[]>('/api/chat'),
  });

  useEffect(() => {
    if (data) setMessages(data);
  }, [data]);

  useSocketEvent<ChatMessage>('chat', (payload) => {
    setMessages((prev) => [...prev.slice(-99), payload]);
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, open]);

  async function send() {
    const message = input.trim();
    if (!message || sending) return;
    setSending(true);
    try {
      await apiFetch('/api/chat', { method: 'POST', body: JSON.stringify({ message }) });
      setInput('');
    } catch (error) {
      console.error(error);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-40 flex size-13 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-purple-600 p-3.5 text-white shadow-lg shadow-cyan-500/30 transition-transform hover:scale-110"
        aria-label="Toggle chat"
      >
        {open ? <X className="size-5" /> : <MessageCircle className="size-5" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="glass-strong fixed bottom-22 right-5 z-40 flex h-[28rem] w-[min(22rem,calc(100vw-2.5rem))] flex-col rounded-2xl shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h3 className="text-sm font-bold">Live chat</h3>
              <span className="text-xs text-[var(--text-muted)]">{messages.length} messages</span>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <p className="pt-10 text-center text-sm text-[var(--text-muted)]">
                  No messages yet. Say hello!
                </p>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className="text-sm">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          'font-semibold',
                          msg.role === 'ADMIN' ? 'text-rose-400' : 'text-cyan-300',
                        )}
                      >
                        {msg.username}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)]">Lv{msg.level}</span>
                      <span className="ml-auto text-[10px] text-[var(--text-muted)]">
                        {timeAgo(msg.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-[var(--text-muted)]">{msg.message}</p>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-white/10 p-3">
              {session?.user ? (
                <div className="flex gap-2">
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && send()}
                    maxLength={240}
                    placeholder="Type a message…"
                    className="flex-1 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm focus:border-cyan-400/60 focus:outline-none"
                  />
                  <Button size="sm" onClick={send} loading={sending} icon={<Send className="size-4" />} />
                </div>
              ) : (
                <p className="text-center text-xs text-[var(--text-muted)]">
                  Sign in to join the conversation
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
