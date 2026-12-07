export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

export function validateUsername(username) {
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username.trim())) {
    throw new Error('Username must be 3–20 characters and contain only letters, numbers, or underscores.');
  }
  return username.trim();
}

export function createSupabaseAuth(client) {
  if (!client?.auth) throw new TypeError('A Supabase client with Auth support is required.');

  return {
    async signUp({ email, password, username, emailRedirectTo }) {
      const safeUsername = validateUsername(username);
      const options = { data: { username: safeUsername } };
      if (emailRedirectTo) options.emailRedirectTo = emailRedirectTo;
      return client.auth.signUp({ email: email.trim(), password, options });
    },

    async signInWithPassword({ email, password }) {
      return client.auth.signInWithPassword({ email: email.trim(), password });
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
      return client.auth.resetPasswordForEmail(email.trim(), redirectTo ? { redirectTo } : {});
    },

    async updatePassword(password) {
      if (typeof password !== 'string' || password.length < 8) {
        throw new Error('Password must be at least 8 characters long.');
      }
      return client.auth.updateUser({ password });
    },

    async resendSignupConfirmation(email, emailRedirectTo) {
      return client.auth.resend({
        type: 'signup',
        email: email.trim(),
        ...(emailRedirectTo ? { options: { emailRedirectTo } } : {}),
      });
    },
  };
}
