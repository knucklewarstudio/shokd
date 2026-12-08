const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createSupabaseOnlineDuel(client) {
  if (!client?.auth?.getUser || !client?.functions?.invoke) {
    throw new TypeError('A Supabase client with Auth and Edge Functions support is required.');
  }

  async function invoke(name, body) {
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    if (!authData?.user) throw new Error('You must be signed in to play online.');
    const { data, error } = await client.functions.invoke(name, { body });
    if (error) {
      let message = error.message || 'Online request failed.';
      try {
        const response = error.context;
        if (response && typeof response.clone === 'function') {
          const payload = await response.clone().json();
          if (typeof payload?.error === 'string' && payload.error) message = payload.error;
        }
      } catch { /* Keep the SDK error when the response body is unavailable. */ }
      const normalized = new Error(message);
      normalized.cause = error;
      throw normalized;
    }
    return data;
  }

  return {
    async getUser() {
      const { data, error } = await client.auth.getUser();
      if (error) throw error;
      return data?.user || null;
    },
    async listOpenLobbies() {
      if (typeof client.rpc !== 'function') {
        throw new TypeError('Supabase RPC support is required to browse open games.');
      }
      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!authData?.user) throw new Error('You must be signed in to browse open games.');

      // Use the deployed, authenticated lobby projection instead of the
      // undeployed legacy Edge Function and its incompatible duel schema.
      const { data, error } = await client.rpc('list_open_match_lobby_previews');
      if (error) throw error;
      return (Array.isArray(data) ? data : []).filter((match) =>
        match?.mode === 'duel' && ['classic', 'control'].includes(match.variant)
      );
    },
    getMatchByCode(code) {
      if (typeof code !== 'string' || code.trim().length !== 5) throw new TypeError('A five-character lobby code is required.');
      return invoke('get-online-duel-by-code', { code: code.trim() });
    },
    createLobby({ deckList, variant = 'classic', scenario = 'standard', map = 'open' }) {
      if (!Array.isArray(deckList)) throw new TypeError('A deck list is required.');
      return invoke('create-online-duel', { deckList, variant, scenario, map });
    },
    joinLobby(code, deckList) {
      if (typeof code !== 'string' || !Array.isArray(deckList)) throw new TypeError('A lobby code and deck list are required.');
      return invoke('join-online-duel', { code, deckList });
    },
    setReady(matchId, ready) {
      if (typeof matchId !== 'string' || !UUID_PATTERN.test(matchId.trim()) || typeof ready !== 'boolean') {
        throw new TypeError('A valid match ID and ready flag are required.');
      }
      return invoke('set-online-duel-ready', { matchId: matchId.trim(), ready });
    },
    startMatch(matchId) {
      if (typeof matchId !== 'string' || !UUID_PATTERN.test(matchId.trim())) throw new TypeError('A valid match ID is required.');
      return invoke('start-online-duel', { matchId: matchId.trim() });
    },
    getMatch(matchId) {
      if (typeof matchId !== 'string' || !UUID_PATTERN.test(matchId.trim())) throw new TypeError('A valid match ID is required.');
      return invoke('get-online-duel', { matchId: matchId.trim() });
    },
    submitAction(matchId, action, expectedSeq) {
      if (typeof matchId !== 'string' || !UUID_PATTERN.test(matchId.trim())) throw new TypeError('A valid match ID is required.');
      if (!action || typeof action !== 'object' || !Number.isInteger(expectedSeq) || expectedSeq < 0) {
        throw new TypeError('A valid game action and expected sequence are required.');
      }
      return invoke('play-online-duel-action', { matchId: matchId.trim(), action, expectedSeq });
    },
  };
}
