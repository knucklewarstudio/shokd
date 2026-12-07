import db from '@/api/base44Client';
import { useCallback, useEffect, useState } from 'react';

import { ExternalLink, Loader2, RefreshCw, Rocket } from 'lucide-react';
import { getSetting, loadSiteConfig, saveSetting } from '@/game/siteConfig';
import StatusRow from './StatusRow';
import { supabaseUrl, supabasePublishableKey } from '@/api/supabaseClient';

const CARD = 'rounded-2xl border border-border/70 bg-card/40 p-5';

export default function AdminStatus() {
  const [repo, setRepo] = useState('');
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [supabaseStatus, setSupabaseStatus] = useState({ loading: true, auth: null, database: null, checkedAt: null });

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

  const checkSupabase = useCallback(async () => {
    setSupabaseStatus((current) => ({ ...current, loading: true }));
    const checkEndpoint = async (path) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(`${supabaseUrl}${path}`, {
          method: 'GET',
          headers: { apikey: supabasePublishableKey },
          signal: controller.signal,
        });
        if (!response.ok) {
          const body = await response.text().catch(() => '');
          throw new Error(`HTTP ${response.status}${body ? `: ${body.slice(0, 160)}` : ''}`);
        }
        return { connected: true, error: null };
      } catch (err) {
        return { connected: false, error: err.name === 'AbortError' ? 'Request timed out' : (err.message || 'Service unreachable') };
      } finally {
        clearTimeout(timeout);
      }
    };

    const [auth, database] = await Promise.all([
      checkEndpoint('/auth/v1/health'),
      checkEndpoint('/rest/v1/'),
    ]);
    setSupabaseStatus({ loading: false, auth, database, checkedAt: new Date().toISOString() });
  }, []);

  const checkPreview = useCallback(async (action = 'status') => {
    setPreviewLoading(true);
    setPreviewError('');
    try {
      const res = await db.functions.invoke('deployPreview', { action });
      if (res.data?.error) throw new Error(res.data.error);
      setPreview(res.data || null);
    } catch (err) {
      setPreviewError(err?.response?.data?.error || err?.message || 'Could not reach the preview deployment workflow');
    } finally {
      setPreviewLoading(false);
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
      checkPreview('status');
      checkSupabase();
    });
    return () => {
      cancelled = true;
    };
  }, [check, checkPreview, checkSupabase]);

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

  const discordDetails = [{ label: 'Developer portal', value: 'Open Discord apps', href: 'https://discord.com/developers/applications' }];
  const supabaseProjectRef = new URL(supabaseUrl).hostname.replace('.supabase.co', '');
  const supabaseDashboard = `https://supabase.com/dashboard/project/${supabaseProjectRef}`;
  const supabaseDetails = [
    { label: 'Project', value: supabaseProjectRef, href: supabaseDashboard },
    { label: 'Auth API', value: supabaseStatus.auth?.connected ? 'Responding' : supabaseStatus.auth?.error || 'Checking' },
    { label: 'Database API', value: supabaseStatus.database?.connected ? 'Responding' : supabaseStatus.database?.error || 'Checking' },
    { label: 'Auth mode', value: import.meta.env.VITE_AUTH_PROVIDER === 'supabase' ? 'Supabase' : 'Base44 (default)' },
  ];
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
            onClick={() => { check(repo); checkSupabase(); checkPreview('status'); }}
            disabled={loading || supabaseStatus.loading}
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
            title="Base44 platform"
            state={loading ? 'checking' : status ? 'ok' : 'off'}
            details={[{ label: 'Backend', value: status ? 'Admin status function responding' : 'Unavailable' }, { label: 'Auth provider', value: import.meta.env.VITE_AUTH_PROVIDER === 'supabase' ? 'Supabase' : 'Base44' }]}
            note={error || null}
          />
          <StatusRow
            title="GitHub"
            state={loading ? 'checking' : github?.connected ? 'ok' : 'off'}
            details={githubDetails}
            note={github?.error}
          />
          <StatusRow
            title="Supabase"
            state={supabaseStatus.loading ? 'checking' : supabaseStatus.auth?.connected && supabaseStatus.database?.connected ? 'ok' : 'off'}
            details={supabaseDetails}
            note={!supabaseStatus.loading && (!supabaseStatus.auth?.connected || !supabaseStatus.database?.connected)
              ? [supabaseStatus.auth?.error && `Auth: ${supabaseStatus.auth.error}`, supabaseStatus.database?.error && `Database: ${supabaseStatus.database.error}`].filter(Boolean).join(' · ')
              : null}
          />
          <StatusRow
            title="Email / SMTP"
            state="unknown"
            details={[{ label: 'Provider', value: 'Supabase Auth SMTP' }, { label: 'Delivery test', value: 'Not verified' }, { label: 'Settings', value: 'Open Supabase project', href: `${supabaseDashboard}/auth/templates` }]}
            note="Configuration is managed in Supabase. A successful API health check does not prove email delivery."
          />
          <StatusRow
            title="Discord bot"
            state={loading ? 'checking' : discord?.connected ? 'ok' : 'off'}
            details={discordDetails}
            note={discord?.error}
          />
          <StatusRow
            title="GitHub Pages deployment"
            state={previewLoading ? 'checking' : preview?.workflow?.status === 'completed' && preview?.workflow?.conclusion === 'success' ? 'ok' : preview?.workflow?.status && preview?.workflow?.status !== 'completed' ? 'checking' : 'off'}
            details={[
              { label: 'Preview', value: 'Open Shokd preview', href: 'https://knucklewarstudio.github.io/shokd/' },
              ...(preview?.workflow ? [{ label: 'Latest run', value: `${preview.workflow.status}${preview.workflow.conclusion ? ` · ${preview.workflow.conclusion}` : ''}`, href: preview.workflow.html_url }] : []),
            ]}
            note={previewError || preview?.message || (preview?.workflow?.conclusion && preview.workflow.conclusion !== 'success' ? 'Latest deployment did not succeed.' : null)}
          />
        </div>

        <p className="mt-3 font-mono text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground/60">
          {checkedAt ? `Checked at ${checkedAt}` : 'Reading connections'}
          {supabaseStatus.checkedAt ? ` · Supabase ${new Date(supabaseStatus.checkedAt).toLocaleTimeString()}` : ''}
          {preview?.workflow?.updated_at ? ` · Deploy ${new Date(preview.workflow.updated_at).toLocaleTimeString()}` : ''}
        </p>
      </div>

      <div className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Preview environment</p>
            <h2 className="mt-1.5 font-display text-lg font-medium tracking-tight">GitHub Pages</h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
              Build and publish the repository's current main branch without changing the live Base44 deployment.
            </p>
          </div>
          <a
            href="https://knucklewarstudio.github.io/shokd/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            Open preview <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => checkPreview('dispatch')}
            disabled={previewLoading}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10 disabled:opacity-40"
          >
            {previewLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
            Deploy preview
          </button>
          <button
            type="button"
            onClick={() => checkPreview('status')}
            disabled={previewLoading}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
          >
            <RefreshCw className="h-3 w-3" /> Refresh status
          </button>
        </div>

        {preview?.workflow && (
          <div className="mt-3 rounded-xl border border-border/70 bg-background/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Latest deployment</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-foreground">
                {preview.workflow.status}{preview.workflow.conclusion ? ` · ${preview.workflow.conclusion}` : ''}
              </span>
            </div>
            {preview.workflow.html_url && (
              <a href={preview.workflow.html_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-primary hover:underline">
                View GitHub Actions run <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
        {preview?.message && <p className="mt-2 text-[11px] text-muted-foreground">{preview.message}</p>}
        {previewError && (
          <p className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-destructive">
            {previewError}
          </p>
        )}
        <p className="mt-3 break-all font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted-foreground/60">
          https://knucklewarstudio.github.io/shokd/
        </p>
      </div>


    </div>
  );
}