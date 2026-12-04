const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/** Keeps the CardInfo rows (used by the Discord bot) in step with the app's catalogue. */
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { cards } = await req.json().catch(() => ({}));
    if (!Array.isArray(cards) || !cards.length) {
      return Response.json({ error: 'cards is required' }, { status: 400 });
    }
    if (cards.length > 500) return Response.json({ error: 'Too many cards' }, { status: 400 });

    const clean = cards
      .filter((card) => card && card.id && card.name)
      .map((card) => ({
        card_id: String(card.id),
        name: String(card.name),
        type: String(card.type || 'Unit'),
        cost: Number(card.cost) || 0,
        amp: card.amp === null || card.amp === undefined ? null : Number(card.amp),
        cap: card.cap === null || card.cap === undefined ? null : Number(card.cap),
        bonus: card.bonus === null || card.bonus === undefined ? null : Number(card.bonus),
        props: Array.isArray(card.props) ? card.props.map(String) : [],
        text: String(card.text || ''),
        set: String(card.set || 'core'),
        effect: card.effect ? String(card.effect) : null,
        amount: card.amount === null || card.amount === undefined ? null : Number(card.amount),
        short: card.short ? String(card.short) : null,
      }));

    if (!clean.length) return Response.json({ error: 'No usable cards' }, { status: 400 });

    const { items: existing } = await db.asServiceRole.entities.CardInfo.filter(
      {},
      { limit: 500 }
    );
    const byCardId = new Map((existing || []).map((row) => [row.card_id, row]));

    const toCreate = [];
    const toUpdate = [];
    for (const card of clean) {
      const current = byCardId.get(card.card_id);
      if (current) toUpdate.push({ id: current.id, ...card });
      else toCreate.push(card);
    }

    if (toCreate.length) await db.asServiceRole.entities.CardInfo.bulkCreate(toCreate);
    if (toUpdate.length) await db.asServiceRole.entities.CardInfo.bulkUpdate(toUpdate);

    return Response.json({ synced: clean.length, created: toCreate.length, updated: toUpdate.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}