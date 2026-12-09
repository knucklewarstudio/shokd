import supabase from '@/api/supabaseClient';

/** Read the signed-in player's explicit favorite selections. */
export async function getPlayerFavorites(user) {
  if (!user?.id) return { favorite_deck_id: null, favorite_card_id: null };
  const { data, error } = await supabase
    .from('player_favorites')
    .select('favorite_deck_id,favorite_card_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw error;
  return data || { favorite_deck_id: null, favorite_card_id: null };
}

async function saveFavoriteField(user, field, value) {
  if (!user?.id) throw new Error('Sign in to save favorites.');
  const { data: existing, error: readError } = await supabase
    .from('player_favorites')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (readError) throw readError;

  const query = existing
    ? supabase.from('player_favorites').update({ [field]: value }).eq('user_id', user.id)
    : supabase.from('player_favorites').insert({ user_id: user.id, [field]: value });
  const { error } = await query;
  if (error) throw error;
}

export function setFavoriteDeck(user, deckId) {
  return saveFavoriteField(user, 'favorite_deck_id', deckId || null);
}

export function setFavoriteCard(user, cardId) {
  return saveFavoriteField(user, 'favorite_card_id', cardId || null);
}
