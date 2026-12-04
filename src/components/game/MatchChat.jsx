const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useRef, useState } from 'react';

import { displayNameFor } from '@/game/online';
import { cn } from '@/lib/utils';

export default function MatchChat({ matchId, user }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const scroller = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setMessages([]);

    db.entities.ChatMessage.filter({ match_id: matchId }, { sort: 'created_date', limit: 50 })
      .then((page) => {
        if (!cancelled) setMessages(page.items || []);
      })
      .catch(() => {});

    const unsubscribe = db.entities.ChatMessage.subscribe((event) => {
      if (event.type !== 'create' || event.data?.match_id !== matchId) return;
      setMessages((current) =>
        current.some((m) => m.id === event.data.id) ? current : [...current, event.data].slice(-60)
      );
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [matchId]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages]);

  function send(e) {
    e.preventDefault();
    const body = text.trim().slice(0, 240);
    if (!body) return;
    setText('');
    db.entities.ChatMessage.create({
      match_id: matchId,
      author_email: user?.email || 'guest',
      author_name: displayNameFor(user),
      body,
    }).catch(() => {});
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