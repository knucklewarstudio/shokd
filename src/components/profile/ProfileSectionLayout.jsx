import { Link } from 'react-router-dom';
import { Activity, BookOpen, Layers3, Medal, Settings2, Users, Zap, LogOut, ChevronRight } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import '@/styles/profile-mockup.css';

const SECTIONS = [
  { id: 'overview', label: 'Overview', detail: 'Player dossier', to: '/profile', Icon: Activity },
  { id: 'friends', label: 'Friends', detail: 'Your network', to: '/friends', Icon: Users },
  { id: 'collection', label: 'Collection', detail: 'Deck & cards', to: '/deck', Icon: Layers3 },
  { id: 'achievements', label: 'Achievements', detail: 'Milestones', to: '/achievements', Icon: Medal },
  { id: 'settings', label: 'Settings', detail: 'Account setup', to: '/settings', Icon: Settings2 },
];

export default function ProfileSectionLayout({ active, children, displayName }) {
  const { user, logout } = useAuth();
  const name = displayName || user?.user_metadata?.display_name || user?.full_name || user?.email?.split('@')[0] || 'Player';
  const initials = name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'P';

  return (
    <div className="profile-mockup-shell min-h-screen">
      <aside className="profile-mockup-sidebar">
        <Link to="/" className="profile-shell-brand" aria-label="Shokd home">
          <span className="profile-shell-brand-mark"><Zap aria-hidden="true" /></span>
          <span className="profile-shell-brand-word">SHOKD</span>
          <span className="profile-shell-brand-version">PLAYER SYSTEM</span>
        </Link>

        <div className="profile-shell-player-card">
          <span className="profile-shell-avatar">{initials}</span>
          <span className="profile-shell-player-copy">
            <span className="profile-shell-player-label">SIGNED IN AS</span>
            <span className="profile-mockup-player" title="Player profile">{name}</span>
          </span>
          <span className="profile-shell-player-status" aria-label="Online" />
        </div>

        <div className="profile-shell-nav-label">COMMAND MENU</div>
        <nav aria-label="Profile sections" className="profile-mockup-nav">
          {SECTIONS.map(({ id, label, detail, to, Icon }) => (
            <Link
              key={id}
              to={to}
              aria-current={active === id ? 'page' : undefined}
              className={`profile-mockup-tab ${active === id ? 'is-active' : ''}`}
            >
              <span className="profile-shell-nav-icon"><Icon aria-hidden="true" /></span>
              <span className="profile-shell-nav-copy">
                <span className="profile-shell-nav-name">{label}</span>
                <span className="profile-shell-nav-detail">{detail}</span>
              </span>
              <ChevronRight className="profile-shell-nav-chevron" aria-hidden="true" />
            </Link>
          ))}
        </nav>

        <div className="profile-shell-sidebar-spacer" />
        <Link to="/play" className="profile-shell-deploy-link">
          <span className="profile-shell-deploy-icon"><BookOpen aria-hidden="true" /></span>
          <span><strong>Enter the arena</strong><small>Find your next match</small></span>
          <ChevronRight aria-hidden="true" />
        </Link>
        <div className="profile-mockup-account-actions">
          <span className="profile-shell-session"><span /> SESSION ACTIVE</span>
          <button type="button" onClick={() => logout()}><LogOut aria-hidden="true" /> Sign out</button>
        </div>
      </aside>
      <main className={`profile-mockup-content profile-section-${active}`}>
        <div className="profile-shell-page-topline">
          <span>SHOKD <i>/</i> PLAYER SYSTEM</span>
          <span className="profile-shell-page-status"><span /> SYSTEM ONLINE</span>
        </div>
        {children}
      </main>
    </div>
  );
}
