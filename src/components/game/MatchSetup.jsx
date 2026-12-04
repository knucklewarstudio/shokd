import { useState } from 'react';
import { Link } from 'react-router-dom';
import MatchOptions from '@/components/menu/MatchOptions';

export default function MatchSetup({ prefs, deckSize, isAuthenticated, onStart, onOpenRules }) {
  const [local, setLocal] = useState(prefs);
  const needsSignIn = local.mode === 'online' && !isAuthenticated;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Match setup</p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">Choose your Grid</h1>
        </div>
        <Link
          to="/"
          className="rounded-full border border-border px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          Main menu
        </Link>
      </div>

      <div className="mt-7">
        <MatchOptions prefs={local} onChange={(patch) => setLocal((current) => ({ ...current, ...patch }))} />
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {needsSignIn ? (
          <Link
            to="/login"
            className="inline-flex items-center rounded-full bg-primary px-6 py-3 font-heading text-sm font-medium text-primary-foreground transition-all hover:brightness-110"
          >
            Sign in to play online
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onStart(local)}
            className="inline-flex items-center rounded-full bg-primary px-6 py-3 font-heading text-sm font-medium text-primary-foreground transition-all hover:brightness-110"
          >
            {local.mode === 'online' ? 'Open an online lobby' : 'Start match'}
          </button>
        )}
        <Link
          to="/tutorial"
          className="rounded-full border border-primary/35 px-5 py-3 font-heading text-sm text-primary transition-colors hover:border-primary/70"
        >
          New Player Tutorial
        </Link>
        <button
          type="button"
          onClick={onOpenRules}
          className="rounded-full border border-border px-5 py-3 font-heading text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          Rules
        </button>
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/60">
          {deckSize} cards in your deck
        </span>
      </div>

      <div className="mt-8 flex flex-wrap gap-4 border-t border-border/60 pt-5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
        <Link to="/matches" className="transition-colors hover:text-primary">
          Open games
        </Link>
        <Link to="/deck" className="transition-colors hover:text-primary">
          Deck builder
        </Link>
        <Link to="/achievements" className="transition-colors hover:text-primary">
          Achievements
        </Link>
        <Link to="/profile" className="transition-colors hover:text-primary">
          Profile
        </Link>
      </div>
    </div>
  );
}