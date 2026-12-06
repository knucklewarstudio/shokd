import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { secrets } from "base44:runtime";
import { unzipSync } from "npm:fflate@0.8.2";

const REPOSITORY = "knucklewarstudio/shokd";
const BASE_BRANCH = "main";
const BASE44_API = "https://app.base44.com";
const GITHUB_API = "https://api.github.com/repos/" + REPOSITORY;
const MAX_FILES = 1500;
const MAX_TOTAL_BYTES = 45 * 1024 * 1024;

const githubHeaders = (token) => ({
  Authorization: "Bearer " + token,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "shokd-base44-source-export",
  "Content-Type": "application/json",
});

function toBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function safeArchivePath(rawPath) {
  const path = rawPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (!path || path.startsWith("/") || path.split("/").some((part) => part === "..")) return null;
  if (/(^|\/)(\.git|node_modules|dist|\.env(?:\.|$)|\.wrangler)(\/|$)/i.test(path)) return null;
  if (/\.(?:pem|key|p12|pfx)$/i.test(path)) return null;
  return path;
}

async function githubRequest(token, path, options = {}) {
  const response = await fetch(GITHUB_API + path, {
    ...options,
    headers: { ...githubHeaders(token), ...(options.headers || {}) },
    signal: AbortSignal.timeout(20000),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.message || "GitHub request failed (" + response.status + ")");
    error.status = response.status;
    throw error;
  }
  return payload;
}

export default async function (req: Request): Promise<Response> {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error) => (
      error.status === 401 ? null : Promise.reject(error)
    ));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Admins only" }, { status: 403 });

    const base44ApiKey = secrets.get("BASE44_API_KEY");
    if (!base44ApiKey) return Response.json({ error: "BASE44_API_KEY is not configured." }, { status: 503 });

    const githubConnection = await base44.asServiceRole.connectors.getConnection("github");
    const githubToken = githubConnection?.accessToken;
    if (!githubToken) return Response.json({ error: "The app's GitHub connection is unavailable." }, { status: 503 });

    const appId = secrets.get("BASE44_APP_ID");
    if (!appId) return Response.json({ error: "Base44 app ID is not available." }, { status: 503 });

    const repository = await githubRequest(githubToken, "");
    if (repository?.default_branch !== BASE_BRANCH) {
      return Response.json({ error: "Expected repository default branch main; found " + (repository?.default_branch || "unknown") + "." }, { status: 409 });
    }
    if (!repository?.permissions?.push) {
      return Response.json({ error: "The connected GitHub account does not have push access." }, { status: 403 });
    }

    const exportResponse = await fetch(
      BASE44_API + "/api/apps/" + encodeURIComponent(appId) + "/coding/export-to-zip",
      {
        headers: {
          Authorization: "Bearer " + base44ApiKey,
          Accept: "application/zip, application/octet-stream",
        },
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!exportResponse.ok) {
      const status = exportResponse.status;
      const detail = await exportResponse.text().catch(() => "");
      const message = status === 401 || status === 403
        ? "Base44 rejected BASE44_API_KEY. Confirm it is a valid personal or workspace API key with app access."
        : "Base44 source export failed (" + status + "). " + detail.slice(0, 250);
      return Response.json({ error: message }, { status: 502 });
    }

    const zipBytes = new Uint8Array(await exportResponse.arrayBuffer());
    if (!zipBytes.length || zipBytes.length > MAX_TOTAL_BYTES) {
      return Response.json({ error: "The source archive is empty or exceeds the 45 MB safety limit." }, { status: 413 });
    }

    let archive;
    try {
      archive = unzipSync(zipBytes);
    } catch {
      return Response.json({ error: "Base44 returned a response that could not be read as a ZIP archive." }, { status: 502 });
    }

    const files = [];
    let totalBytes = 0;
    for (const [rawPath, bytes] of Object.entries(archive)) {
      if (rawPath.endsWith("/")) continue;
      const path = safeArchivePath(rawPath);
      if (!path) continue;
      totalBytes += bytes.length;
      if (totalBytes > MAX_TOTAL_BYTES || files.length >= MAX_FILES) {
        return Response.json({ error: "The source archive exceeds the file-count or uncompressed-size safety limit." }, { status: 413 });
      }
      files.push({ path, bytes });
    }
    if (!files.length) return Response.json({ error: "The archive contained no eligible source files." }, { status: 422 });

    const branch = "base44-export/" + new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
    const baseRef = await githubRequest(githubToken, "/git/ref/heads/" + BASE_BRANCH);
    const baseSha = baseRef?.object?.sha;
    if (!baseSha) throw new Error("Could not resolve the main branch commit.");

    await githubRequest(githubToken, "/git/refs", {
      method: "POST",
      body: JSON.stringify({ ref: "refs/heads/" + branch, sha: baseSha }),
    });

    const blobs = [];
    for (let offset = 0; offset < files.length; offset += 6) {
      const batch = files.slice(offset, offset + 6);
      const created = await Promise.all(batch.map(async ({ path, bytes }) => {
        const blob = await githubRequest(githubToken, "/git/blobs", {
          method: "POST",
          body: JSON.stringify({ content: toBase64(bytes), encoding: "base64" }),
        });
        return { path, mode: "100644", type: "blob", sha: blob.sha };
      }));
      blobs.push(...created);
    }

    const tree = await githubRequest(githubToken, "/git/trees", {
      method: "POST",
      body: JSON.stringify({ base_tree: baseSha, tree: blobs }),
    });
    const commit = await githubRequest(githubToken, "/git/commits", {
      method: "POST",
      body: JSON.stringify({
        message: "chore: export latest saved Base44 source",
        tree: tree.sha,
        parents: [baseSha],
      }),
    });
    await githubRequest(githubToken, "/git/refs/heads/" + branch, {
      method: "PATCH",
      body: JSON.stringify({ sha: commit.sha, force: false }),
    });

    const pull = await githubRequest(githubToken, "/pulls", {
      method: "POST",
      body: JSON.stringify({
        title: "Sync latest saved Base44 source",
        head: branch,
        base: BASE_BRANCH,
        body: [
          "## Base44 source export",
          "",
          "Snapshot of the latest saved Shokd source exported from Base44.",
          "",
          "- Source app: " + appId,
          "- Files included: " + files.length,
          "- Uncompressed source size: " + totalBytes + " bytes",
          "- Destination: main",
          "- Production Base44 deployment: unchanged",
          "",
          "Review the changes and run repository checks before merging.",
        ].join("\n"),
      }),
    });

    return Response.json({
      ok: true,
      branch,
      pull_request: { number: pull.number, url: pull.html_url, title: pull.title },
      files: files.length,
      bytes: totalBytes,
      message: "Source exported to a review branch. Nothing was pushed directly to main or published to the live app.",
    });
  } catch (error) {
    const status = error?.status === 422 ? 409 : 500;
    return Response.json({ error: error?.message || "Source export failed." }, { status });
  }
}
