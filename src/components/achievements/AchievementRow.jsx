import { cn } from '@/lib/utils';

export default function AchievementRow({ achievement, busy, onClaim }) {
  const { name, desc, goal, progress, done, claimed, set } = achievement;
  const pct = goal > 0 ? Math.min(100, Math.round((progress / goal) * 100)) : 0;
  const complete = done || claimed;

  return (
    <article
      className={cn(
        'bcp-panel bcp-panel-s achievement-card',
        complete ? 'is-complete' : 'is-in-progress',
        claimed && 'is-claimed'
      )}
    >
      <div className="achievement-card-marker" aria-hidden="true">
        {complete ? '✓' : '◇'}
      </div>
      <div className="achievement-card-content">
        <div className="achievement-card-topline">
          <div className="achievement-card-title-group">
            <h3>{name}</h3>
            {set === 'robots' && <span className="achievement-set-tag">ROBOTS</span>}
          </div>

          {claimed ? (
            <span className="achievement-status is-claimed">CLAIMED</span>
          ) : (
            <button
              type="button"
              onClick={() => onClaim(achievement.id)}
              disabled={!done || busy}
              className="achievement-claim-button"
            >
              {done ? 'Claim crate' : 'In progress'}
            </button>
          )}
        </div>

        <p className="achievement-card-description">{desc}</p>

        <div className="achievement-progress-row">
          <div
            className="achievement-progress-track"
            role="progressbar"
            aria-label={`${name} progress`}
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(progress, goal)}
          >
            <div className="achievement-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="achievement-progress-count">{Math.min(progress, goal)}/{goal}</span>
        </div>
      </div>
    </article>
  );
}
