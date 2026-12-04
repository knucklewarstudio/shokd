const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';

import SmithToolTrace from '@/components/admin/SmithToolTrace';
import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40 p-4';
const PENDING = ['pending', 'running', 'in_progress'];

export default function PropertySmith({ onCreated }) {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const conversation = useRef(null);
  const unsubscribe = useRef(null);
  const settled = useRef(true);

  useEffect(() => () => unsubscribe.current?.(), []);

  // The agent writes the property and wires it onto a card; the panel picks the changes up as soon as it settles.
  function watch(id) {
    unsubscribe.current?.();
    unsubscribe.current = db.agents.subscribeToConversation(id, (data) => {
      const list = data.messages || [];
      setMessages(list);
      const last = list[list.length - 1];
      const working = last?.tool_calls?.some((call) => PENDING.includes(call.status));
      if (settled.current || last?.role !== 'assistant' || !last.content || working) return;
      settled.current = true;
      setBusy(false);
      onCreated?.();
    });
  }

  async function send() {
    const text = prompt.trim();
    if (!text || busy) return;
    setBusy(true);
    setError('');
    settled.current = false;
    try {
      if (!conversation.current) {
        conversation.current = await db.agents.createConversation({
          agent_name: 'property_smith',
          metadata: { name: 'Property Smith', description: 'Admin property workshop' },
        });
        setStarted(true);
        watch(conversation.current.id);
      }
      const thread = await db.agents.getConversation(conversation.current.id);
      setPrompt('');
      await db.agents.addMessage(thread, { role: 'user', content: text });
    } catch (err) {
      setError(err?.message || 'The Property Smith could not run.');
      settled.current = true;
      setBusy(false);
    }
  }

  function reset() {
    unsubscribe.current?.();
    conversation.current = null;
    settled.current = true;
    setMessages([]);
    setStarted(false);
    setBusy(false);
    setError('');
  }

  return (
    <div className={cn(PANEL, 'mt-3')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-primary/80">Property Smith &middot; agent</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Tell the Smith a property&rsquo;s rules text and the card it belongs on. It interprets the rule, adds the
            property to the library, and puts it on that card so it works on the Grid right away. Keep talking to refine
            the wording or move it to another card.
          </p>
        </div>
        {started && (
          <button
            type="button"
            onClick={reset}
            className="shrink-0 rounded-full border border-border px-2.5 py-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            New chat
          </button>
        )}
      </div>

      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
        }}
        rows={2}
        disabled={busy}
        placeholder="Whenever this Unit attacks, its owner gains 1 Voltage. Put it on Livewire."
        className="mt-3 w-full resize-y rounded-lg border border-input bg-background px-2.5 py-2 font-body text-[12.5px] leading-relaxed outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
      />

      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={send}
          disabled={busy || !prompt.trim()}
          className="rounded-full bg-primary px-4 py-1.5 font-heading text-[11px] font-medium text-primary-foreground hover:brightness-110 disabled:opacity-50"
        >
          {busy ? 'Working\u2026' : 'Send to Smith'}
        </button>
        {error && <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-destructive">{error}</span>}
      </div>

      {!!messages.length && (
        <div className="mt-3 max-h-72 space-y-2 overflow-y-auto scrollbar-thin">
          {messages.map((message, index) => (
            <div
              key={index}
              className={cn(
                'rounded-xl px-3 py-2 text-[11.5px] leading-relaxed',
                message.role === 'user'
                  ? 'ml-6 border border-border/60 bg-white/[0.03] text-foreground'
                  : 'mr-2 border border-primary/25 bg-primary/[0.05] text-muted-foreground'
              )}
            >
              {message.role === 'user' ? (
                message.content
              ) : (
                <>
                  <ReactMarkdown className="prose prose-invert max-w-none text-[11.5px] leading-relaxed">
                    {message.content || ''}
                  </ReactMarkdown>
                  <SmithToolTrace toolCalls={message.tool_calls} />
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}