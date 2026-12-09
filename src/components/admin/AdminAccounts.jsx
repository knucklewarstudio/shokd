import supabase from '@/api/supabaseClient';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

const PANEL = 'rounded-2xl border border-border/70 bg-card/40';
const CHIP = 'rounded-full border border-border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em]';

async function getFunctionErrorMessage(error) {
  if (error?.context && typeof error.context.clone === 'function') {
    try {
      const payload = await error.context.clone().json();
      if (payload?.error) return payload.error;
    } catch {
      // Fall back to the SDK error message when the response is not JSON.
    }
  }
  return error?.message || 'The Supabase request failed';
}

export default function AdminAccounts() {
  const [users, setUsers] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [amount, setAmount] = useState('250');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setNote('');
    try {
      const { data, error } = await supabase.functions.invoke('admin-accounts', {
        body: { action: 'list' },
      });
      if (error) throw new Error(await getFunctionErrorMessage(error));
      setUsers(Array.isArray(data?.users) ? data.users : []);
      setProfiles(Array.isArray(data?.profiles) ? data.profiles : []);
    } catch (err) {
      console.error('Supabase admin account loading failed:', err);
      setNote(`Could not load Supabase accounts: ${err.message || 'request failed'}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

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

  async function sendMagicLink(person) {
    if (!person.email) return;
    setBusy(person.email);
    setNote('');
    try {
      const { data, error } = await supabase.functions.invoke('admin-accounts', {
        body: {
          action: 'sendMagicLink',
          email: person.email,
        },
      });
      if (error) throw new Error(await getFunctionErrorMessage(error));
      if (!data?.sent) throw new Error('Supabase did not confirm the magic-link request');
      setNote(`Magic-link email requested for ${person.email}. Ask the tester to check their inbox and spam folder.`);
    } catch (err) {
      setNote(err.message || 'Could not request a magic link');
    } finally {
      setBusy('');
    }
  }

  async function adjust(person, sign) {
    const delta = sign * Math.abs(Math.floor(Number(amount) || 0));
    if (!delta) return;
    setBusy(person.email);
    setNote('');
    try {
      const { data, error } = await supabase.functions.invoke('admin-accounts', {
        body: {
          action: 'adjustCredits',
          email: person.email,
          delta,
        },
      });
      if (error) throw new Error(await getFunctionErrorMessage(error));
      const profile = data?.profile;
      if (!profile) throw new Error('The server did not return the updated credit balance');
      setProfiles((rows) => [
        profile,
        ...rows.filter((row) => row.user_email !== profile.user_email),
      ]);
      setNote(`${person.email} → ${profile.credits} credits`);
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
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-[340px]">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search email or name"
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-1.5 font-mono text-[11px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
          />
          <button
            type="button"
            onClick={loadAccounts}
            disabled={loading}
            className={cn(CHIP, 'shrink-0 hover:border-primary/50 hover:text-primary disabled:opacity-40')}
          >
            Refresh
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-b border-border/40 px-4 py-2">
        <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
          Supabase Auth accounts
        </p>
        <p className="font-mono text-[9px] tabular-nums text-muted-foreground">
          {users.length} total
        </p>
      </div>

      {note && (
        <p role="status" className="border-b border-border/50 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-primary/90">
          {note}
        </p>
      )}

      {loading ? (
        <p className="px-4 py-8 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Loading Supabase accounts&hellip;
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
                    {wallet ? `${wallet.games || 0} matches · ${wallet.wins || 0} wins` : 'No profile yet'}
                    {person.created_date ? ` · joined ${new Date(person.created_date).toLocaleDateString()}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] tabular-nums text-primary">{wallet?.credits || 0}</span>
                  <button
                    type="button"
                    onClick={() => sendMagicLink(person)}
                    disabled={busy === person.email || loading || !person.email}
                    className={cn(CHIP, 'border-primary/40 text-primary hover:bg-primary/10 disabled:opacity-40')}
                  >
                    {busy === person.email ? 'Working…' : 'Send link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => adjust(person, 1)}
                    disabled={busy === person.email || loading}
                    className={cn(CHIP, 'border-primary/40 text-primary hover:bg-primary/10 disabled:opacity-40')}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => adjust(person, -1)}
                    disabled={busy === person.email || loading}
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
