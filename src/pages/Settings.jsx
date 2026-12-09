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
      <div className="profile-settings-stack">
        <section className="profile-settings-discord">
          <DiscordLinkPanel user={user} />
        </section>
        <section className="profile-settings-danger">
          <DeleteAccountCard email={user?.email} />
        </section>
        <section className="profile-settings-audio">
          <h2>Audio settings</h2>
          <AudioSettingsPanel />
        </section>
      </div>
    </ProfileSectionLayout>
  );
}
