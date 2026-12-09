import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { fetchProfile, saveProfile } from '@/game/profile';
import { fetchFieldStats } from '@/game/fieldStats';
import { savePrefs } from '@/game/matchPrefs';
import { DIFFICULTY_LABELS } from '@/game/engine';
import ProfileSectionLayout from '@/components/profile/ProfileSectionLayout';
import { cn } from '@/lib/utils';

const MODES = [
  { id: 'solo', label: 'Solo vs Bot' },
  { id: 'local', label: 'Local duel' },
  { id: 'online', label: 'Online duel' },
];

export default function Profile() {
  const { user } = useAuth();
  const isDeveloper = user?.email?.toLowerCase() === 'wesleyofthedude@outlook.com';
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fieldStats, setFieldStats] = useState({ unitsDeployed: 0, unitsOverloaded: 0, fastestGame: null, slowestGame: null });

  useEffect(() => {
    let cancelled = false;
    fetchProfile(user).then((record) => {
      if (cancelled) return;
      setProfile(record);
      if (record) setForm({
        display_name: record.display_name || '',
        default_mode: record.default_mode || 'solo',
        default_difficulty: record.default_difficulty || 'normal',
      });
      setLoading(false);
    }).catch(() => setLoading(false));
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    if (!user?.id) return undefined;
    fetchFieldStats(user).then((stats) => {
      if (!cancelled) setFieldStats(stats);
    }).catch((error) => console.error('Could not load profile field statistics:', error));
    return () => { cancelled = true; };
  }, [user]);

  async function handleSave() {
    if (!profile || !form) return;
    setSaving(true); setSaved(false);
    try {
      await saveProfile(profile.id, form);
      setProfile({ ...profile, ...form });
      savePrefs({ mode: form.default_mode === 'online' ? 'solo' : form.default_mode, difficulty: form.default_difficulty });
      setSaved(true);
    } finally { setSaving(false); }
  }

  const games = profile?.games || 0;
  const wins = profile?.wins || 0;
  const rate = games ? Math.round((wins / games) * 100) : 0;
  const playerName = profile?.display_name || user?.full_name || user?.email?.split('@')[0] || 'Player';

  return (
    <ProfileSectionLayout active="overview" displayName={playerName}>
      <div className="profile-overview">
        <header className="profile-page-heading">
          <p className="profile-eyebrow">PLAYER DOSSIER <span> / OVERVIEW</span></p>
          <h1>Command profile</h1>
          <p>Performance record, match statistics, and account preferences.</p>
        </header>

        <div className="profile-overview-grid">
          <div className="profile-stat-grid">
            <section className="profile-stat-box">
              <span className="profile-stat-index">01 / FIELD DATA</span>
              <h2>Units deployed</h2>
              <strong>{fieldStats.unitsDeployed.toLocaleString()}</strong>
            </section>
            <section className="profile-stat-box">
              <span className="profile-stat-index">02 / FIELD DATA</span>
              <h2>Units overloaded</h2>
              <strong>{fieldStats.unitsOverloaded.toLocaleString()}</strong>
            </section>
            <section className="profile-stat-box">
              <span className="profile-stat-index">03 / MATCH DATA</span>
              <h2>Fastest game</h2>
              <strong>{fieldStats.fastestGame ?? '—'}</strong>
              <small>Turns</small>
            </section>
            <section className="profile-stat-box">
              <span className="profile-stat-index">04 / MATCH DATA</span>
              <h2>Slowest game</h2>
              <strong>{fieldStats.slowestGame ?? '—'}</strong>
              <small>Turns</small>
            </section>
          </div>

          <div className="profile-performance-column">
            <section className="profile-games-card">
              <div className="profile-card-heading">
                <span className="profile-eyebrow">CAREER RECORD</span>
                <span className="profile-live-indicator">TRACKING</span>
              </div>
              <div className="profile-games-donut" style={{ '--win-rate': `${rate}%` }} aria-label={`${games} games played, ${wins} wins`}>
                <div className="profile-games-donut-inner">
                  <span>GAMES PLAYED</span>
                  <strong>{loading ? '…' : games}</strong>
                  <small>{loading ? '…' : wins} WINS</small>
                </div>
              </div>
              <div className="profile-win-rate">
                <span>WIN RATE</span>
                <strong>{loading ? '…' : `${rate}%`}</strong>
              </div>
            </section>
          </div>

          <nav className="profile-overview-links" aria-label="Profile shortcuts">
            <Link to="/history">View match history <span aria-hidden="true">↗</span></Link>
            {isDeveloper && <Link to="/admin">Admin console <span aria-hidden="true">↗</span></Link>}
          </nav>
        </div>

        {form && (
          <section className="profile-preferences-panel">
            <div className="profile-preferences-heading">
              <p className="profile-eyebrow">CONFIGURATION</p>
              <h2>Account preferences</h2>
              <p>Set the defaults used when you enter a new match.</p>
            </div>
            <label>Player name
              <input value={form.display_name} onChange={(e) => { setSaved(false); setForm({ ...form, display_name: e.target.value }); }} maxLength={24} placeholder="Your name" />
            </label>
            <div className="profile-choice-group"><span>Default mode</span>
              {MODES.map((option) => <button key={option.id} type="button" onClick={() => { setSaved(false); setForm({ ...form, default_mode: option.id }); }} className={cn(form.default_mode === option.id && 'is-selected')}>{option.label}</button>)}
            </div>
            <div className="profile-choice-group"><span>Default bot difficulty</span>
              {Object.keys(DIFFICULTY_LABELS).map((id) => <button key={id} type="button" onClick={() => { setSaved(false); setForm({ ...form, default_difficulty: id }); }} className={cn(form.default_difficulty === id && 'is-selected')}>{DIFFICULTY_LABELS[id]}</button>)}
            </div>
            <div className="profile-save-row">
              <button type="button" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
              {saved && <span role="status">Preferences saved</span>}
            </div>
          </section>
        )}
      </div>
    </ProfileSectionLayout>
  );
}
