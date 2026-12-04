import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

const TONE = {
  player: 'text-primary/90',
  bot: 'text-opponent/90',
  system: 'text-muted-foreground',
  alert: 'text-amber-400/90',
  result: 'text-foreground',
};

export default function LogPanel({ log }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [log]);

  return (
    <div className="flex h-full max-h-[220px] flex-col overflow-hidden rounded-xl border border-border/60 bg-card/30 lg:max-h-[600px]">
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">Grid log</span>
        <span className="font-mono text-[9px] text-muted-foreground/50">{log.length}</span>
      </div>
      <div ref={ref} className="scroll-contain scrollbar-thin flex-1 space-y-1.5 overflow-y-auto px-3 py-2.5">
        {log.map((entry) => (
          <p
            key={entry.id}
            className={cn('font-mono text-[10px] leading-relaxed', TONE[entry.tone] || 'text-muted-foreground')}
          >
            {entry.text}
          </p>
        ))}
      </div>
    </div>
  );
}