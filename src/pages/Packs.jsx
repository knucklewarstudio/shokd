import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { loadCredits, loadPacks, openPack } from '@/game/credits';
import { loadUnlocks } from '@/game/unlocks';
import { setLabel } from '@/game/cardSets';
import MobileHeader from '@/components/MobileHeader';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

export default function Packs() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [credits, setCredits] = useState(0);
  const [unlocked, setUnlocked] = useState([]);
  const [pulls, setPulls] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [packs, setPacks] = useState([]);

  useEffect(() => {
    let cancelled = false;
    loadPacks()
      .then((rows) => {
        if (!cancelled) setPacks(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    Promise.all([loadCredits(user), loadUnlocks(user)]).then(([wallet, owned]) => {
      if (cancelled) return;
      setCredits(wallet.credits);
      setUnlocked(owned);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  async function buy(pack) {
    setBusy(pack.id);
    setError('');
    // Spend the credits on screen at once; put them back if the pull fails.
    setCredits((value) => Math.max(0, value - pack.cost));
    try {
      const cards = await openPack(user, pack);
      const wallet = await loadCredits(user);
      setCredits(wallet.credits);
      setPulls(cards);
      setUnlocked((current) => [...current, ...cards.map((card) => card.id)]);
      toast({
        title: `${pack.name} opened`,
        description: `${cards.length} card${cards.length === 1 ? '' : 's'} added to your collection.`,
      });
    } catch (err) {
      setCredits((value) => value + pack.cost);
      setError(err.message || 'The pack would not open');
      toast({
        variant: 'destructive',
        title: 'Pack not opened',
        description: err.message || 'Your credits were returned.',
      });
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="bcp-page min-h-screen bg-background pt-safe pb-safe">
      <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <MobileHeader title="Supply" className="mb-6" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="bcp-tag">Card packs</p>
            <h1 className="bcp-title mt-3">Supply</h1>
          </div>
          <div className="text-right">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">Credits</p>
            <p className="mt-1 font-mono text-2xl tabular-nums text-primary">{credits}</p>
          </div>
        </div>

        <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
          Achievements pay credits. Spend them here to pull new cards out of the collector pool.
        </p>

        {!isAuthenticated ? (
          <Link
            to="/login"
            className="bcp-btn mt-7"
          >
            Sign in to open packs
          </Link>
        ) : (
          <>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {packs.map((pack) => {
                const affordable = credits >= pack.cost;
                return (
                  <div key={pack.id} className="bcp-panel bcp-panel-s p-4">
                    <p className="font-heading text-[14px] font-medium tracking-tight">{pack.name}</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{pack.blurb}</p>
                    <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                      {pack.cost} credits
                    </p>
                    <button
                      type="button"
                      onClick={() => buy(pack)}
                      disabled={!affordable || !!busy}
                      className={cn('bcp-btn mt-3 w-full py-2.5', busy === pack.id && 'opacity-60')}
                    >
                      {busy === pack.id ? 'Opening…' : affordable ? 'Open pack' : 'Need credits'}
                    </button>
                  </div>
                );
              })}
            </div>

            {error && <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-destructive">{error}</p>}

            {pulls.length > 0 && (
              <div className="bcp-panel mt-8 p-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-primary/80">Pulled</p>
                <ul className="mt-2 space-y-1.5">
                  {pulls.map((card) => (
                    <li key={card.id} className="flex items-baseline justify-between gap-3">
                      <span className="font-heading text-[13px] tracking-tight">{card.name}</span>
                      <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                        {card.set ? setLabel(card.set) : card.type}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/deck"
                  className="mt-3 inline-block font-mono text-[9px] uppercase tracking-[0.18em] text-primary"
                >
                  Add them to a deck &rarr;
                </Link>
              </div>
            )}

            <p className="mt-8 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/60">
              {unlocked.length} collector cards unlocked &middot;{' '}
              <Link to="/achievements" className="text-primary">
                earn more credits
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}