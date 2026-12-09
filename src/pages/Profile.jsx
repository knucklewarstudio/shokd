import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { fetchProfile, saveProfile } from '@/game/profile';
import { savePrefs } from '@/game/matchPrefs';
import { DIFFICULTY_LABELS } from '@/game/engine';
import DiscordLinkPanel from '@/components/profile/DiscordLinkPanel';
import DeleteAccountCard from '@/components/profile/DeleteAccountCard';
import { cn } from '@/lib/utils';

const MODES = [
  { id: 'solo', label: 'Solo vs Bot' },
  { id: 'local', label: 'Local duel' },
  { id: 'online', label: 'Online duel' },
];

const CARD = 'bcp-panel p-5';

export default function Profile() {
  const { user, logout } = useAuth();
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
      if (record) {
        setForm({
          display_name: record.display_name || '',
          default_mode: record.default_mode || 'solo',
          default_difficulty: record.default_difficulty || 'normal',
        });
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleSave() {
    if (!profile || !form) return;
    setSaving(true);
    setSaved(false);
    try {
      await saveProfile(profile.id, form);
      setProfile({ ...profile, ...form });
      savePrefs({
        mode: form.default_mode === 'online' ? 'solo' : form.default_mode,
        difficulty: form.default_difficulty,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  const games = profile?.games || 0;
  const wins = profile?.wins || 0;
  const losses = profile?.losses || 0;
  const rate = games ? Math.round((wins / games) * 100) : 0;
  const stats = [
    { label: 'Matches', value: games },
    { label: 'Wins', value: wins, tone: 'text-primary' },
    { label: 'Losses', value: losses, tone: 'text-opponent' },
    { label: 'Win rate', value: `${rate}%` },
    { label: 'Streak', value: profile?.streak || 0 },
    { label: 'Best streak', value: profile?.best_streak || 0 },
  ];

  return (
    <div className="bcp-page min-h-screen bg-background px-3 py-5 pt-safe pb-safe sm:px-5 lg:px-7">
      <div className="mx-auto w-full max-w-7xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="font-display text-[13px] font-bold tracking-[0.22em] text-foreground">
            SHOKD
          </Link>
          <div className="flex items-center gap-2">
            {isDeveloper && <Link to="/admin" className="bcp-chip">Admin</Link>}
            <Link to="/play" className="bcp-chip bcp-chip-on">Play</Link>
            <button type="button" onClick={() => logout()} className="bcp-chip">Sign out</button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-5 lg:self-start">
            <div className="mb-3 px-1">
              <p className="font-heading text-lg font-semibold tracking-tight">
                {profile?.display_name || user?.full_name || 'Player'}
                <span className="ml-2 text-sm" aria-hidden="true">✏️</span>
              </p>
              <p className="mt-0.5 break-all font-mono text-[9px] text-muted-foreground">{user?.email}</p>
            </div>
            <nav aria-label="Profile sections" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              <Link to="/profile" aria-current="page" className="bcp-chip bcp-chip-on min-w-[112px] justify-center py-3 lg:w-full">Overview</Link>
              <Link to="/friends" className="bcp-chip min-w-[112px] justify-center py-3 lg:w-full">Friends</Link>
              <Link to="/deck" className="bcp-chip min-w-[112px] justify-center py-3 lg:w-full">Collection</Link>
              <Link to="/achievements" className="bcp-chip min-w-[112px] justify-center py-3 lg:w-full">Achievements</Link>
              <Link to="/settings" className="bcp-chip min-w-[112px] justify-center py-3 lg:w-full">Settings</Link>
            </nav>
          </aside>

          <main className="min-w-0 space-y-4">
            <section className={CARD}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="bcp-tag">Player overview</p>
                  <h1 className="bcp-title mt-2">
                    {profile?.display_name || user?.full_name || 'Player'}
                  </h1>
                  {isDeveloper && (
                    <span className="mt-2 inline-flex rounded-full border border-primary/40 bg-primary/[0.08] px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-primary">
                      Developer
                    </span>
                  )}
                </div>
                <Link to="/history" className="bcp-chip">Match history</Link>
              </div>

              {loading ? (
                <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Loading stats&hellip;
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {[
                    { label: 'Games', value: games },
                    { label: 'Wins', value: wins, tone: 'text-primary' },
                    { label: 'Losses', value: losses, tone: 'text-opponent' },
                    { label: 'Win rate', value: `${rate}%` },
                    { label: 'Current streak', value: profile?.streak || 0 },
                    { label: 'Best streak', value: profile?.best_streak || 0 },
                  ].map((stat) => (
                    <div key={stat.label} className="bcp-tile min-h-[104px] px-4 py-4">
                      <p className={cn('font-mono text-2xl font-semibold tabular-nums', stat.tone || 'text-foreground')}>
                        {stat.value}
                      </p>
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                Units deployed, units overloaded, and match-duration records will appear here once those events are tracked by the game.
              </p>
            </section>

            {form && (
              <section className={CARD}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="bcp-tag">Account preferences</p>
                    <h2 className="mt-1 font-heading text-lg font-medium">Quick settings</h2>
                  </div>
                  <Link to="/settings" className="bcp-chip">All settings</Link>
                </div>
                <label className="mt-4 block font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                  Display name
                </label>
                <input
                  value={form.display_name}
                  onChange={(e) => {
                    setSaved(false);
                    setForm({ ...form, display_name: e.target.value });
                  }}
                  maxLength={24}
                  placeholder="Your name"
                  className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 font-heading text-[13px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
                />
                <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Default mode</p>
                <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {MODES.map((option) => (
                    <button key={option.id} type="button"
                      onClick={() => { setSaved(false); setForm({ ...form, default_mode: option.id }); }}
                      className={cn('bcp-chip py-2.5', form.default_mode === option.id && 'bcp-chip-on')}>
                      {option.label}
                    </button>
                  ))}
                </div>
                <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Default bot difficulty</p>
                <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {Object.keys(DIFFICULTY_LABELS).map((id) => (
                    <button key={id} type="button"
                      onClick={() => { setSaved(false); setForm({ ...form, default_difficulty: id }); }}
                      className={cn('bcp-chip py-2.5', form.default_difficulty === id && 'bcp-chip-on')}>
                      {DIFFICULTY_LABELS[id]}
                    </button>
                  ))}
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <button type="button" onClick={handleSave} disabled={saving} className="bcp-btn">
                    {saving ? 'Saving&hellip;' : 'Save settings'}
                  </button>
                  {saved && <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-primary">Saved</span>}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
