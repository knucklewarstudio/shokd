import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { isSupabaseAuthEnabled } from '@/lib/supabaseAuthRedirects';
import supabase from '@/api/supabaseClient';
import AdminAccounts from '@/components/admin/AdminAccounts';
import AdminFavorites from '@/components/admin/AdminFavorites';
import AdminTournaments from '@/components/admin/AdminTournaments';
import AdminCardSets from '@/components/admin/AdminCardSets';
import AdminMaps from '@/components/admin/AdminMaps';
import AdminProperties from '@/components/admin/AdminProperties';
import AdminDiscord from '@/components/admin/AdminDiscord';
import AdminPulls from '@/components/admin/AdminPulls';
import AdminStatus from '@/components/admin/AdminStatus';
import AdminTheme from '@/components/admin/AdminTheme';
import MobileHeader from '@/components/MobileHeader';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'accounts', label: 'Accounts' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'tournaments', label: 'Tournaments' },
  { id: 'sets', label: 'Card sets' },
  { id: 'properties', label: 'Properties' },
  { id: 'maps', label: 'Maps' },
  { id: 'discord', label: 'Discord' },
  { id: 'pulls', label: 'Pull requests' },
  { id: 'status', label: 'Status' },
  { id: 'theme', label: 'Holiday' },
];

const HINTS = {
  accounts: 'Supabase Auth users, their player profiles, and credit balances.',
  favorites: 'Player-selected favorite decks and cards, with aggregate popularity.',
  tournaments: 'Open events, seats and credit prizes.',
  sets: 'Build a new card set — it becomes a crate in the supply shop.',
  properties: 'Invent a property: its rules text, and the engine behaviour it resolves.',
  maps: 'Paint a Grid: start spaces, special Nodes, then publish it to the launch menu.',
  discord: 'The Shokd bot: card lookup, standings and tournament sign-ups from Discord.',
  pulls: 'Open pull requests on the Shokd repository — review, merge, close or reopen them.',
  status: 'One place to check GitHub, Supabase, Discord, email delivery and preview deployment.',
  theme: 'Switch on the site-wide holiday theme and its crate.',
};

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState('accounts');
  const [supabaseRole, setSupabaseRole] = useState(null);
  const [roleLoading, setRoleLoading] = useState(isSupabaseAuthEnabled);

  useEffect(() => {
    if (!isSupabaseAuthEnabled) {
      setRoleLoading(false);
      return undefined;
    }

    let active = true;
    if (!user?.id) {
      setSupabaseRole(null);
      setRoleLoading(false);
      return undefined;
    }

    setRoleLoading(true);
    supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error('Admin role lookup failed:', error);
          setSupabaseRole(null);
        } else {
          setSupabaseRole(data?.role || null);
        }
      })
      .catch((error) => {
        if (!active) return;
        console.error('Admin role lookup failed:', error);
        setSupabaseRole(null);
      })
      .finally(() => {
        if (active) setRoleLoading(false);
      });

    return () => { active = false; };
  }, [user?.id]);

  const isAdmin = isSupabaseAuthEnabled ? supabaseRole === 'admin' : user?.role === 'admin';

  if (roleLoading) {
    return (
      <div className="min-h-screen bg-background px-4 py-20">
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Verifying administrator access…
        </p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background px-4 py-20">
        <div className="mx-auto max-w-md rounded-2xl border border-border/70 bg-card/40 p-6 text-center">
          <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-opponent/80">Restricted</p>
          <h1 className="mt-3 font-display text-2xl font-medium tracking-tight">Admins only</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
            This panel manages accounts, tournaments and card sets.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-full border border-primary/40 px-5 py-2.5 font-mono text-[9px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10"
          >
            Back to the Grid
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background px-4 py-8 pt-safe pb-safe sm:px-6">
      <div className="mx-auto w-full max-w-5xl">
        <MobileHeader title="Admin" className="mb-4" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Control room</p>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight">Admin</h1>
          </div>
          <Link
            to="/"
            className="rounded-full border border-border px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            Exit
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap gap-1.5">
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setTab(entry.id)}
              className={cn(
                'rounded-full border px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] transition-colors',
                tab === entry.id
                  ? 'border-primary/50 bg-primary/[0.09] text-primary'
                  : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <p className="mt-3 text-[11.5px] leading-relaxed text-muted-foreground">{HINTS[tab]}</p>

        <div className="mt-4">
          {tab === 'accounts' && <AdminAccounts />}
          {tab === 'favorites' && <AdminFavorites />}
          {tab === 'tournaments' && <AdminTournaments />}
          {tab === 'sets' && <AdminCardSets />}
          {tab === 'properties' && <AdminProperties />}
          {tab === 'maps' && <AdminMaps />}
          {tab === 'discord' && <AdminDiscord />}
          {tab === 'pulls' && <AdminPulls />}
          {tab === 'status' && <AdminStatus />}
          {tab === 'theme' && <AdminTheme />}
        </div>
      </div>
    </div>
  );
}
