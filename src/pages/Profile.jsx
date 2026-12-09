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
      <div className="profile-overview-grid">
        <div className="profile-stat-grid">
          <section className="profile-stat-box">
            <h2>Units Deployed:</h2>
            <strong>—</strong>
          </section>
          <section className="profile-stat-box">
            <h2>Units Overloaded:</h2>
            <strong>—</strong>
          </section>
          <section className="profile-stat-box">
            <h2>Fastest Game (turns):</h2>
            <strong>—</strong>
          </section>
          <section className="profile-stat-box">
            <h2>Slowest Game (turns):</h2>
            <strong>—</strong>
          </section>
        </div>
        <section className="profile-games-donut" aria-label={`${games} games played, ${wins} wins`}>
          <div className="profile-games-donut-inner">
            <span>Games:</span><strong>{loading ? '…' : games}</strong>
            <small>Wins<br />{wins}</small>
          </div>
        </section>
        <section className="profile-win-rate"><span>Win Rate:</span><strong>{loading ? '…' : `${rate}%`}</strong></section>
        <div className="profile-overview-links">
          <Link to="/history">Match history</Link>
          {isDeveloper && <Link to="/admin">Admin</Link>}
        </div>
      </div>

      {form && (
        <section className="profile-preferences-panel">
          <h2>Account preferences</h2>
          <label>Player name
            <input value={form.display_name} onChange={(e) => { setSaved(false); setForm({ ...form, display_name: e.target.value }); }} maxLength={24} placeholder="Your name" />
          </label>
          <div className="profile-choice-group"><span>Default mode</span>
            {MODES.map((option) => <button key={option.id} type="button" onClick={() => { setSaved(false); setForm({ ...form, default_mode: option.id }); }} className={cn(form.default_mode === option.id && 'is-selected')}>{option.label}</button>)}
          </div>
          <div className="profile-choice-group"><span>Default bot difficulty</span>
            {Object.keys(DIFFICULTY_LABELS).map((id) => <button key={id} type="button" onClick={() => { setSaved(false); setForm({ ...form, default_difficulty: id }); }} className={cn(form.default_difficulty === id && 'is-selected')}>{DIFFICULTY_LABELS[id]}</button>)}
          </div>
          <button type="button" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
          {saved && <span role="status">Saved</span>}
        </section>
      )}
    </ProfileSectionLayout>
  );
}
