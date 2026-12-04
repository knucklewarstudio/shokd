import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

const ROOT_PATHS = new Set([
  '/',
  '/play',
  '/tutorial',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/mfa',
]);

/**
 * Shared mobile header: a back chevron on child screens, the brand and the
 * screen title everywhere. Replaces the bare SHOKD link on inner pages.
 */
export default function MobileHeader({ title, className }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const showBack = !ROOT_PATHS.has(pathname);

  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      {showBack && (
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      <Link to="/" className="truncate font-display text-[13px] font-bold tracking-[0.22em] text-foreground">
        SHOKD
      </Link>
      {title && (
        <span className="truncate font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
          {title}
        </span>
      )}
    </div>
  );
}