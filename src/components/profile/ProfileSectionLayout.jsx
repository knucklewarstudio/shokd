import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';

const SECTIONS = [
  { id: 'overview', label: 'Overview', to: '/profile' },
  { id: 'friends', label: 'Friends', to: '/friends' },
  { id: 'collection', label: 'Collection', to: '/deck' },
  { id: 'achievements', label: 'Achievements', to: '/achievements' },
  { id: 'settings', label: 'Settings', to: '/settings' },
];

export default function ProfileSectionLayout({ active, children }) {
  const { user, logout } = useAuth();
  const displayName = user?.user_metadata?.display_name || user?.full_name || user?.email?.split('@')[0] || 'Player';

  return (
    <div className="bcp-page min-h-screen bg-background px-3 py-5 pt-safe pb-safe sm:px-5 lg:px-7">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="font-display text-[13px] font-bold tracking-[0.22em] text-foreground">SHOKD</Link>
          <div className="flex items-center gap-2">
            <Link to="/play" className="bcp-chip bcp-chip-on">Play</Link>
            <button type="button" onClick={() => logout()} className="bcp-chip">Sign out</button>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-5 lg:self-start">
            <div className="mb-3 px-1">
              <p className="font-heading text-lg font-semibold tracking-tight">{displayName}</p>
              <p className="mt-0.5 break-all font-mono text-[9px] text-muted-foreground">{user?.email}</p>
            </div>
            <nav aria-label="Profile sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {SECTIONS.map((section) => (
                <Link
                  key={section.id}
                  to={section.to}
                  aria-current={active === section.id ? 'page' : undefined}
                  className={`bcp-chip min-w-[112px] justify-center py-3 lg:w-full ${active === section.id ? 'bcp-chip-on' : ''}`}
                >
                  {section.label}
                </Link>
              ))}
            </nav>
          </aside>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
