import supabase from '@/api/supabaseClient';
import { createSupabaseOnlineDuel } from './supabaseOnlineDuelCore.js';

export const supabaseOnlineDuel = createSupabaseOnlineDuel(supabase);
export default supabaseOnlineDuel;
