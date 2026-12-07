export const isSupabaseAuthEnabled = import.meta.env?.VITE_AUTH_PROVIDER === 'supabase';

function appPath(path = '') {
  const base = import.meta.env?.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : base + '/';
  const normalizedPath = String(path || '').replace(/^\\/+/, '');
  return normalizedBase + normalizedPath;
}

export function authRedirectUrl(path, returnTo) {
  const url = new URL(appPath(path), window.location.origin);
  const destination = returnTo || appPath('');
  if (destination && destination !== appPath(path)) {
    url.searchParams.set('returnTo', destination);
  }
  return url.toString();
}

/** Restrict post-auth navigation to this app's origin and deployment base path. */
export function resolveAuthReturnTo(value, baseUrl = '/') {
  const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  if (!value) return base;
  if (typeof value !== 'string' || value.includes('\\\\')) return base;
  try {
    const origin = 'https://shokd.invalid';
    const url = new URL(value, origin);
    if (url.origin !== origin || url.pathname.startsWith('//') || url.pathname.includes('\\\\')) return base;
    for (const key of ['access_token', 'refresh_token', 'token', 'code', 'type', 'error', 'error_description']) {
      url.searchParams.delete(key);
    }
    const basePath = new URL(base, origin).pathname;
    let pathname = url.pathname;
    if (basePath !== '/' && pathname !== basePath && !pathname.startsWith(basePath)) {
      pathname = basePath.replace(/\\/$/, '') + (pathname.startsWith('/') ? pathname : '/' + pathname);
    }
    return pathname + url.search + url.hash;
  } catch {
    return base;
  }
}
