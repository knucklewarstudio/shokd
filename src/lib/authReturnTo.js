// Shared by the auth pages (Login, Register, and any page that resumes a flow
// after sign-in, e.g. the MCP OAuth consent page). Keep the redirect
// validation in one place — it is security-sensitive and easy to drift.

const APP_BASE_URL = import.meta.env.BASE_URL || "/";
const APP_BASE_PATH = APP_BASE_URL === "/"
  ? ""
  : APP_BASE_URL.replace(/\/$/, "");

// Resolve ?returnTo= to a safe same-origin path, else the app's own home page.
// GitHub Pages hosts Shokd below /shokd/, while Base44 production uses /.
export function safeReturnTo() {
  const raw = new URLSearchParams(window.location.search).get("returnTo");
  if (!raw) return APP_BASE_URL;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return APP_BASE_URL;

    // Only access_token/clear_access_token are still URL-read by app-params.js, but the
    // whole bootstrap set stays stripped: one going back to a URL read must not silently
    // become injectable again. Normal app-flow params (e.g. the OAuth consent ctx) are kept.
    for (const p of ["access_token", "clear_access_token", "app_id", "app_base_url", "functions_version", "from_url"]) {
      url.searchParams.delete(p);
    }

    let pathname = url.pathname;
    // Ensure app-relative destinations (e.g. /profile) stay inside the app's
    // deployment base (e.g. /shokd/profile) on GitHub Pages.
    if (APP_BASE_PATH && pathname !== APP_BASE_PATH && !pathname.startsWith(APP_BASE_PATH + "/")) {
      pathname = APP_BASE_PATH + (pathname.startsWith("/") ? pathname : "/" + pathname);
    }
    if (APP_BASE_PATH && pathname === APP_BASE_PATH) pathname += "/";

    const path = pathname + url.search;
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return APP_BASE_URL;
    return path;
  } catch {
    return APP_BASE_URL;
  }
}
