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
    <div className="bcp-page min-h-screen bg-background px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-[13px] font-bold tracking-[0.22em] text-foreground">
            SHOKD
          </Link>
          <div className="flex items-center gap-2">
            {isDeveloper && (
              <Link
                to="/admin"
                className="bcp-chip"
              >
                Admin
              </Link>
            )}
            <Link
              to="/friends"
              className="bcp-chip"
            >
              Friends
            </Link>
            <Link
              to="/history"
              className="bcp-chip"
            >
              History
            </Link>
            <Link
              to="/play"
              className="bcp-chip bcp-chip-on"
            >
              Play
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="bcp-chip"
            >
              Sign out
            </button>
          </div>
        </div>

        <div className={CARD}>
          <p className="bcp-tag">Player record</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <h1 className="bcp-title">
              {profile?.display_name || user?.full_name || 'Player'}
            </h1>
            {isDeveloper && (
              <span className="rounded-full border border-primary/40 bg-primary/[0.08] px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-primary">
                Developer
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{user?.email}</p>

          {loading ? (
            <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Loading stats&hellip;
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-3 gap-2">
              {stats.map((stat) => (
                <div key={stat.label} className="bcp-tile px-3 py-3">
                  <p
                    className={cn(
                      'font-mono text-[19px] font-semibold tabular-nums',
                      stat.tone || 'text-foreground'
                    )}
                  >
                    {stat.value}
                  </p>
                  <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {form && (
          <div className={CARD}>
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">Settings</p>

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

            <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              Default mode
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setSaved(false);
                    setForm({ ...form, default_mode: option.id });
                  }}
                  className={cn('bcp-chip py-2.5', form.default_mode === option.id && 'bcp-chip-on')}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              Default bot difficulty
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {Object.keys(DIFFICULTY_LABELS).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setSaved(false);
                    setForm({ ...form, default_difficulty: id });
                  }}
                  className={cn('bcp-chip py-2.5', form.default_difficulty === id && 'bcp-chip-on')}
                >
                  {DIFFICULTY_LABELS[id]}
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="bcp-btn"
              >
                {saving ? 'Saving\u2026' : 'Save settings'}
              </button>
              {saved && (
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-primary">Saved</span>
              )}
            </div>
          </div>
        )}

        <DiscordLinkPanel user={user} />

        <DeleteAccountCard email={user?.email} />
      </div>
    </div>
  );
}