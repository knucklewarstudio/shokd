import { useEffect, useRef } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { touchPresence } from '@/game/presence';

const HEARTBEAT_MS = 45 * 1000;

/** Keeps the signed-in player's online heartbeat fresh while the app is open. */
export default function PresenceBeacon() {
  const { user, isAuthenticated } = useAuth();
  const recordId = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !user?.email) return undefined;
    let cancelled = false;
    recordId.current = null;

    const beat = () => {
      touchPresence(user, recordId.current)
        .then((id) => {
          if (!cancelled && id) recordId.current = id;
        })
        .catch(() => {});
    };

    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, user]);

  return null;
}