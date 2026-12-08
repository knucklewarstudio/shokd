import supabase from '@/api/supabaseClient';
import { createSupabaseOnlineMatch } from './supabaseOnlineMatchCore.js';

export const supabaseOnlineMatch = createSupabaseOnlineMatch(supabase);
export default supabaseOnlineMatch;
