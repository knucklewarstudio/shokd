import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function publicUser(user: any, profile: any) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.user_metadata?.full_name || profile?.display_name || '',
    role: profile?.role || 'user',
    created_date: user.created_at || null,
  };
}

function publicProfile(profile: any) {
  return {
    id: profile.id,
    user_email: profile.email,
    display_name: profile.display_name || '',
    credits: Number(profile.credits) || 0,
    games: Number(profile.games) || 0,
    wins: Number(profile.wins) || 0,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authorization = req.headers.get('Authorization');
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: 'Unauthorized' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('Supabase function environment is incomplete');
    return json({ error: 'Server configuration error' }, 500);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'Unauthorized' }, 401);

  const { data: callerProfile, error: callerError } = await serviceClient
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (callerError) {
    console.error('Admin role lookup failed:', callerError);
    return json({ error: 'Could not verify administrator access' }, 500);
  }
  if (callerProfile?.role !== 'admin') return json({ error: 'Admins only' }, 403);

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'A valid JSON request body is required' }, 400);
  }

  const action = body?.action || 'list';

  if (action === 'list') {
    const perPage = 1000;
    const users: any[] = [];
    for (let page = 1; page <= 100; page += 1) {
      const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage });
      if (error) {
        console.error('Admin user listing failed:', error);
        return json({ error: 'Could not load accounts' }, 500);
      }
      users.push(...data.users);
      if (data.users.length < perPage) break;
    }

    const profiles: any[] = [];
    for (let offset = 0; offset < users.length; offset += 500) {
      const ids = users.slice(offset, offset + 500).map((user) => user.id);
      if (!ids.length) continue;
      const { data, error } = await serviceClient
        .from('profiles')
        .select('id,email,display_name,role,games,wins,credits')
        .in('id', ids);
      if (error) {
        console.error('Admin profile listing failed:', error);
        return json({ error: 'Could not load player profiles' }, 500);
      }
      profiles.push(...(data || []));
    }

    const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
    return json({
      users: users.map((user) => publicUser(user, profilesById.get(user.id))),
      profiles: profiles.map(publicProfile),
    });
  }

  if (action === 'sendMagicLink') {
    const email = String(body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
      return json({ error: 'A valid account email is required' }, 400);
    }

    let targetUser: any = null;
    for (let page = 1; page <= 100; page += 1) {
      const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) {
        console.error('Magic-link account lookup failed:', error);
        return json({ error: 'Could not verify the target account' }, 500);
      }
      targetUser = data.users.find((user) => user.email?.toLowerCase() === email) || null;
      if (targetUser || data.users.length < 1000) break;
    }
    if (!targetUser) return json({ error: 'No existing Supabase account was found for that email' }, 404);

    // The request originates on the admin device but the link is opened on the
    // tester's device. Use an isolated implicit-flow client so no PKCE verifier
    // is tied to the admin's browser storage.
    const emailClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, flowType: 'implicit' },
    });
    const emailRedirectTo = Deno.env.get('SHOKD_AUTH_REDIRECT_URL')
      || 'https://knucklewarstudio.github.io/shokd/auth/callback';
    const { error: sendError } = await emailClient.auth.signInWithOtp({
      email: targetUser.email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo,
      },
    });
    if (sendError) {
      console.error('Admin magic-link send failed:', sendError.message);
      return json({ error: 'Supabase could not send the magic-link email. Check SMTP configuration or rate limits.' }, 502);
    }

    return json({ sent: true, email: targetUser.email });
  }

  if (action === 'adjustCredits') {
    const email = String(body?.email || '').trim().toLowerCase();
    const delta = Number(body?.delta);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'A valid account email is required' }, 400);
    }
    if (!Number.isSafeInteger(delta) || delta === 0 || Math.abs(delta) > 1000000) {
      return json({
        error: 'Credit adjustment must be a whole number between -1,000,000 and 1,000,000',
      }, 400);
    }

    let targetUser: any = null;
    for (let page = 1; page <= 100; page += 1) {
      const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) {
        console.error('Target account lookup failed:', error);
        return json({ error: 'Could not locate account' }, 500);
      }
      targetUser = data.users.find((user) => user.email?.toLowerCase() === email) || null;
      if (targetUser || data.users.length < 1000) break;
    }
    if (!targetUser) return json({ error: 'Account not found' }, 404);

    const { data: profile, error: adjustmentError } = await serviceClient.rpc(
      'admin_adjust_credits',
      { target_user_id: targetUser.id, credit_delta: delta },
    );
    if (adjustmentError) {
      console.error('Credit adjustment failed:', adjustmentError);
      const status = adjustmentError.code === 'P0002' ? 404 : 400;
      return json({ error: status === 404 ? 'Account profile not found' : 'Could not adjust credits' }, status);
    }

    return json({ profile: publicProfile(profile) });
  }

  return json({ error: 'Unknown action' }, 400);
});
