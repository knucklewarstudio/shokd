import { supabase } from '@/api/supabaseClient';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Save one completed match once; abandoned matches never call this function. */
export async function recordFieldMatchStats(user, { matchId, unitsDeployed, unitsOverloaded, turns }) {
  if (!user?.id || !UUID.test(matchId || '')) return null;
  const { error } = await supabase.from('player_field_match_stats').upsert({
    user_id: user.id,
    match_id: matchId,
    units_deployed: Math.max(0, Number(unitsDeployed) || 0),
    units_overloaded: Math.max(0, Number(unitsOverloaded) || 0),
    turns: Math.max(0, Number(turns) || 0),
  }, { onConflict: 'user_id,match_id', ignoreDuplicates: true });
  if (error) throw error;
  return true;
}

/** Aggregate lifetime field data for the signed-in player. */
export async function fetchFieldStats(user) {
  if (!user?.id) return { unitsDeployed: 0, unitsOverloaded: 0, fastestGame: null, slowestGame: null };
  const { data, error } = await supabase
    .from('player_field_match_stats')
    .select('units_deployed,units_overloaded,turns')
    .eq('user_id', user.id);
  if (error) throw error;
  const rows = data || [];
  const turns = rows.map((row) => Number(row.turns) || 0).filter((value) => value > 0);
  return {
    unitsDeployed: rows.reduce((sum, row) => sum + (Number(row.units_deployed) || 0), 0),
    unitsOverloaded: rows.reduce((sum, row) => sum + (Number(row.units_overloaded) || 0), 0),
    fastestGame: turns.length ? Math.min(...turns) : null,
    slowestGame: turns.length ? Math.max(...turns) : null,
  };
}
