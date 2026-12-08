import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

const MODE_LABEL = { solo: 'Bot', local: 'Local', online: 'Online' };
const VARIANT_LABEL = { classic: 'Classic', control: 'Control', teams: '2v2', assassins: 'Assassins', ffa: 'FFA' };

/** One finished match on the history list. */
export default function MatchHistoryRow({ record }) {
  const createdAt = record.created_at || record.created_date;
  const when = createdAt
    ? formatDistanceToNow(new Date(createdAt), { addSuffix: true })
    : '';

  return (
    <li className="flex items-center gap-3 border-b border-border/50 py-2.5 last:border-b-0">
      <span
        className={cn(
          'w-4 shrink-0 font-mono text-[10px] font-semibold',
          record.won ? 'text-primary' : 'text-opponent'
        )}
      >
        {record.won ? 'W' : 'L'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-heading text-[13px] tracking-tight">
          {record.opponent_name || record.opponent_email || 'Practice Bot'}
        </p>
        <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
          {MODE_LABEL[record.mode] || 'Match'} &middot; {VARIANT_LABEL[record.variant] || 'Classic'} &middot;{' '}
          {record.turns || 0} turns &middot; {record.units_destroyed || 0} destroyed
        </p>
      </div>
      <span className="shrink-0 font-mono text-[9px] text-muted-foreground/70">{when}</span>
    </li>
  );
}