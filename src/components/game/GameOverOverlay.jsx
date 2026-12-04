import { Link } from 'react-router-dom';
import WinnerLineup from '@/components/game/WinnerLineup';
import { cn } from '@/lib/utils';

const TONE = { good: 'text-primary', bad: 'text-opponent' };

export default function GameOverOverlay({
  winner,
  mode,
  title,
  teams,
  assassins,
  ffa,
  won: wonProp,
  spectating,
  restartLabel,
  turnNumber,
  seats,
  summary,
  winnerName,
  lineup,
  onRestart,
}) {
  const local = mode === 'local';
  const won = typeof wonProp === 'boolean' ? wonProp : winner === 'player';
  const headline = title || (local ? (won ? 'Player 1 wins' : 'Player 2 wins') : won ? 'You win' : 'Bot wins');

  const eyebrow = spectating
    ? 'The match is over'
    : assassins
      ? won
        ? 'Contract closed'
        : 'Your Home Base fell'
      : ffa
        ? won
          ? 'Last Home Base standing'
          : 'Your Home Base fell'
        : teams
    ? won
      ? 'Both enemy Home Bases are dark'
      : 'Your team is out of Home Bases'
    : local
      ? `${won ? 'Player 2' : 'Player 1'}\u2019s Home Base shut down`
      : won
        ? 'Enemy Home Base shut down'
        : 'Your Home Base fell';

  const body = spectating
    ? 'The deciding Home Base is dark. Open another lobby or watch a different match.'
    : assassins
      ? won
        ? 'Your target\u2019s Home Base is dark. The contract is yours \u2014 and nobody ever saw it.'
        : 'Your Home Base is dark. Another hunter closed their contract first.'
      : ffa
        ? won
          ? 'Every rival Home Base is dark. The Grid is yours alone.'
          : 'Your Home Base is dark. Another seat holds the Grid now.'
        : teams
    ? won
      ? 'Your team holds the Grid \u2014 every enemy base is offline.'
      : 'The other team broke through. Both Home Bases on your side are dark.'
    : local
      ? `${won ? 'Player 2' : 'Player 1'}\u2019s Home Base is dark. The Grid belongs to the other side.`
      : won
        ? 'The bot\u2019s Home Base is dark. The Grid is yours.'
        : 'The Practice Bot broke through. Rebuild your line and take another run.';

  const turnsLabel = Math.ceil(turnNumber / (seats > 1 ? seats : teams ? 4 : 2));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 px-5 py-8 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border/70 bg-[#080A0D] px-6 py-8 text-center shadow-[0_40px_120px_-40px_rgba(0,0,0,1)]">
        <p className="font-mono text-[9px] uppercase tracking-[0.35em] text-muted-foreground">{eyebrow}</p>
        <h2
          className={`mt-3 font-display text-3xl font-semibold tracking-tight ${won ? 'text-primary' : 'text-opponent'}`}
        >
          {headline}
        </h2>
        {!won && !spectating && (
          <p className="mt-3 rounded-xl border border-opponent/40 bg-opponent/[0.08] px-3 py-2 font-heading text-[14px] font-medium tracking-tight text-opponent">
            You got Shokd!
          </p>
        )}

        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{body}</p>

        {!!winnerName && <WinnerLineup winnerName={winnerName} units={lineup || []} />}

        {!!summary?.length && (
          <div className="mt-6 grid grid-cols-2 gap-2 text-left">
            {summary.map((row) => (
              <div key={row.label} className="rounded-xl border border-border/60 bg-white/[0.02] px-3 py-2">
                <p className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground">{row.label}</p>
                <p className={cn('mt-0.5 font-heading text-[13px] tracking-tight text-foreground', TONE[row.tone])}>
                  {row.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
          Resolved on turn {turnsLabel}
        </p>

        <div className="mt-7 space-y-2">
          <button
            type="button"
            onClick={onRestart}
            className="w-full rounded-full bg-primary py-3 font-heading text-[13px] font-medium text-primary-foreground transition-all hover:brightness-110"
          >
            {restartLabel || 'Play again'}
          </button>
          <Link
            to="/"
            className="block w-full rounded-full border border-border py-3 font-heading text-[13px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}