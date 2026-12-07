import supabase from '@/api/supabaseClient';
import { createSupabaseDecks } from './supabaseDeckCore';

export const supabaseDecks = createSupabaseDecks(supabase);

export { createSupabaseDecks, deckFromSupabaseRecord, sanitizeDeck } from './supabaseDeckCore';
