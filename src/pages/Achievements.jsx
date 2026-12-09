import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import ProfileSectionLayout from '@/components/profile/ProfileSectionLayout';
import { CARDS } from '@/game/cards';
import { totalLocked } from '@/game/unlocks';
import { crateSetName, loadAchievementData, claimAchievement, openCrate } from '@/game/achievements';
import AchievementRow from '@/components/achievements/AchievementRow';
import PullToRefresh from '@/components/PullToRefresh';
import { useToast } from '@/components/ui/use-toast';

export default function Achievements() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [revealed, setRevealed] = useState(null);

  async function refresh() {
    const next = await loadAchievementData(user);
    setData(next);
    return next;
  }

  useEffect(() => {
    if (!isAuthenticated) {
      setData({ achievements: [], crates: [], unlocked: [], signedIn: false });
      return;
    }
    let cancelled = false;
    loadAchievementData(user).then((next) => {
      if (!cancelled) setData(next);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [isAuthenticated, user]);

  async function handleClaim(achievementId) {
    const previous = data;
    setBusy(true);
    setData((current) => current ? {
      ...current,
      achievements: current.achievements.map((entry) =>
        entry.id === achievementId ? { ...entry, claimed: true } : entry
      ),
    } : current);
    try {
      await claimAchievement(user, achievementId);
      await refresh();
    } catch (err) {
      setData(previous);
      toast({ variant: 'destructive', title: 'Claim failed', description: err.message || 'That crate was not claimed. Try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleOpen() {
    const claim = data?.crates?.[0];
    if (!claim) return;
    setBusy(true);
    try {
      const cardId = await openCrate(user, claim);
      setRevealed(cardId || 'empty');
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const crates = data?.crates?.length || 0;
  const unlocked = data?.unlocked?.length || 0;
  const claimed = data?.achievements?.filter((a) => a.claimed).length || 0;
  const revealedCard = revealed && revealed !== 'empty' ? CARDS[revealed] : null;

  return (
    <ProfileSectionLayout active="achievements">
      <div className="achievement-page">
        <div className="profile-page-heading achievement-page-heading">
          <div>
            <p className="profile-eyebrow">PILOT PROGRESSION / 04</p>
            <h1 className="profile-display-title">Achievements</h1>
            <p className="profile-page-description">Complete field objectives. Claim supply crates. Expand your collection.</p>
          </div>
          <div className="achievement-heading-links">
            <Link to="/friends">Friends</Link><Link to="/deck">Collection</Link><Link to="/play" className="is-primary">Enter match ↗</Link>
          </div>
        </div>

        <PullToRefresh onRefresh={refresh} className="achievement-content-stack">
          <section className="achievement-command-panel">
            <div className="achievement-command-copy">
              <p className="profile-eyebrow">SUPPLY OPERATIONS</p>
              <h2>Every mission moves you forward.</h2>
              <p>Complete an achievement to claim a Supply crate, then open it to unlock one of the {totalLocked()} collector cards for your deck.</p>
              {!isAuthenticated && <Link to="/login?returnTo=%2Fachievements" className="achievement-signin-link">Sign in to track achievements ↗</Link>}
            </div>
            {isAuthenticated && (
              <div className="achievement-supply-count">
                <span>AVAILABLE CRATES</span><strong>{crates}</strong>
                <button type="button" onClick={handleOpen} disabled={!crates || busy}>{crates ? `Open ${crateSetName(data?.crates?.[0])} crate` : 'No crates available'}</button>
              </div>
            )}
            {isAuthenticated && (
              <div className="achievement-metrics">
                <div><span>CARDS UNLOCKED</span><strong>{unlocked}<small>/{totalLocked()}</small></strong></div>
                <div><span>OBJECTIVES CLAIMED</span><strong>{claimed}</strong></div>
              </div>
            )}
          </section>

          {revealed === 'empty' && <p className="achievement-feedback">Every collector card in that crate is already in your collection.</p>}
          {revealedCard && (
            <section className="achievement-reveal-panel">
              <div><p className="profile-eyebrow">NEW ACQUISITION</p><h2>{revealedCard.name}</h2><p>{revealedCard.text}</p><span>{revealedCard.type} · {revealedCard.cost} VOLT</span></div>
              <Link to="/deck">View collection ↗</Link>
            </section>
          )}

          {isAuthenticated && (
            <section className="achievement-objectives-section">
              <div className="achievement-section-heading"><div><p className="profile-eyebrow">MISSION TRACKER</p><h2>Field objectives</h2></div><span>{claimed} CLAIMED</span></div>
              <div className="achievement-list">
                {(data?.achievements || []).map((achievement) => (
                  <AchievementRow key={achievement.id} achievement={achievement} busy={busy} onClaim={handleClaim} />
                ))}
              </div>
            </section>
          )}
        </PullToRefresh>
      </div>
    </ProfileSectionLayout>
  );
}
