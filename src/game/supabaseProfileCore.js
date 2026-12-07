export const PROFILE_SELECT = [
  'id',
  'username',
  'display_name',
  'games',
  'wins',
  'losses',
  'streak',
  'best_streak',
  'default_mode',
  'default_difficulty',
].join(',');

const EDITABLE_PROFILE_FIELDS = new Set([
  'display_name',
  'username',
  'default_mode',
  'default_difficulty',
]);

const VALID_MODES = new Set(['solo', 'local', 'online']);
const VALID_DIFFICULTIES = new Set(['easy', 'normal', 'hard']);
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

function normalizeProfilePatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new TypeError('Profile changes must be provided as an object.');
  }

  const entries = Object.entries(patch);
  if (entries.length === 0) {
    throw new Error('No profile changes were provided.');
  }

  const normalized = {};
  for (const [field, value] of entries) {
    if (!EDITABLE_PROFILE_FIELDS.has(field)) {
      throw new Error(`Profile field "${field}" cannot be changed by a player.`);
    }

    if (field === 'display_name') {
      if (typeof value !== 'string' || value.trim().length > 24) {
        throw new Error('Display name must be 24 characters or fewer.');
      }
      normalized.display_name = value.trim() || null;
    } else if (field === 'username') {
      if (typeof value !== 'string' || !USERNAME_PATTERN.test(value.trim())) {
        throw new Error('Username must be 3–20 characters and contain only letters, numbers, or underscores.');
      }
      normalized.username = value.trim();
    } else if (field === 'default_mode') {
      if (!VALID_MODES.has(value)) throw new Error('Invalid default game mode.');
      normalized.default_mode = value;
    } else if (field === 'default_difficulty') {
      if (!VALID_DIFFICULTIES.has(value)) throw new Error('Invalid default difficulty.');
      normalized.default_difficulty = value;
    }
  }
  return normalized;
}

export function createSupabaseProfile(client) {
  if (!client?.auth || !client?.from) {
    throw new TypeError('A Supabase client with Auth and database support is required.');
  }

  async function getAuthenticatedUser() {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    return data?.user || null;
  }

  return {
    /** Reads only the signed-in player's profile. The Auth trigger owns creation. */
    async getMyProfile() {
      const user = await getAuthenticatedUser();
      if (!user) return null;

      const { data, error } = await client
        .from('profiles')
        .select(PROFILE_SELECT)
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;
      return data || null;
    },

    /** Updates only player-editable fields; stats, credits, and role stay server-owned. */
    async updateMyProfile(patch) {
      const user = await getAuthenticatedUser();
      if (!user) throw new Error('You must be signed in to update your profile.');

      const safePatch = normalizeProfilePatch(patch);
      const { data, error } = await client
        .from('profiles')
        .update(safePatch)
        .eq('id', user.id)
        .select(PROFILE_SELECT)
        .single();

      if (error) throw error;
      return data;
    },
  };
}
