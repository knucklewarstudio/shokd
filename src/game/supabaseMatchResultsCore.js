const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createSupabaseMatchResults(client) {
  if (!client?.auth?.getUser || !client?.functions?.invoke) {
    throw new TypeError('A Supabase client with Auth and Edge Functions support is required.');
  }

  return {
    /** Requests server-side recording; winner and player statistics are never client supplied. */
    async recordMyOnlineDuelResult(matchId) {
      if (typeof matchId !== 'string' || !UUID_PATTERN.test(matchId.trim())) {
        throw new TypeError('A valid match ID is required.');
      }

      const { data: authData, error: authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!authData?.user) throw new Error('You must be signed in to record a match result.');

      const { data, error } = await client.functions.invoke('record-online-duel-result', {
        body: { matchId: matchId.trim() },
      });
      if (error) throw error;
      return data;
    },
  };
}
