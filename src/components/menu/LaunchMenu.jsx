import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import { loadPrefs, savePrefs } from '@/game/matchPrefs';
import { MODES, modeById, prefsForVariant } from '@/game/modes';
import MatchOptions from './MatchOptions';

/** The main menu: pick a mode, size and clock, then drop into the Grid. */
export default function LaunchMenu({ compact = false }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(() => loadPrefs());
  const active = modeById(prefs.variant);
  const offlineCopy = prefs.mode === 'online';
  const segments = MODES.filter((mode) => mode.id !== 'spectate');

  function launch() {
    savePrefs(prefs);
    navigate('/play?go=1');
  }

  const cta =
    prefs.variant === 'spectate'
      ? 'Enter a lobby code'
      : offlineCopy
        ? 'Open an online lobby'
        : prefs.mode === 'local'
          ? 'Start local match'
          : 'Start match';

  return (
    <div className={cn('bc-lt', compact && 'bc-lt-compact')}>
      <div className="bc-lthead">
        <div>
          <span className="bc-tag bc-tag-l">Main menu</span>
          <h2 className="bc-disp bc-h2">Choose your Grid</h2>
        </div>
        <div className="bc-links bc-mono">
          <Link to="/matches">Open games</Link>
          <Link to="/deck">Deck</Link>
          <Link to="/achievements">Achievements</Link>
          <Link to="/packs">Packs</Link>
        </div>
      </div>

      <div className="bc-segs">
        {segments.map((mode) => (
          <button
            key={mode.id}
            type="button"
            data-mode={mode.id}
            onClick={() => setPrefs((current) => ({ ...current, ...prefsForVariant(current, mode.id) }))}
            className={cn('bc-seg', prefs.variant === mode.id && 'bc-on')}
          >
            <span>{mode.name}</span>
          </button>
        ))}
      </div>

      <div className="mt-8">
        <MatchOptions
          compact={compact}
          prefs={prefs}
          onChange={(patch) => setPrefs((current) => ({ ...current, ...patch }))}
        />
      </div>

      <div className="bc-launch">
        {offlineCopy && !isAuthenticated ? (
          <Link to="/login" className="bc-btn bc-p bc-mono">
            Sign in to play online
          </Link>
        ) : (
          <button type="button" onClick={launch} data-mode={active.id} className="bc-btn bc-p bc-mono">
            {cta}
            <span aria-hidden>&rarr;</span>
          </button>
        )}
        <span className="bc-mono">
          {active.name} &middot; {prefs.variant === 'spectate' ? 'watch only' : `${prefs.size}\u00d7${prefs.size}`}
          {prefs.turnSeconds ? ` \u00b7 ${prefs.turnSeconds}s turns` : ''}
        </span>
      </div>
    </div>
  );
}