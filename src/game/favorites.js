import supabase from '@/api/supabaseClient';

export async function recordMatchUsage(user, { matchId, deckCards, cardCounts, mode }) {
  if (!user?.id || !matchId) return null;
  const { error } = await supabase.from('player_match_usage').upsert({ user_id: user.id, match_id: matchId, deck_cards: deckCards || [], card_counts: cardCounts || {}, mode: mode || 'solo' }, { onConflict: 'user_id,match_id', ignoreDuplicates: true });
  if (error) throw error;
  return true;
}

export async function getPlayerUsage(user) {
  if (!user?.id) return [];
  const { data, error } = await supabase.from('player_match_usage').select('match_id,deck_cards,card_counts,mode,created_at').eq('user_id', user.id);
  if (error) throw error;
  return data || [];
}
