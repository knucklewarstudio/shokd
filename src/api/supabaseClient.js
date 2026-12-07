import { createClient } from '@supabase/supabase-js';

// These are public client credentials. Never place the service-role key in the
// browser bundle; privileged operations belong in authenticated Edge Functions.
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://jquwwqggroxoluyexcuh.supabase.co';
export const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_HcdHCzLGmFcxgESHqWyMig_1CC7zXZS';

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Supabase client configuration is missing.');
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

export default supabase;
