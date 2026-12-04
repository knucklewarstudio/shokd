import { Link, useLocation } from 'react-router-dom';
import { Layers, Package, Settings, Swords, Trophy, User } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { cn } from '@/lib/utils';

const TABS = [
  { to: '/play', label: 'Play', Icon: Swords },
  { to: '/deck', label: 'Deck', Icon: Layers },
  { to: '/packs', label: 'Packs', Icon: Package },
  { to: '/leaderboard', label: 'Ranks', Icon: Trophy },
  { to: '/profile', label: 'Profile', Icon: User },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

/** Native-style bottom tabs for the Android shell; the top header stays the desktop nav. */
export default function MobileTabBar() {
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  if (!isAuthenticated) return null;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/95 pb-safe backdrop-blur md:hidden"
    >
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-md items-stretch">
        {TABS.map(({ to, label, Icon }) => {
          const active = pathname === to || pathname.startsWith(`${to}/`);
          return (
            <Link
              key={to}
              to={to}
              replace={active}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 font-mono text-[9px] uppercase tracking-[0.12em] transition-colors',
                active ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}