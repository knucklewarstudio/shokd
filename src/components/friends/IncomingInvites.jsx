import { Link } from 'react-router-dom';

/** Pending lobby invites a friend sent, with a one-tap way into their lobby. */
export default function IncomingInvites({ invites, onAccept, onDismiss }) {
  if (!invites.length) return null;

  return (
    <div className="bcp-panel p-4 sm:p-5">
      <p className="bcp-tag">Lobby invites</p>
      <ul className="mt-3 space-y-2">
        {invites.map((invite) => (
          <li
            key={invite.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/[0.05] px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate font-heading text-[12.5px] font-medium tracking-tight">
                {invite.from_name || invite.from_email}
              </p>
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                Lobby {invite.match_code}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Link
                to={`/play?lobby=${invite.match_code}`}
                onClick={() => onAccept(invite)}
                className="bcp-chip bcp-chip-on"
              >
                Join lobby
              </Link>
              <button type="button" onClick={() => onDismiss(invite)} className="bcp-chip">
                Dismiss
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}