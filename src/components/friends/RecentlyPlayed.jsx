const CARD = 'bcp-panel p-4 sm:p-5';

/** Opponents and teammates from the player's last matches, ready to add. */
export default function RecentlyPlayed({ players, adding, onAdd }) {
  if (!players.length) return null;

  return (
    <div className={CARD}>
      <p className="bcp-tag">Recently played with</p>
      <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
        Players from your last matches. Add them to your circuit to follow their record.
      </p>
      <ul className="mt-3 divide-y divide-border/60">
        {players.map((player) => (
          <li key={player.email} className="flex items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="truncate font-heading text-[13px] font-medium tracking-tight">
                {player.name || player.email.split('@')[0]}
              </p>
              <p className="truncate font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                {player.teammate ? 'Teammate' : 'Opponent'} &middot; {player.wins}W {player.losses}L
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAdd(player)}
              disabled={adding === player.email}
              className="bcp-chip shrink-0 disabled:opacity-40"
            >
              {adding === player.email ? 'Adding\u2026' : 'Add friend'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}