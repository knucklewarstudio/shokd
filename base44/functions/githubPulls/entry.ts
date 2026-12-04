const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const STATES = ['open', 'closed', 'all'];
const METHODS = ['merge', 'squash', 'rebase'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const repo = String(body.repo || '').trim();
    if (!REPO_PATTERN.test(repo)) {
      return Response.json({ error: 'Repository must look like owner/name' }, { status: 400 });
    }

    const action = String(body.action || 'list');
    if (!['list', 'merge', 'close', 'reopen'].includes(action)) {
      return Response.json({ error: 'Unknown action' }, { status: 400 });
    }

    const { accessToken } = await db.asServiceRole.connectors.getConnection('github');
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'shokd-admin',
      'Content-Type': 'application/json',
    };
    const api = `https://api.github.com/repos/${repo}`;

    if (action === 'list') {
      const state = STATES.includes(body.state) ? body.state : 'open';
      const response = await fetch(`${api}/pulls?state=${state}&sort=updated&direction=desc&per_page=30`, {
        headers,
        signal: AbortSignal.timeout(12000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        return Response.json(
          { error: data?.message || `GitHub responded ${response.status}` },
          { status: response.status === 404 ? 404 : 502 }
        );
      }
      const pulls = (Array.isArray(data) ? data : []).map((pull) => ({
        number: pull.number,
        title: pull.title,
        author: pull.user?.login || 'unknown',
        head: pull.head?.ref || '',
        base: pull.base?.ref || '',
        draft: !!pull.draft,
        state: pull.state,
        merged: !!pull.merged_at,
        comments: pull.comments || 0,
        updated_at: pull.updated_at,
        html_url: pull.html_url,
      }));
      return Response.json({ repo, state, pulls });
    }

    const number = Number(body.number);
    if (!Number.isInteger(number) || number <= 0) {
      return Response.json({ error: 'A pull request number is required' }, { status: 400 });
    }

    if (action === 'merge') {
      const merge_method = METHODS.includes(body.method) ? body.method : 'squash';
      const response = await fetch(`${api}/pulls/${number}/merge`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ merge_method }),
        signal: AbortSignal.timeout(15000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        return Response.json({ error: data?.message || `GitHub responded ${response.status}` }, { status: 502 });
      }
      return Response.json({ ok: true, merged: !!data?.merged, message: data?.message || 'Pull request merged' });
    }

    const response = await fetch(`${api}/pulls/${number}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ state: action === 'close' ? 'closed' : 'open' }),
      signal: AbortSignal.timeout(12000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return Response.json({ error: data?.message || `GitHub responded ${response.status}` }, { status: 502 });
    }
    return Response.json({ ok: true, state: data?.state, number: data?.number });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}