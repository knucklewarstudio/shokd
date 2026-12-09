import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import ProfileSectionLayout from '@/components/profile/ProfileSectionLayout';
import { CARDS } from '@/game/cards';
import { totalLocked } from '@/game/unlocks';
import { crateSetName, loadAchievementData, claimAchievement, openCrate } from '@/game/achievements';
import AchievementRow from '@/components/achievements/AchievementRow';
import MobileHeader from '@/components/MobileHeader';
import PullToRefresh from '@/components/PullToRefresh';
import { useToast } from '@/components/ui/use-toast';

const CARD = 'bcp-panel p-4 sm:p-5';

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
    loadAchievementData(user)
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  async function handleClaim(achievementId) {
    const previous = data;
    setBusy(true);
    // Mark the crate claimed right away, then confirm with the server.
    setData((current) =>
      current
        ? {
            ...current,
            achievements: current.achievements.map((entry) =>
              entry.id === achievementId ? { ...entry, claimed: true } : entry
            ),
          }
        : current
    );
    try {
      await claimAchievement(user, achievementId);
      await refresh();
    } catch (err) {
      setData(previous);
      toast({
        variant: 'destructive',
        title: 'Claim failed',
        description: err.message || 'That crate was not claimed. Try again.',
      });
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
  const revealedCard = revealed && revealed !== 'empty' ? CARDS[revealed] : null;
  const claimedCount = data?.achievements?.filter((a) => a.claimed).length || 0;
  const completedCount = data?.achievements?.filter((a) => a.done).length || 0;

  return (
    <ProfileSectionLayout active="achievements">
      <div className="bcp-page profile-achievements-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
        <div className="mx-auto w-full max-w-3xl space-y-4">
          <div className="profile-achievements-topbar">
            <MobileHeader title="Achievements" />
            <nav className="profile-achievements-links" aria-label="Quick links">
              <Link to="/friends" className="bcp-chip">Friends</Link>
              <Link to="/deck" className="bcp-chip">Deck</Link>
              <Link to="/play" className="bcp-chip bcp-chip-on">Play</Link>
            </nav>
          </div>

          <PullToRefresh onRefresh={refresh} className="profile-achievements-stack">
            <section className={CARD + ' profile-achievements-hero'}>
              <div className="profile-achievements-hero-copy">
                <p className="bcp-tag">PROGRESSION SYSTEM <span>/ FIELD RECORD</span></p>
                <h1 className="bcp-title mt-3">Achievements</h1>
                <p className="profile-achievements-description">
                  Complete objectives to earn Supply crates. Open them to unlock collector cards for your deck.
                </p>
              </div>

              {!isAuthenticated ? (
                <Link to="/login?returnTo=%2Fachievements" className="bcp-btn mt-4">
                  Sign in to track achievements
                </Link>
              ) : (
                <>
                  <div className="profile-achievement-metrics">
                    <div className="bcp-tile">
                      <p className="profile-metric-value">{crates}</p>
                      <p className="profile-metric-label">Available crates</p>
                    </div>
                    <div className="bcp-tile">
                      <p className="profile-metric-value">{unlocked}<span>/{totalLocked()}</span></p>
                      <p className="profile-metric-label">Cards collected</p>
                    </div>
                    <div className="bcp-tile">
                      <p className="profile-metric-value">{claimedCount}<span>/{data?.achievements?.length || 0}</span></p>
                      <p className="profile-metric-label">Crates claimed</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpen}
                    disabled={!crates || busy}
                    className="bcp-btn bcp-btn-ghost profile-open-crate"
                  >
                    <span>{crates ? `Open a ${crateSetName(data?.crates?.[0])} crate` : 'No crates available'}</span>
                    <span className="profile-open-crate-count">{crates ? `× ${crates}` : 'SUPPLY BAY EMPTY'}</span>
                  </button>

                  {revealed === 'empty' && (
                    <p className="mt-2 text-[11.5px] text-muted-foreground">
                      Every collector card in that crate is already in your collection.
                    </p>
                  )}

                  {revealedCard && (
                    <div className="bcp-panel bcp-panel-s profile-unlocked-card">
                      <p className="profile-eyebrow">CARD ACQUIRED</p>
                      <p className="profile-unlocked-card-name">
                        {revealedCard.name}
                        <span>{revealedCard.type} · {revealedCard.cost} volt</span>
                      </p>
                      <p className="profile-unlocked-card-text">{revealedCard.text}</p>
                      <Link to="/deck" className="profile-unlocked-card-link">
                        Add it to a deck <span aria-hidden="true">↗</span>
                      </Link>
                    </div>
                  )}
                </>
              )}
            </section>

            {isAuthenticated && (
              <section className="profile-achievement-list-section">
                <div className="profile-achievement-list-heading">
                  <div>
                    <p className="profile-eyebrow">OBJECTIVE TRACKER</p>
                    <h2>Field achievements</h2>
                  </div>
                  <span>{completedCount} COMPLETE</span>
                </div>
                <div className="profile-achievement-list">
                  {(data?.achievements || []).map((achievement) => (
                    <AchievementRow
                      key={achievement.id}
                      achievement={achievement}
                      busy={busy}
                      onClaim={handleClaim}
                    />
                  ))}
                </div>
              </section>
            )}
          </PullToRefresh>
        </div>
      </div>
    </ProfileSectionLayout>
  );
}
