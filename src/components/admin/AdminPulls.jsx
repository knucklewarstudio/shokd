const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { useCallback, useEffect, useState } from 'react';

import { ExternalLink, GitPullRequest, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getSetting, loadSiteConfig, saveSetting } from '@/game/siteConfig';

const STATE_FILTERS = [
  { id: 'open', label: 'Open' },
  { id: 'closed', label: 'Closed' },
  { id: 'all', label: 'All' },
];

function timeAgo(iso) {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function AdminPulls() {
  const [repo, setRepo] = useState('');
  const [draftRepo, setDraftRepo] = useState('');
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState('open');
  const [pulls, setPulls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(0);
  const [confirming, setConfirming] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!repo) return;
    setLoading(true);
    setError('');
    try {
      const res = await db.functions.invoke('githubPulls', { repo, action: 'list', state: filter });
      if (res.data?.error) throw new Error(res.data.error);
      setPulls(res.data?.pulls || []);
    } catch (err) {
      setPulls([]);
      setError(err?.response?.data?.error || err?.message || 'Could not load pull requests');
    } finally {
      setLoading(false);
    }
  }, [repo, filter]);

  // The repository is a site setting, shared with the Status tab.
  useEffect(() => {
    let cancelled = false;
    loadSiteConfig().then(() => {
      if (cancelled) return;
      const stored = getSetting('github_repo') || '';
      setRepo(stored);
      setDraftRepo(stored);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveRepo(event) {
    event.preventDefault();
    const next = draftRepo.trim();
    if (!next) return;
    try {
      await saveSetting('github_repo', next);
      setRepo(next);
    } catch (err) {
      setError(err?.message || 'Could not save the repository');
    }
  }

  async function run(number, action, method) {
    setBusy(number);
    setError('');
    try {
      const res = await db.functions.invoke('githubPulls', { repo, action, number, method });
      if (res.data?.error) throw new Error(res.data.error);
      setConfirming(0);
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'GitHub rejected that action');
    } finally {
      setBusy(0);
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-border/70 bg-card/40 p-3">
        <form onSubmit={saveRepo} className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="pulls-repo"
            className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/70"
          >
            Repository
          </label>
          <input
            id="pulls-repo"
            value={draftRepo}
            onChange={(event) => setDraftRepo(event.target.value)}
            placeholder="owner/name"
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-2.5 py-2 font-mono text-[11.5px] outline-none placeholder:text-muted-foreground/40 focus:border-primary/60"
          />
          <button
            type="submit"
            className="rounded-full border border-primary/40 px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10"
          >
            Load
          </button>
          <button
            type="button"
            onClick={load}
            disabled={!repo || loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Refresh
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {STATE_FILTERS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setFilter(entry.id)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] transition-colors',
                filter === entry.id
                  ? 'border-primary/50 bg-primary/[0.09] text-primary'
                  : 'border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground'
              )}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-destructive">
          {error}
        </p>
      )}

      {ready && !repo && (
        <p className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center text-[12px] text-muted-foreground">
          Enter the repository that holds the Shokd source, for example owner/shokd.
        </p>
      )}

      {!!repo && loading && !pulls.length && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/70 px-4 py-10 text-[12px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading pull requests
        </div>
      )}

      {!!repo && !loading && !pulls.length && !error && (
        <p className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center text-[12px] text-muted-foreground">
          No {filter === 'all' ? '' : filter} pull requests on {repo}.
        </p>
      )}

      <div className="space-y-2">
        {pulls.map((pull) => {
          const tone = pull.merged ? 'text-chart-5' : pull.state === 'open' ? 'text-primary' : 'text-muted-foreground';
          const label = pull.merged ? 'Merged' : pull.state === 'open' ? (pull.draft ? 'Draft' : 'Open') : 'Closed';
          return (
            <div key={pull.number} className="rounded-2xl border border-border/70 bg-card/40 p-3">
              <div className="flex items-start gap-2.5">
                <GitPullRequest className={cn('mt-0.5 h-4 w-4 shrink-0', tone)} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-[10px] text-muted-foreground">#{pull.number}</span>
                    <span className="font-heading text-[13px] leading-snug text-foreground">{pull.title}</span>
                    <span className={cn('font-mono text-[8.5px] uppercase tracking-[0.16em]', tone)}>{label}</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground/70">
                    {pull.author} &middot; {pull.head} &rarr; {pull.base} &middot; {timeAgo(pull.updated_at)}
                  </p>
                </div>
                <a
                  href={pull.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                  aria-label={`Open pull request ${pull.number} on GitHub`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              {pull.state === 'open' ? (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {confirming === pull.number ? (
                    <>
                      <button
                        type="button"
                        onClick={() => run(pull.number, 'merge', 'squash')}
                        disabled={busy === pull.number}
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-primary-foreground hover:brightness-110 disabled:opacity-50"
                      >
                        {busy === pull.number && <Loader2 className="h-3 w-3 animate-spin" />}
                        Confirm squash merge
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(0)}
                        className="rounded-full border border-border px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirming(pull.number)}
                        className="rounded-full border border-primary/40 px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary/10"
                      >
                        Merge
                      </button>
                      <button
                        type="button"
                        onClick={() => run(pull.number, 'close')}
                        disabled={busy === pull.number}
                        className="rounded-full border border-border px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-opponent/40 hover:text-opponent disabled:opacity-50"
                      >
                        Close
                      </button>
                    </>
                  )}
                </div>
              ) : (
                !pull.merged && (
                  <button
                    type="button"
                    onClick={() => run(pull.number, 'reopen')}
                    disabled={busy === pull.number}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
                  >
                    {busy === pull.number && <Loader2 className="h-3 w-3 animate-spin" />}
                    Reopen
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}