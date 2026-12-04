const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40';
const CHIP = 'rounded-full border border-border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em]';

export default function AdminAccounts() {
  const [users, setUsers] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [amount, setAmount] = useState('250');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      db.entities.User.list(),
      db.entities.PlayerProfile.filter({}, { sort: '-created_date', limit: 200 }),
    ])
      .then(([people, wallets]) => {
        if (cancelled) return;
        setUsers(Array.isArray(people) ? people : []);
        setProfiles(wallets?.items || []);
      })
      .catch(() => {
        if (!cancelled) setNote('Could not load accounts');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const wallets = useMemo(() => {
    const map = new Map();
    profiles.forEach((profile) => map.set(profile.user_email, profile));
    return map;
  }, [profiles]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter((person) =>
      `${person.full_name || ''} ${person.email || ''}`.toLowerCase().includes(needle)
    );
  }, [users, query]);

  async function adjust(person, sign) {
    const delta = sign * Math.abs(Math.floor(Number(amount) || 0));
    if (!delta) return;
    setBusy(person.email);
    setNote('');
    try {
      const existing = wallets.get(person.email);
      if (existing) {
        const credits = Math.max(0, (existing.credits || 0) + delta);
        await db.entities.PlayerProfile.update(existing.id, { credits });
        setProfiles((rows) => rows.map((row) => (row.id === existing.id ? { ...row, credits } : row)));
        setNote(`${person.email} \u2192 ${credits} credits`);
      } else {
        const credits = Math.max(0, delta);
        const created = await db.entities.PlayerProfile.create({
          user_email: person.email,
          display_name: person.full_name || (person.email || '').split('@')[0],
          credits,
        });
        setProfiles((rows) => [created, ...rows]);
        setNote(`${person.email} \u2192 ${credits} credits`);
      }
    } catch (err) {
      setNote(err.message || 'Could not change that balance');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className={PANEL}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Amount</span>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
            inputMode="numeric"
            className="w-20 rounded-lg border border-input bg-background px-2.5 py-1.5 text-center font-mono text-[12px] tabular-nums outline-none focus:border-primary/60"
          />
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search email or name"
          className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-1.5 font-mono text-[11px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60 sm:max-w-[240px]"
        />
      </div>

      {note && (
        <p className="border-b border-border/50 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-primary/90">
          {note}
        </p>
      )}

      {loading ? (
        <p className="px-4 py-8 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Loading accounts&hellip;
        </p>
      ) : (
        <ul>
          {visible.map((person) => {
            const wallet = wallets.get(person.email);
            return (
              <li
                key={person.id || person.email}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 px-4 py-3 first:border-t-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-heading text-[12.5px] font-medium tracking-tight">
                      {person.full_name || wallet?.display_name || (person.email || '').split('@')[0]}
                    </span>
                    {person.role === 'admin' && (
                      <span className="shrink-0 rounded-full bg-primary/[0.12] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-primary">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="truncate font-mono text-[10px] text-muted-foreground">{person.email}</p>
                  <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/70">
                    {wallet ? `${wallet.games || 0} matches \u00b7 ${wallet.wins || 0} wins` : 'No record yet'}
                    {person.created_date ? ` \u00b7 joined ${new Date(person.created_date).toLocaleDateString()}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] tabular-nums text-primary">{wallet?.credits || 0}</span>
                  <button
                    type="button"
                    onClick={() => adjust(person, 1)}
                    disabled={busy === person.email}
                    className={cn(CHIP, 'border-primary/40 text-primary hover:bg-primary/10 disabled:opacity-40')}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => adjust(person, -1)}
                    disabled={busy === person.email}
                    className={cn(CHIP, 'hover:border-opponent/50 hover:text-opponent disabled:opacity-40')}
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
          {!visible.length && (
            <li className="px-4 py-8 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              No accounts match that search
            </li>
          )}
        </ul>
      )}
    </div>
  );
}