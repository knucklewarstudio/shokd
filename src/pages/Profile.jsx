import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { fetchProfile, saveProfile } from '@/game/profile';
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
      <div className="profile-overview-page">
        <div className="profile-page-heading">
          <div>
            <p className="profile-eyebrow">COMMAND RECORD / 01</p>
            <h1 className="profile-display-title">Player overview</h1>
            <p className="profile-page-description">Your performance record and deployment preferences.</p>
          </div>
          <span className="profile-status-mark"><span /> ACTIVE PILOT</span>
        </div>

        <div className="profile-overview-grid">
          <section className="profile-performance-panel">
            <div className="profile-panel-heading">
              <div><p className="profile-eyebrow">FIELD METRICS</p><h2>Performance</h2></div>
              <span className="profile-panel-index">01—04</span>
            </div>
            <div className="profile-stat-grid">
              <section className="profile-stat-box"><span>UNITS DEPLOYED</span><strong>—</strong><small>Lifetime total</small></section>
              <section className="profile-stat-box"><span>UNITS OVERLOADED</span><strong>—</strong><small>Lifetime total</small></section>
              <section className="profile-stat-box"><span>FASTEST GAME</span><strong>—</strong><small>Turns</small></section>
              <section className="profile-stat-box"><span>SLOWEST GAME</span><strong>—</strong><small>Turns</small></section>
            </div>
          </section>

          <div className="profile-results-column">
            <section className="profile-results-panel">
              <div className="profile-panel-heading"><div><p className="profile-eyebrow">MATCH RECORD</p><h2>Results</h2></div></div>
              <div className="profile-results-content">
                <div className="profile-games-donut" aria-label={`${games} games played, ${wins} wins`}>
                  <div className="profile-games-donut-inner"><span>GAMES</span><strong>{loading ? '…' : games}</strong><small>{wins} WINS</small></div>
                </div>
                <div className="profile-win-rate"><span>WIN RATE</span><strong>{loading ? '…' : `${rate}%`}</strong></div>
              </div>
              <div className="profile-overview-links">
                <Link to="/history">View match history <span aria-hidden="true">↗</span></Link>
                {isDeveloper && <Link to="/admin">Admin console <span aria-hidden="true">↗</span></Link>}
              </div>
            </section>
          </div>
        </div>

        {form && (
          <section className="profile-preferences-panel">
            <div className="profile-panel-heading"><div><p className="profile-eyebrow">PERSONAL CONFIGURATION</p><h2>Account preferences</h2></div></div>
            <label className="profile-name-field">Player name
              <input value={form.display_name} onChange={(e) => { setSaved(false); setForm({ ...form, display_name: e.target.value }); }} maxLength={24} placeholder="Your name" />
            </label>
            <div className="profile-choice-group"><span>Default mode</span>
              {MODES.map((option) => <button key={option.id} type="button" onClick={() => { setSaved(false); setForm({ ...form, default_mode: option.id }); }} className={cn(form.default_mode === option.id && 'is-selected')}>{option.label}</button>)}
            </div>
            <div className="profile-choice-group"><span>Default bot difficulty</span>
              {Object.keys(DIFFICULTY_LABELS).map((id) => <button key={id} type="button" onClick={() => { setSaved(false); setForm({ ...form, default_difficulty: id }); }} className={cn(form.default_difficulty === id && 'is-selected')}>{DIFFICULTY_LABELS[id]}</button>)}
            </div>
            <div className="profile-save-row"><button type="button" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>{saved && <span role="status">Configuration saved</span>}</div>
          </section>
        )}
      </div>
    </ProfileSectionLayout>
  );
}
