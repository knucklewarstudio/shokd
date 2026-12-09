import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import '@/styles/profile-mockup.css';

const SECTIONS = [
  { id: 'overview', label: 'Overview', to: '/profile' },
  { id: 'friends', label: 'Friends', to: '/friends' },
  { id: 'collection', label: 'Collection', to: '/deck' },
  { id: 'achievements', label: 'Achievements', to: '/achievements' },
  { id: 'settings', label: 'Settings', to: '/settings' },
];

export default function ProfileSectionLayout({ active, children, displayName }) {
  const { user, logout } = useAuth();
  const name = displayName || user?.user_metadata?.display_name || user?.full_name || user?.email?.split('@')[0] || 'Player';

  return (
    <div className="profile-mockup-shell min-h-screen">
      <header className="profile-command-header">
        <div className="profile-command-identity">
          <Link to="/" className="profile-command-brand">SHOKD</Link>
          <span className="profile-command-divider" aria-hidden="true" />
          <div className="profile-command-player">
            <span className="profile-command-kicker">PLAYER PROFILE</span>
            <span className="profile-command-name">{name}</span>
          </div>
        </div>
        <nav aria-label="Profile sections" className="profile-mockup-nav">
          {SECTIONS.map((section) => (
            <Link
              key={section.id}
              to={section.to}
              aria-current={active === section.id ? 'page' : undefined}
              className={`profile-mockup-tab ${active === section.id ? 'is-active' : ''}`}
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <div className="profile-mockup-account-actions">
          <Link to="/play">Play</Link>
          <button type="button" onClick={() => logout()}>Sign out</button>
        </div>
      </header>
      <main className={`profile-mockup-content profile-section-${active}`}>{children}</main>
    </div>
  );
}
