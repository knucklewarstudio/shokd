import { useLocation } from 'react-router-dom';
import AudioManager from '@/components/AudioManager';

// The match screen and tournament hubs run their own tracks, so menu music skips them.
const OWN_MUSIC = ['/play', '/tournaments'];

export default function RouteMusic() {
  const { pathname } = useLocation();
  const hasOwnMusic = OWN_MUSIC.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (hasOwnMusic) return null;
  return <AudioManager track="lobby" />;
}