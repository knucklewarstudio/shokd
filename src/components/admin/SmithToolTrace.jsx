import { cn } from '@/lib/utils';

const LABELS = {
  pending: 'queued',
  running: 'running',
  in_progress: 'running',
  completed: 'done',
  success: 'done',
  failed: 'failed',
  error: 'failed',
};

/** The Property Smith's tool steps (translating, saving) shown under its reply. */
export default function SmithToolTrace({ toolCalls = [] }) {
  if (!toolCalls.length) return null;

  return (
    <ul className="mt-2 space-y-1">
      {toolCalls.map((call, index) => {
        const failed = ['failed', 'error'].includes(call.status);
        return (
          <li
            key={`${call.name}-${index}`}
            className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground"
          >
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', failed ? 'bg-destructive' : 'bg-primary/70')} />
            <span>{String(call.name || '').replace(/_/g, ' ')}</span>
            <span className="text-muted-foreground/60">{LABELS[call.status] || call.status}</span>
          </li>
        );
      })}
    </ul>
  );
}