import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import BrandLogo from '@/components/BrandLogo';

const PRIMARY =
  'inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 font-heading text-sm font-medium text-primary-foreground transition-all hover:brightness-110';
const SECONDARY =
  'inline-flex items-center justify-center rounded-full border border-border px-7 py-3.5 font-heading text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground';

export default function Start() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background pt-safe text-foreground">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,hsl(var(--primary)/0.14),transparent_60%)]" />

      <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-16">
        <BrandLogo className="w-full max-w-[26rem] sm:max-w-[34rem]" />

        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.4em] text-primary/80">
          Card game of current &amp; control
        </p>
        <p className="mt-5 max-w-md text-center text-[14px] leading-relaxed text-muted-foreground">
          Ninety-nine Nodes. Two Home Bases. Deploy Units, wire up Generators, supercharge them, and shut the enemy
          Home Base down before they do it to you.
        </p>

        <div className="mt-10 flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          {isAuthenticated ? (
            <Link to="/play" className={PRIMARY}>
              Enter the Grid &rarr;
            </Link>
          ) : (
            <>
              <Link to="/login" className={PRIMARY}>
                Sign in
              </Link>
              <Link to="/register" className={SECONDARY}>
                Create account
              </Link>
            </>
          )}
        </div>

        <div className="mt-9 flex items-center gap-6 font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground/70">
          <Link to="/tutorial" className="transition-colors hover:text-foreground">
            Tutorial
          </Link>
          <Link to="/leaderboard" className="transition-colors hover:text-foreground">
            Leaderboard
          </Link>
          <Link to="/matches" className="transition-colors hover:text-foreground">
            Open games
          </Link>
        </div>
      </div>

      <footer className="relative px-5 pb-8 text-center font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground/40">
        <p>Classic &middot; Control &middot; 2v2 &middot; Assassins &middot; Free-for-all</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link to="/legal/terms" className="transition-colors hover:text-foreground">
            Terms
          </Link>
          <Link to="/legal/privacy" className="transition-colors hover:text-foreground">
            Privacy
          </Link>
          <Link to="/legal/community-guidelines" className="transition-colors hover:text-foreground">
            Community
          </Link>
          <Link to="/legal/tournament-rules" className="transition-colors hover:text-foreground">
            Tournament Rules
          </Link>
        </div>
      </footer>
    </div>
  );
}