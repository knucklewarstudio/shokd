import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import DiscordLinkPanel from '@/components/profile/DiscordLinkPanel';
import DeleteAccountCard from '@/components/profile/DeleteAccountCard';
import ProfileSectionLayout from '@/components/profile/ProfileSectionLayout';
import AudioSettingsPanel from '@/components/settings/AudioSettingsPanel';
import '@/styles/broadcast-pages.css';

export default function Settings() {
  const { user } = useAuth();
  return (
    <ProfileSectionLayout active="settings">
      <div className="bcp-page min-h-screen bg-background px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-[13px] font-bold tracking-[0.22em] text-foreground">
            SHOKD
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/profile" className="bcp-chip">
              Profile
            </Link>
            <Link to="/play" className="bcp-chip bcp-chip-on">
              Play
            </Link>
          </div>
        </div>

        <div className="bcp-panel p-5">
          <p className="bcp-tag">Settings</p>
          <h1 className="bcp-title mt-2">Audio</h1>
          <p className="mt-1 font-mono text-[10px] leading-relaxed text-muted-foreground">
            Set the music and sound-effect levels. Changes apply straight away and are saved to this device.
          </p>
          <div className="mt-5">
            <AudioSettingsPanel />
          </div>
          <div className="mt-5"><DiscordLinkPanel user={user} /></div>
          <div className="mt-5"><DeleteAccountCard email={user?.email} /></div>
        </div>
      </div>
    </div>
    </ProfileSectionLayout>
  );
}