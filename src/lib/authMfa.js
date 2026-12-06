import db from '@/api/base44Client';

// Use the shared Base44 SDK client so authentication requests go to Base44,
// not to relative /api paths on the GitHub Pages preview host.
export function loginWithMfa(email, password) {
  return db.auth.loginViaEmailPassword(email, password);
}

export function loginWithGoogle(returnTo) {
  return db.auth.loginWithProvider('google', returnTo);
}
