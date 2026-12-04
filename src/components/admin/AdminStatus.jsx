const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useCallback, useEffect, useState } from 'react';

import { Loader2, RefreshCw } from 'lucide-react';
import { getSetting, loadSiteConfig, saveSetting } from '@/game/siteConfig';
import StatusRow from './StatusRow';

const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5';

export default function AdminStatus() {
  const [repo, setRepo] = useState('');
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const check = useCallback(async (target) => {
    setLoading(true);
    setError('');
    try {
      const res = await db.functions.invoke('integrationStatus', { repo: target || '' });
      if (res.data?.error) throw new Error(res.data.error);
      setStatus(res.data);
    } catch (err) {
      setStatus(null);
      setError(err?.response?.data?.error || err?.message || 'Could not read the connection status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSiteConfig().then(() => {
      if (cancelled) return;
      const stored = getSetting('github_repo') || '';
      setRepo(stored);
      setDraft(stored);
      check(stored);
    });
    return () => {
      cancelled = true;
    };
  }, [check]);

  async function saveRepo(event) {
    event.preventDefault();
    const next = draft.trim();
    if (!next) return;
    setSaving(true);
    setError('');
    try {
      await saveSetting('github_repo', next);
      setRepo(next);
      await check(next);
    } catch (err) {
      setError(err?.message || 'Could not save the repository');
    } finally {
      setSaving(false);
    }
  }

  const github = status?.github;
  const discord = status?.discord;
  const checkedAt = status?.checked_at ? new Date(status.checked_at).toLocaleTimeString() : null;

  const githubDetails = [];
  if (github?.account) {
    githubDetails.push({ label: 'Account', value: github.account.login, href: github.account.profile_url });
    if (github.account.name) githubDetails.push({ label: 'Name', value: github.account.name });
  }
  if (github?.repository) {
    githubDetails.push({ label: 'Repository', value: github.repository.full_name, href: github.repository.html_url });
    githubDetails.push({ label: 'Branch', value: github.repository.default_branch || '—' });
    githubDetails.push({ label: 'Visibility', value: github.repository.private ? 'Private' : 'Public' });
  } else if (!repo) {
    githubDetails.push({ label: 'Repository', value: 'Not set' });
  }

  const discordDetails = [];
  if (discord?.bot) {
    discordDetails.push({
      label: 'Bot',
      value: discord.bot.discriminator
        ? `${discord.bot.username}#${discord.bot.discriminator}`
        : discord.bot.username,
    });
  }
  if (discord?.guild) discordDetails.push({ label: 'Server', value: discord.guild.name });
  if (discord && !discord.configured) discordDetails.push({ label: 'Token', value: 'Not set' });

  return (
    <div className="space-y-3">
      <div className={CARD}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Connections</p>
            <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight">Integration status</h2>
          </div>
          <button
            type="button"
            onClick={() => check(repo)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Recheck
          </button>
        </div>

        <form onSubmit={saveRepo} className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="status-repo" className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70">
            Repository
          </label>
          <input
            id="status-repo"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="owner/name"
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 py-2 font-mono text-[11.5px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
          />
          <button
            type="submit"
            disabled={saving || !draft.trim()}
            className="rounded-full border border-primary/40 px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10 disabled:opacity-40"
          >
            Save &amp; verify
          </button>
        </form>

        {error && (
          <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-destructive">
            {error}
          </p>
        )}

        <div className="mt-3 space-y-2">
          <StatusRow
            title="GitHub"
            state={loading ? 'checking' : github?.connected ? 'ok' : 'off'}
            details={githubDetails}
            note={github?.error}
          />
          <StatusRow
            title="Discord bot"
            state={loading ? 'checking' : discord?.connected ? 'ok' : 'off'}
            details={discordDetails}
            note={discord?.error}
          />
        </div>

        <p className="mt-3 font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground/60">
          {checkedAt ? `Checked at ${checkedAt}` : 'Reading connections'}
        </p>
      </div>
    </div>
  );
}