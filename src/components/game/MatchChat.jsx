import { useEffect, useRef, useState } from 'react';

import { supabase } from '@/api/supabaseClient';
import { displayNameFor } from '@/game/online';
import { cn } from '@/lib/utils';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function MatchChat({ matchId, user }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const scroller = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setMessages([]);
    if (!UUID_PATTERN.test(String(matchId || ''))) return undefined;

    supabase.from('chat_messages').select('id,match_id,author_email,author_name,body,created_at')
      .eq('match_id', matchId).order('created_at', { ascending: true }).limit(50)
      .then(({ data, error }) => {
        if (error) throw error;
        if (!cancelled) setMessages(data || []);
      })
      .catch((error) => console.error('Could not load match chat:', error));

    const channel = supabase.channel(`match-chat-${matchId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `match_id=eq.${matchId}`,
      }, (payload) => {
        const message = payload.new;
        setMessages((current) =>
          current.some((item) => item.id === message.id) ? current : [...current, message].slice(-60)
        );
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [matchId]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages]);

  async function send(e) {
    e.preventDefault();
    const body = text.trim().slice(0, 240);
    if (!body || !user?.email || !UUID_PATTERN.test(String(matchId || ''))) return;
    setText('');
    const { error } = await supabase.from('chat_messages').insert({
      match_id: matchId,
      author_email: user.email.toLowerCase(),
      author_name: displayNameFor(user),
      body,
    });
    if (error) {
      console.error('Could not send match chat message:', error);
      setText(body);
    }
  }

  return (
    <div className="flex h-[214px] flex-col overflow-hidden rounded-xl border border-border/60 bg-card/30">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">Match chat</span>
        <span className="font-mono text-[9px] text-muted-foreground/50">{messages.length}</span>
      </div>

      <div ref={scroller} className="scroll-contain scrollbar-thin flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
        {messages.length === 0 && (
          <p className="font-mono text-[10px] text-muted-foreground/70">Say hello before the first strike.</p>
        )}
        {messages.map((message) => {
          const mine = message.author_email === user?.email;
          return (
            <p
              key={message.id}
              className={cn(
                'selectable font-mono text-[10px] leading-relaxed break-words',
                mine ? 'text-primary/90' : 'text-foreground/80'
              )}
            >
              <span className="text-muted-foreground">{message.author_name || (mine ? 'You' : 'Them')}: </span>
              {message.body}
            </p>
          );
        })}
      </div>

      <form onSubmit={send} className="flex gap-1.5 border-t border-border/60 p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message"
          maxLength={240}
          className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1.5 font-mono text-[10px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
        />
        <button
          type="submit"
          className="rounded-md border border-primary/40 px-2.5 font-mono text-[9px] uppercase tracking-[0.15em] text-primary transition-colors hover:bg-primary/10"
        >
          Send
        </button>
      </form>
    </div>
  );
}
