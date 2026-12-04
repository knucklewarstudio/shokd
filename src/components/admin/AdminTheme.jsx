import { useEffect, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { getSetting, loadSiteConfig, saveSetting } from '@/game/siteConfig';
import { HOLIDAY_CARDS, HOLIDAY_CRATE } from '@/game/holiday';

const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5';

export default function AdminTheme() {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadSiteConfig().then(() => {
      if (cancelled) return;
      setOn(getSetting('holiday_theme') === 'on');
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle(next) {
    setBusy(true);
    setNote('');
    try {
      await saveSetting('holiday_theme', next ? 'on' : 'off');
      setOn(next);
      setNote(next ? 'The holiday theme is live across the app.' : 'The holiday theme is off.');
    } catch (err) {
      setNote(err?.message || 'Could not save the theme. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className={CARD}>
        <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Events</p>
        <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight">Holiday theme</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
          Turns on the site-wide holiday look for every visitor: festive accent colours, falling snow, and the Holiday
          crate in the supply shop.
        </p>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2.5">
          <div>
            <p className="font-heading text-[13px] tracking-tight">Holiday theme &amp; crate</p>
            <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground">
              {on ? 'Live' : 'Off'}
            </p>
          </div>
          <Switch checked={on} disabled={!ready || busy} onCheckedChange={toggle} aria-label="Holiday theme" />
        </div>

        {note && <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.16em] text-primary">{note}</p>}
      </div>

      <div className={CARD}>
        <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">Holiday crate</p>
        <h3 className="mt-1.5 font-heading text-[15px] font-medium tracking-tight">{HOLIDAY_CRATE.name}</h3>
        <p className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{HOLIDAY_CRATE.blurb}</p>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.18em] text-primary">
          {HOLIDAY_CRATE.cost} credits &middot; {HOLIDAY_CRATE.pulls} cards
        </p>
        <ul className="mt-3 space-y-1.5">
          {HOLIDAY_CARDS.map((card) => (
            <li key={card.id} className="flex items-baseline justify-between gap-3">
              <span className="font-heading text-[12.5px] tracking-tight">{card.name}</span>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground">
                {card.type} &middot; {card.cost}V
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}