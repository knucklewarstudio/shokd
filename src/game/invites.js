const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


/** The lobby this player is hosting and still waiting for players. */
export async function findMyWaitingLobby(user) {
  if (!user?.email) return null;
  const page = await db.entities.Match.filter(
    { host_email: user.email, status: 'waiting' },
    { sort: '-created_date', limit: 1 }
  );
  return page.items?.[0] || null;
}

export async function inviteFriend({ user, friendEmail, match }) {
  if (!user?.email || !friendEmail || !match?.code) return null;
  return db.entities.LobbyInvite.create({
    from_email: user.email,
    from_name: user.full_name || user.email.split('@')[0],
    to_email: friendEmail,
    match_id: match.id,
    match_code: match.code,
    status: 'pending',
  });
}

export async function loadIncomingInvites(user) {
  if (!user?.email) return [];
  const page = await db.entities.LobbyInvite.filter(
    { to_email: user.email, status: 'pending' },
    { sort: '-created_date', limit: 20 }
  );
  return page.items || [];
}

/** Friends already invited to one lobby, so the invite button can show as sent. */
export async function loadInvitedEmails(user, matchId) {
  if (!user?.email || !matchId) return [];
  const page = await db.entities.LobbyInvite.filter(
    { from_email: user.email, match_id: matchId, status: 'pending' },
    { limit: 50 }
  );
  return (page.items || []).map((row) => row.to_email);
}

export async function setInviteStatus(invite, status) {
  if (!invite?.id) return null;
  return db.entities.LobbyInvite.update(invite.id, { status });
}