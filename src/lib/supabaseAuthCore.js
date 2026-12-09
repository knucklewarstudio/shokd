export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

export function validateUsername(username) {
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username.trim())) {
    throw new Error('Username must be 3–20 characters and contain only letters, numbers, or underscores.');
  }
  return username.trim();
}

function normalizeEmail(email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalized)) {
    throw new Error('Enter a valid email address.');
  }
  return normalized;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
}

export function createSupabaseAuth(client) {
  if (!client?.auth) throw new TypeError('A Supabase client with Auth support is required.');

  return {
    async signUp({ email, password, username, emailRedirectTo }) {
      const safeUsername = validateUsername(username);
      validatePassword(password);
      const options = { data: { username: safeUsername } };
      if (emailRedirectTo) options.emailRedirectTo = emailRedirectTo;
      return client.auth.signUp({ email: normalizeEmail(email), password, options });
    },

    /**
     * Creates the Supabase identity for a player whose Base44 game data will be
     * imported by exact, verified email match. It does not import or transfer data.
     */
    async claimExistingAccount({ email, password, username, emailRedirectTo }) {
      const normalizedEmail = normalizeEmail(email);
      validatePassword(password);
      const options = {};
      if (username !== undefined && username !== null && username !== '') {
        options.data = { username: validateUsername(username) };
      }
      if (emailRedirectTo) options.emailRedirectTo = emailRedirectTo;
      return client.auth.signUp({ email: normalizedEmail, password, options });
    },

    async signInWithPassword({ email, password }) {
      return client.auth.signInWithPassword({ email: normalizeEmail(email), password });
    },

    async requestMagicLink(email, emailRedirectTo) {
      return client.auth.signInWithOtp({
        email: normalizeEmail(email),
        options: {
          shouldCreateUser: false,
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
        },
      });
    },

    async signInWithGoogle(redirectTo) {
      return client.auth.signInWithOAuth({
        provider: 'google',
        options: redirectTo ? { redirectTo } : {},
      });
    },

    async signOut() {
      return client.auth.signOut();
    },

    async getUser() {
      return client.auth.getUser();
    },

    async getSession() {
      return client.auth.getSession();
    },

    onAuthStateChange(callback) {
      return client.auth.onAuthStateChange(callback);
    },

    async requestPasswordReset(email, redirectTo) {
      return client.auth.resetPasswordForEmail(normalizeEmail(email), redirectTo ? { redirectTo } : {});
    },

    async updatePassword(password) {
      validatePassword(password);
      return client.auth.updateUser({ password });
    },

    async resendSignupConfirmation(email, emailRedirectTo) {
      return client.auth.resend({
        type: 'signup',
        email: normalizeEmail(email),
        ...(emailRedirectTo ? { options: { emailRedirectTo } } : {}),
      });
    },
  };
}
