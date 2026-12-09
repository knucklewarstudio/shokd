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

  return (
    <ProfileSectionLayout active="achievements">
      <div className="bcp-page min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <MobileHeader title="Achievements" />
          <div className="flex items-center gap-2">
            <Link
              to="/friends"
              className="bcp-chip"
            >
              Friends
            </Link>
            <Link
              to="/deck"
              className="bcp-chip"
            >
              Deck
            </Link>
            <Link
              to="/play"
              className="bcp-chip bcp-chip-on"
            >
              Play
            </Link>
          </div>
        </div>

        <PullToRefresh onRefresh={refresh} className="space-y-4">
        <div className={CARD}>
          <p className="bcp-tag">Progression</p>
          <h1 className="bcp-title mt-3">Achievements</h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
            Complete an achievement to claim a Supply crate, then open it to unlock one of the{' '}
            {totalLocked()} collector cards for your deck.
          </p>

          {!isAuthenticated ? (
            <Link
              to="/login?returnTo=%2Fachievements"
              className="bcp-btn mt-4"
            >
              Sign in to track achievements
            </Link>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="bcp-tile px-2.5 py-2">
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-primary">{crates}</p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Crates</p>
                </div>
                <div className="bcp-tile px-2.5 py-2">
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-foreground">
                    {unlocked}/{totalLocked()}
                  </p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Cards</p>
                </div>
                <div className="bcp-tile px-2.5 py-2">
                  <p className="font-mono text-[15px] font-semibold tabular-nums text-foreground">
                    {data?.achievements?.filter((a) => a.claimed).length || 0}
                  </p>
                  <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted-foreground">Claimed</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpen}
                disabled={!crates || busy}
                className="bcp-btn bcp-btn-ghost mt-3 w-full py-2.5"
              >
                {crates ? `Open a ${crateSetName(data?.crates?.[0])} crate (${crates})` : 'No crates to open'}
              </button>

              {revealed === 'empty' && (
                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  Every collector card in that crate is already in your collection.
                </p>
              )}

              {revealedCard && (
                <div className="bcp-panel bcp-panel-s mt-3 px-3.5 py-3">
                  <p className="font-mono text-[8px] uppercase tracking-[0.2em] text-primary">Unlocked</p>
                  <p className="mt-1 font-heading text-[13px] font-medium tracking-tight">
                    {revealedCard.name}
                    <span className="ml-2 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted-foreground">
                      {revealedCard.type} &middot; {revealedCard.cost} volt
                    </span>
                  </p>
                  <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{revealedCard.text}</p>
                  <Link
                    to="/deck"
                    className="mt-2 inline-block font-mono text-[9px] uppercase tracking-[0.16em] text-primary underline-offset-4 hover:underline"
                  >
                    Add it to a deck &rarr;
                  </Link>
                </div>
              )}
            </>
          )}
        </div>

        {isAuthenticated && (
          <div className="space-y-2">
            {(data?.achievements || []).map((achievement) => (
              <AchievementRow
                key={achievement.id}
                achievement={achievement}
                busy={busy}
                onClaim={handleClaim}
              />
            ))}
          </div>
        )}
        </PullToRefresh>
      </div>
    </div>
    </ProfileSectionLayout>
  );
}