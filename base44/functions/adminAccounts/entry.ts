import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

function rows(result) {
  return Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : [];
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name || '',
    role: user.role || 'user',
    created_date: user.created_date || null,
  };
}

function publicProfile(profile) {
  return {
    id: profile.id,
    user_email: profile.user_email,
    display_name: profile.display_name || '',
    credits: Number(profile.credits) || 0,
    games: Number(profile.games) || 0,
    wins: Number(profile.wins) || 0,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((error) =>
      error.status === 401 ? null : Promise.reject(error)
    );
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'list';

    if (action === 'list') {
      const [peopleResult, profilesResult] = await Promise.all([
        base44.asServiceRole.entities.User.list('-created_date', 500),
        base44.asServiceRole.entities.PlayerProfile.filter({}, '-created_date', 500),
      ]);
      return Response.json({
        users: rows(peopleResult).map(publicUser),
        profiles: rows(profilesResult).map(publicProfile),
      });
    }

    if (action === 'adjustCredits') {
      const email = String(body.email || '').trim().toLowerCase();
      const delta = Number(body.delta);
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return Response.json({ error: 'A valid account email is required' }, { status: 400 });
      }
      if (!Number.isSafeInteger(delta) || delta === 0 || Math.abs(delta) > 1000000) {
        return Response.json({ error: 'Credit adjustment must be a whole number between -1,000,000 and 1,000,000' }, { status: 400 });
      }

      const matchingUsers = rows(await base44.asServiceRole.entities.User.filter({ email }, '-created_date', 1));
      const target = matchingUsers[0];
      if (!target) return Response.json({ error: 'Account not found' }, { status: 404 });

      const matchingProfiles = rows(await base44.asServiceRole.entities.PlayerProfile.filter(
        { user_email: target.email },
        '-created_date',
        1
      ));
      const existing = matchingProfiles[0];
      let profile;
      if (existing) {
        const credits = Math.max(0, (Number(existing.credits) || 0) + delta);
        profile = await base44.asServiceRole.entities.PlayerProfile.update(existing.id, { credits });
      } else {
        const credits = Math.max(0, delta);
        profile = await base44.asServiceRole.entities.PlayerProfile.create({
          user_email: target.email,
          display_name: target.full_name || target.email.split('@')[0],
          credits,
        });
      }

      return Response.json({ profile: publicProfile(profile) });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    console.error('adminAccounts failed:', error);
    return Response.json({ error: error.message || 'Admin accounts request failed' }, { status: 500 });
  }
}
