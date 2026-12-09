import { cn } from '@/lib/utils';

export default function AchievementRow({ achievement, busy, onClaim }) {
  const { name, desc, goal, progress, done, claimed, set } = achievement;
  const pct = Math.min(100, Math.round((progress / goal) * 100));

  return (
    <article className={cn('achievement-row', done || claimed ? 'is-complete' : 'is-in-progress')}>
      <div className="achievement-row-marker" aria-hidden="true">{claimed ? '✓' : done ? '★' : '＋'}</div>
      <div className="achievement-row-main">
        <div className="achievement-row-title-line">
          <h3>{name}</h3>
          {set === 'robots' && <span className="achievement-set-tag">ROBOTS</span>}
          {claimed && <span className="achievement-claimed-tag">CLAIMED</span>}
        </div>
        <p>{desc}</p>
        <div className="achievement-progress-line">
          <div className="achievement-progress-track" role="progressbar" aria-valuenow={Math.min(progress, goal)} aria-valuemin={0} aria-valuemax={goal} aria-label={`${name} progress`}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <span className="achievement-progress-count">{Math.min(progress, goal)}<i>/{goal}</i></span>
        </div>
      </div>
      {!claimed && (
        <button type="button" onClick={() => onClaim(achievement.id)} disabled={!done || busy} className="achievement-claim-button">
          {done ? 'Claim crate' : 'In progress'}
        </button>
      )}
    </article>
  );
}
