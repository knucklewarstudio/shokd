import supabase from '@/api/supabaseClient';
import { createSupabaseProfile } from './supabaseProfileCore';

// Player profile access is scoped to auth.uid() and the matching profiles row.
// This module is intentionally separate from the active Base44 profile adapter
// until the full Supabase Auth/data cutover is approved.
export const supabaseProfile = createSupabaseProfile(supabase);

export { createSupabaseProfile, PROFILE_SELECT } from './supabaseProfileCore';
