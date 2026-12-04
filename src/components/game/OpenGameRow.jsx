import { Link } from 'react-router-dom';
import { LOBBY_FORMATS, modeOf, seatsFilled, sidesOfMatch } from '@/game/online';
import { mapById } from '@/game/mapStore';
import { SCENARIO_LABELS } from '@/game/scenarios';

/** One waiting lobby in the open-games list. */
export default function OpenGameRow({ game, user, isAuthenticated, onJoin }) {
  const format = LOBBY_FORMATS[modeOf(game)] || 'Duel 1v1';
  const total = sidesOfMatch(game).length;
  const filled = seatsFilled(game);
  const mine = !!game.host_email && game.host_email === user?.email;
  const map = mapById(game.map || 'open');
  const scenario = game.scenario && game.scenario !== 'standard' ? SCENARIO_LABELS[game.scenario] : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 py-3 first:border-t-0">
      <div className="min-w-0">
        <p className="flex items-center gap-2 truncate font-heading text-[13.5px] font-medium tracking-tight">
          {game.host_name || 'Player'}
          {mine && (
            <span className="rounded-full border border-primary/40 bg-primary/[0.08] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.16em] text-primary">
              Yours
            </span>
          )}
        </p>
        <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
          {format} &middot; {filled}/{total} seated
          {map.id !== 'open' ? ` \u00b7 ${map.name}` : ''}
          {scenario ? ` \u00b7 ${scenario}` : ''}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded-lg border border-border/70 bg-background/60 px-2.5 py-1.5 font-mono text-[11px] tracking-[0.28em] text-muted-foreground">
          {game.code}
        </span>
        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => onJoin(game)}
            className="rounded-full bg-primary px-4 py-2 font-heading text-[12px] font-medium text-primary-foreground transition-all hover:brightness-110"
          >
            {mine ? 'Rejoin' : 'Join'}
          </button>
        ) : (
          <Link
            to="/login?returnTo=%2Fmatches"
            className="rounded-full border border-primary/40 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );
}