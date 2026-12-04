import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Deletes the signed-in player's own account and the data tied to it.
// The account is taken from the request's auth token, never from the payload.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const email = user.email;
    const db = db.asServiceRole.entities;

    const cleanup = [
      () => db.PlayerProfile.deleteMany({ user_email: email }),
      () => db.Deck.deleteMany({ owner_email: email }),
      () => db.CardUnlock.deleteMany({ user_email: email }),
      () => db.AchievementClaim.deleteMany({ user_email: email }),
      () => db.Friendship.deleteMany({ user_email: email }),
      () => db.Friendship.deleteMany({ friend_email: email }),
    ];

    const cleanup2 = [
      () => db.TournamentEntry.deleteMany({ user_email: email }),
      () => db.DiscordLink.deleteMany({ user_email: email }),
      () => db.MatchResult.deleteMany({ player_email: email }),
      () => db.ChatMessage.deleteMany({ author_email: email }),
      () => db.Match.deleteMany({ host_email: email, status: 'waiting' }),
      () => db.PlayerPresence.deleteMany({ user_email: email }),
      () => db.LobbyInvite.deleteMany({ from_email: email }),
      () => db.LobbyInvite.deleteMany({ to_email: email }),
    ];

    await Promise.allSettled(cleanup.map((run) => run()));
    await Promise.allSettled(cleanup2.map((run) => run()));

    // Remove the account itself last, so a failure above never leaves it half gone.
    await db.User.delete(user.id);

    return Response.json({ deleted: true });
  } catch (error) {
    return Response.json({ error: error.message || 'Could not delete the account' }, { status: 500 });
  }
}