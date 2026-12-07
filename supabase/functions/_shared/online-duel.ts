import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';
import { CARDS, DECK_LIST } from '../../../src/game/cards.js';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

type AuthResult = { ok: true; user: any; email: string; service: any } | { ok: false; response: Response };

export async function authenticate(req: Request): Promise<AuthResult> {
  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { ok: false, response: json({ error: 'Unauthorized' }, 401) };

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) {
    console.error('Online duel environment is incomplete');
    return { ok: false, response: json({ error: 'Server configuration error' }, 500) };
  }

  const authClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const service = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user?.email) return { ok: false, response: json({ error: 'Unauthorized' }, 401) };
  return { ok: true, user: data.user, email: data.user.email.trim().toLowerCase(), service };
}

export async function readBody(req: Request) {
  try {
    const body = await req.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const DUEL_VARIANTS = ['classic', 'control'];

export function publicMatch(match: Record<string, any>) {
  return {
    id: match.id,
    code: match.code,
    status: match.status,
    mode: match.mode,
    variant: match.variant,
    players: match.players,
    scenario: match.scenario,
    map: match.map,
    host_name: match.host_name,
    guest_name: match.guest_name,
    host_ready: match.host_ready,
    guest_ready: match.guest_ready,
    turn_number: match.turn_number,
    winner_name: match.winner_email
      ? (match.winner_email.toLowerCase() === String(match.host_email).toLowerCase() ? match.host_name : match.guest_name)
      : null,
    created_at: match.created_at,
    updated_at: match.updated_at,
  };
}

export function playerState(raw: Record<string, any>, side: 'player' | 'bot') {
  const other = side === 'player' ? 'bot' : 'player';
  const hand = { ...(raw.hand || {}) };
  const deck = { ...(raw.deck || {}) };
  hand[other] = Array.isArray(hand[other]) ? Array(hand[other].length).fill(null) : [];
  deck[other] = Array.isArray(deck[other]) ? Array(deck[other].length).fill(null) : [];
  return { ...raw, hand, deck };
}

export async function loadCardCatalog(service: any) {
  const { data, error } = await service.from('card_info').select(
    'card_id,name,type,cost,amp,cap,bonus,props,text,set,effect,amount,short',
  );
  if (error) throw error;
  if (!Array.isArray(data)) return;

  data.forEach((row: any) => {
    const card: Record<string, any> = {
      id: row.card_id,
      name: row.name,
      type: row.type,
      cost: Number(row.cost) || 0,
      amp: row.amp == null ? undefined : Number(row.amp),
      cap: row.cap == null ? undefined : Number(row.cap),
      bonus: row.bonus == null ? undefined : Number(row.bonus),
      props: Array.isArray(row.props) ? row.props : [],
      text: row.text || '',
      set: row.set || 'core',
      effect: row.effect || undefined,
      amount: row.amount == null ? undefined : Number(row.amount),
      short: row.short || '',
    };
    if (typeof card.id === 'string' && card.id) {
      (CARDS as Record<string, any>)[card.id] = card;
    }
  });
}

export async function validateDeck(service: any, email: string, value: unknown) {
  if (!Array.isArray(value)) throw new Error('DECK_FORMAT_INVALID');
  const deck: [string, number][] = [];
  const seen = new Set<string>();
  let total = 0;
  const starter = new Set(DECK_LIST.map(([id]) => id));
  const { data: unlocks, error } = await service.from('card_unlocks').select('card_id').ilike('user_email', email);
  if (error) throw error;
  const unlocked = new Set((unlocks || []).map((row: any) => row.card_id));
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 2) throw new Error('DECK_FORMAT_INVALID');
    const [id, rawCount] = entry;
    const count = Number(rawCount);
    if (typeof id !== 'string' || !id || seen.has(id) || !Number.isInteger(count) || count < 1 || count > 3) {
      throw new Error('DECK_FORMAT_INVALID');
    }
    if (!(CARDS as Record<string, any>)[id]) throw new Error('DECK_CARD_UNKNOWN');
    if (!starter.has(id) && !unlocked.has(id)) throw new Error('DECK_CARD_LOCKED');
    seen.add(id);
    total += count;
    deck.push([id, count]);
  }
  if (total < 25 || total > 30) throw new Error('DECK_SIZE_INVALID');
  return deck;
}

export function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const map: Record<string, { status: number; message: string }> = {
    DECK_FORMAT_INVALID: { status: 400, message: 'The submitted deck format is invalid.' },
    DECK_CARD_UNKNOWN: { status: 400, message: 'The deck contains an unknown card.' },
    DECK_CARD_LOCKED: { status: 403, message: 'The deck contains a card this account has not unlocked.' },
    DECK_SIZE_INVALID: { status: 400, message: 'A duel deck must contain between 25 and 30 cards.' },
    MATCH_NOT_FOUND: { status: 404, message: 'Match not found.' },
    MATCH_NOT_WAITING: { status: 409, message: 'This lobby is no longer waiting for players.' },
    MATCH_NOT_ACTIVE: { status: 409, message: 'This match is not active.' },
    MATCH_MODE_UNSUPPORTED: { status: 409, message: 'Only online Classic and Control duels are supported by this backend.' },
    MATCH_PARTICIPANTS_INVALID: { status: 409, message: 'This lobby does not have two distinct human players.' },
    ONLY_HOST_CAN_START: { status: 403, message: 'Only the lobby host can start the match.' },
    PLAYERS_NOT_READY: { status: 409, message: 'Both players must be ready before starting.' },
    CALLER_NOT_PARTICIPANT: { status: 403, message: 'Only a player in this match can perform this action.' },
    CALLER_PROFILE_NOT_FOUND: { status: 403, message: 'The signed-in account does not have a player profile.' },
    INITIAL_GAME_STATE_INVALID: { status: 400, message: 'The server generated an invalid opening state.' },
    ACTION_COMMIT_INPUT_INVALID: { status: 400, message: 'The action request is invalid.' },
    MATCH_STATE_CONFLICT: { status: 409, message: 'The match changed. Refresh the board before acting.' },
    MATCH_NOT_SERVER_AUTHORITY: { status: 409, message: 'This match was not created by the trusted Supabase game engine.' },
    NEXT_GAME_STATE_INVALID: { status: 400, message: 'The server generated an invalid next state.' },
    MATCH_WINNER_INVALID: { status: 400, message: 'The game engine returned an invalid winner.' },
  };
  const found = Object.keys(map).find((key) => message.includes(key));
  const mapped = found ? map[found] : undefined;
  return mapped ? json({ error: mapped.message }, mapped.status) : null;
}

export async function getMatch(service: any, matchId: string) {
  const { data, error } = await service.from('matches').select('*').eq('id', matchId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('MATCH_NOT_FOUND');
  return data;
}
