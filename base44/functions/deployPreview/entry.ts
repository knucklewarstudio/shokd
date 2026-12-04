import { createClientFromRequest } from "npm:@base44/sdk@0.8.63";

const REPOSITORY = "knucklewarstudio/shokd";
const WORKFLOW = "pages.yml";
const PREVIEW_URL = "https://knucklewarstudio.github.io/shokd/";
const API = `https://api.github.com/repos/${REPOSITORY}`;

const headers = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "shokd-admin",
  "Content-Type": "application/json",
});

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Admins only" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = body.action === "dispatch" ? "dispatch" : "status";
    const { accessToken } = await base44.asServiceRole.connectors.getConnection("github");
    if (!accessToken) {
      return Response.json({ error: "The app's GitHub connection is unavailable" }, { status: 503 });
    }

    if (action === "dispatch") {
      const response = await fetch(`${API}/actions/workflows/${WORKFLOW}/dispatches`, {
        method: "POST",
        headers: headers(accessToken),
        body: JSON.stringify({ ref: "main" }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        return Response.json(
          { error: data?.message || `GitHub rejected the deployment request (${response.status})` },
          { status: response.status === 404 ? 404 : 502 },
        );
      }
      return Response.json({
        ok: true,
        preview_url: PREVIEW_URL,
        message: "Preview deployment requested for the latest main branch. GitHub Actions will publish it when the build succeeds.",
      });
    }

    const response = await fetch(`${API}/actions/workflows/${WORKFLOW}/runs?per_page=1`, {
      headers: headers(accessToken),
      signal: AbortSignal.timeout(12000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return Response.json(
        { error: data?.message || `Could not read deployment status (${response.status})` },
        { status: response.status === 404 ? 404 : 502 },
      );
    }

    const run = data?.workflow_runs?.[0];
    return Response.json({
      preview_url: PREVIEW_URL,
      workflow: run ? {
        status: run.status,
        conclusion: run.conclusion,
        html_url: run.html_url,
        updated_at: run.updated_at,
      } : null,
      message: run ? null : "No preview workflow runs yet. Merge this setup PR to enable deployments.",
    });
  } catch (error) {
    return Response.json({ error: error?.message || "Preview deployment request failed" }, { status: 500 });
  }
});
