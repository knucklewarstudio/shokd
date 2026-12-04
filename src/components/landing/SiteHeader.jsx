import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';

export default function SiteHeader() {
  const { isAuthenticated, user } = useAuth();
  const firstName = user?.full_name ? user.full_name.split(' ')[0] : 'Profile';

  return (
    <header className="bc-bug">
      <Link to="/" className="bc-logo bc-disp">
        <b>SHOKD</b>
        <small className="bc-mono">Classic</small>
      </Link>
      <nav className="bc-nav bc-mono">
        <Link to="/deck">Deck builder</Link>
        {isAuthenticated && (
          <>
            <Link to="/matches" className="hidden xl:inline">
              Matches
            </Link>
            <Link to="/leaderboard" className="hidden xl:inline">
              Leaderboard
            </Link>
            <Link to="/achievements" className="hidden xl:inline">
              Achievements
            </Link>
            <Link to="/packs" className="hidden xl:inline">
              Packs
            </Link>
            <Link to="/friends" className="hidden xl:inline">
              Friends
            </Link>
            <Link to="/settings" className="hidden xl:inline">
              Settings
            </Link>
          </>
        )}
        {isAuthenticated ? (
          <Link to="/profile" className="max-w-[110px] truncate">
            {firstName}
          </Link>
        ) : (
          <Link to="/login">Sign in</Link>
        )}
        <Link to="/play" className="bc-play">
          Play
        </Link>
      </nav>
    </header>
  );
}