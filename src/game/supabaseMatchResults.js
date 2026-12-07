import supabase from '@/api/supabaseClient';
import { createSupabaseMatchResults } from './supabaseMatchResultsCore';

// This service is intentionally not wired into the active Base44 game flow.
// The Edge Function derives the caller UUID from a verified Supabase JWT and
// derives the winner, seats, and result values from the server-owned match row.
export const supabaseMatchResults = createSupabaseMatchResults(supabase);

export { createSupabaseMatchResults } from './supabaseMatchResultsCore';
