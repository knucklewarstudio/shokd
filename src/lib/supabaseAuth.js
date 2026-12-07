import supabase from '@/api/supabaseClient';
import { createSupabaseAuth } from './supabaseAuthCore';

// Centralized Supabase Auth API. UI components should depend on this module,
// not on Base44 SDK auth methods or raw Supabase calls scattered across pages.
export const supabaseAuth = createSupabaseAuth(supabase);

export { createSupabaseAuth, validateUsername, USERNAME_PATTERN } from './supabaseAuthCore';
