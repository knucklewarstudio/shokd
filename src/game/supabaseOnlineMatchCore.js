const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MODES = new Set(['duel', 'teams', 'assassins', 'ffa']);
const VARIANTS = new Set(['classic', 'control', 'teams', 'assassins', 'ffa']);
const COLORS = new Set(['lime', 'red', 'blue', 'orange']);

export function createSupabaseOnlineMatch(client) {
  if (!client?.auth?.getUser || typeof client.rpc !== 'function') {
    throw new TypeError('A Supabase client with Auth and RPC support is required.');
  }

  async function requireUser() {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    if (!data?.user?.email) throw new Error('You must be signed in to play online.');
    return data.user;
  }

  function validMatchId(id) {
    if (typeof id !== 'string' || !UUID_PATTERN.test(id.trim())) {
      throw new TypeError('A valid match ID is required.');
    }
    return id.trim();
  }

  async function call(name, params = {}) {
    await requireUser();
    const { data, error } = await client.rpc(name, params);
    if (error) throw error;
    return data;
  }

  async function readMatch(matchId) {
    const id = validMatchId(matchId);
    const data = await call('get_authenticated_match_state', { p_match_id: id });
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('The server returned an invalid match state.');
    }
    return data;
  }

  async function maybeRecordTournamentResult(match) {
    if (!match?.tournament_id || match.mode !== 'ffa' || match.status !== 'finished') return;
    if (!client?.from || !client?.functions?.invoke) return;
    const { data: tournament, error } = await client.from('tournaments')
      .select('format').eq('id', match.tournament_id).maybeSingle();
    if (error) throw error;
    if (tournament?.format !== 'group_points') return;
    const { error: invokeError } = await client.functions.invoke('record-tournament-result', {
      body: { matchId: match.id },
    });
    if (invokeError) throw invokeError;
  }

  async function recordFinishedResult(matchId) {
    const id = validMatchId(matchId);
    const match = await readMatch(id);
    if (match.status !== 'finished') return { recorded: false, reason: 'match_not_finished' };
    if (!client?.functions?.invoke) throw new TypeError('Supabase Edge Functions support is required to record match results.');
    const functionName = match.mode === 'duel' && match.game_state?.serverAuthority === 'supabase-v1'
      ? 'record-online-duel-result'
      : 'record-online-multimode-result';
    const { data, error } = await client.functions.invoke(functionName, { body: { matchId: id } });
    if (error) throw error;
    await maybeRecordTournamentResult(match);
    return data || { recorded: false };
  }

  return {
    async getUser() {
      return requireUser();
    },

    async getMatchState(matchId) {
      return readMatch(matchId);
    },

    async recordFinishedResult(matchId) {
      return recordFinishedResult(matchId);
    },

    async getLobbyByCode(rawCode) {
      await requireUser();
      const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 5) throw new TypeError('A five-character lobby code is required.');
      const { data, error } = await client.rpc('get_match_lobby_preview', { p_code: code });
      if (error) throw error;
      return data || null;
    },

    async listOpenLobbies() {
      await requireUser();
      const { data, error } = await client.rpc('list_open_match_lobby_previews');
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    },

    async createLobby({ user, deckList, mode = 'duel', variant = 'classic', players = 2, scenario = 'standard', map = 'open', size = 9, color = 'lime', tournamentId = '' }) {
      if (!Array.isArray(deckList)) throw new TypeError('A deck list is required.');
      if (!MODES.has(mode)) throw new TypeError('Invalid match mode.');
      if (!VARIANTS.has(variant)) throw new TypeError('Invalid match variant.');
      const current = await requireUser();
      const email = String(current.email).toLowerCase();
      if (user?.email && String(user.email).toLowerCase() !== email) throw new Error('The signed-in account changed. Refresh and try again.');
      const seats = mode === 'duel' ? 2 : mode === 'teams' ? 4 : mode === 'assassins' ? Math.min(6, Math.max(3, Number(players) || 4)) : Math.min(4, Math.max(2, Number(players) || 4));
      const actualVariant = mode === 'duel' ? variant : mode;
      if ((mode === 'duel' && !['classic', 'control'].includes(actualVariant)) || (mode !== 'duel' && actualVariant !== mode)) {
        throw new TypeError('The match mode and variant do not match.');
      }
      const seatColors = mode === 'ffa'
        ? { player: COLORS.has(color) ? color : 'lime' }
        : {};
      const { data, error } = await client.rpc('create_authenticated_match_lobby_safe', {
        p_code: Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''),
        p_mode: mode,
        p_variant: actualVariant,
        p_players: seats,
        p_scenario: scenario,
        p_map: map,
        p_size: Number(size) || 9,
        p_host_name: current.user_metadata?.full_name || current.user_metadata?.name || current.email.split('@')[0],
        p_host_deck: deckList,
        p_seat_colors: seatColors,
        p_tournament_id: tournamentId || null,
      });
      if (error) throw error;
      return readMatch(data.id);
    },

    async joinSeat(match, { user, deckList }) {
      const id = validMatchId(match?.id);
      if (!Array.isArray(deckList)) throw new TypeError('A deck list is required.');
      const current = await requireUser();
      if (user?.email && String(user.email).toLowerCase() !== String(current.email).toLowerCase()) {
        throw new Error('The signed-in account changed. Refresh and try again.');
      }
      const { error } = await client.rpc('join_authenticated_match_seat_safe', {
        p_match_id: id,
        p_display_name: current.user_metadata?.full_name || current.user_metadata?.name || current.email.split('@')[0],
        p_deck: deckList,
      });
      if (error) throw error;
      return readMatch(id);
    },

    async addSpectator(match, user) {
      const id = validMatchId(match?.id);
      const current = await requireUser();
      if (user?.email && String(user.email).toLowerCase() !== String(current.email).toLowerCase()) {
        throw new Error('The signed-in account changed. Refresh and try again.');
      }
      const { error } = await client.rpc('add_authenticated_match_spectator_safe', {
        p_match_id: id,
        p_display_name: current.user_metadata?.full_name || current.user_metadata?.name || current.email.split('@')[0],
      });
      if (error) throw error;
      return readMatch(id);
    },

    async leaveLobby(match, user) {
      const id = validMatchId(match?.id);
      const current = await requireUser();
      if (user?.email && String(user.email).toLowerCase() !== String(current.email).toLowerCase()) {
        throw new Error('The signed-in account changed. Refresh and try again.');
      }
      const { error } = await client.rpc('leave_authenticated_match_lobby_safe', { p_match_id: id });
      if (error) throw error;
      return null;
    },

    async setReady(match, ready) {
      const id = validMatchId(match?.id);
      if (typeof ready !== 'boolean') throw new TypeError('A ready flag is required.');
      const { error } = await client.rpc('set_authenticated_match_ready_safe', { p_match_id: id, p_ready: ready });
      if (error) throw error;
      return readMatch(id);
    },

    async setSeatColor(match, color) {
      const id = validMatchId(match?.id);
      if (!COLORS.has(color)) throw new TypeError('Invalid FFA color.');
      const { error } = await client.rpc('set_authenticated_match_seat_color_safe', { p_match_id: id, p_color: color });
      if (error) throw error;
      return readMatch(id);
    },

    async manageBot(match, action, side) {
      const id = validMatchId(match?.id);
      if (!['add', 'remove'].includes(action) || !['bot', 'ally', 'foe', 'p5', 'p6'].includes(side)) {
        throw new TypeError('Invalid bot operation.');
      }
      const { error } = await client.rpc('manage_authenticated_match_bot_safe', {
        p_match_id: id, p_action: action, p_side: side,
      });
      if (error) throw error;
      return readMatch(id);
    },

    async startMatch(matchId, initialState) {
      const id = validMatchId(matchId);
      if (!initialState || typeof initialState !== 'object' || initialState.turn !== 'player' || Number(initialState.turnNumber) !== 1) {
        throw new TypeError('A valid initial game state is required.');
      }
      const { error } = await client.rpc('start_authenticated_match_safe', {
        p_match_id: id,
        p_initial_state: { ...initialState, seq: 0 },
      });
      if (error) throw error;
      return readMatch(id);
    },

    async submitState(matchId, state) {
      const id = validMatchId(matchId);
      if (!state || typeof state !== 'object') throw new TypeError('A valid game state is required.');
      const expectedSeq = Math.max(0, Number(state.seq) || 0);
      const nextState = { ...state, seq: expectedSeq + 1 };
      const { error } = await client.rpc('submit_authenticated_match_state_safe', {
        p_match_id: id,
        p_expected_seq: expectedSeq,
        p_state: nextState,
      });
      if (error) throw error;
      const match = await readMatch(id);
      if (match.status === 'finished') {
        try { await recordFinishedResult(id); } catch (resultError) {
          console.error('Could not record completed online match results:', resultError);
        }
      }
      return match;
    },
  };
}
