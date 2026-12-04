import { modeOf, parseSpectators, seatsOf, readyForSide } from '@/game/online';
import { TONE } from '@/game/colors';
import { cn } from '@/lib/utils';

/** Seat colours in the lobby: free-for-all colours, or blue allies against red foes. */
function toneFor(seat, { ffa, myTeam }) {
  if (ffa) return TONE[seat.color] || TONE.red;
  if (!seat.team) return null;
  if (!myTeam) return seat.team === 'lime' ? TONE.lime : TONE.red;
  return seat.team === myTeam ? TONE.blue : TONE.red;
}

export default function SeatList({ record, user, hosted = false, onRemoveBot }) {
  if (!record) return null;
  const seats = seatsOf(record);
  const spectators = parseSpectators(record);
  const ffa = modeOf(record) === 'ffa';
  const teams = modeOf(record) === 'teams';
  const myTeam = seats.find((seat) => seat.email && seat.email === user?.email)?.team || null;

  return (
    <div className="mt-5 space-y-1.5">
      {seats.map((seat) => {
        const mine = seat.email && seat.email === user?.email;
        const bot = !!seat.email && String(seat.email).startsWith('shokd-bot:');
        const tone = toneFor(seat, { ffa, myTeam });
        return (
          <div
            key={seat.side}
            className={cn(
              'flex items-center justify-between gap-3 rounded-lg border px-3 py-2',
              mine ? 'border-primary/40 bg-primary/[0.06]' : 'border-border/60 bg-card/30',
              !seat.email && 'border-dashed'
            )}
          >
            <div className="flex shrink-0 items-center gap-2">
              {tone ? (
                <>
                  <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                    {ffa
                      ? seat.color || seat.label
                      : teams
                        ? seat.team === myTeam
                          ? 'Ally'
                          : 'Foe'
                        : seat.team === 'lime'
                          ? 'Lime'
                          : 'Rose'}
                  </span>
                </>
              ) : (
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                  {seat.label}
                </span>
              )}
            </div>
            <span
              className={cn(
                'truncate text-right text-[12px]',
                seat.email ? 'text-foreground' : 'text-muted-foreground/60'
              )}
            >
              {seat.email ? (
                <span className="inline-flex items-center gap-2">
                  <span>{seat.name}{mine ? ' (you)' : ''}</span>
                  {bot && <span className="rounded-full bg-accent/10 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-accent">Bot</span>}
                  <span className={cn('rounded-full px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em]', readyForSide(record, seat.side) ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
                    {readyForSide(record, seat.side) ? 'Ready' : 'Not ready'}
                  </span>
                  {bot && hosted && record.status === 'waiting' && onRemoveBot && <button type="button" onClick={() => onRemoveBot(seat.side)} className="ml-1 font-mono text-[8px] uppercase text-destructive hover:underline">Remove</button>}
                </span>
              ) : 'Open seat'}
            </span>
          </div>
        );
      })}

      {spectators.length > 0 && (
        <p className="pt-1 font-mono text-[9px] leading-relaxed uppercase tracking-[0.16em] text-muted-foreground">
          {spectators.length} watching &middot; {spectators.map((entry) => entry.name).join(', ')}
        </p>
      )}
    </div>
  );
}