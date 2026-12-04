const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const TYPES = ['Unit', 'Generator', 'Command', 'Infrastructure'];
const nameKey = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth.me().catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admins only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const setKey = String(body.setKey || '').trim();
    const cardName = String(body.cardName || '').trim();
    const propertyName = String(body.propertyName || '').trim();
    if (!setKey || !cardName || !propertyName) {
      return Response.json({ error: 'setKey, cardName and propertyName are required' }, { status: 400 });
    }

    const propertyPage = await db.entities.CardProperty.filter({}, { limit: 200 });
    const property = (propertyPage?.items || []).find((row) => nameKey(row.name) === nameKey(propertyName));
    if (!property) return Response.json({ error: `No property named ${propertyName}` }, { status: 404 });
    if (property.is_active === false) {
      return Response.json({ error: `${property.name} is switched off` }, { status: 400 });
    }

    const setPage = await db.entities.CardSet.filter({}, { limit: 100 });
    const set = (setPage?.items || []).find(
      (row) => nameKey(row.key) === nameKey(setKey) || nameKey(row.name) === nameKey(setKey)
    );
    if (!set) return Response.json({ error: `No card set named ${setKey}` }, { status: 404 });

    let cards = [];
    try {
      const parsed = JSON.parse(set.cards || '[]');
      cards = Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      cards = [];
    }

    const index = cards.findIndex((card) => nameKey(card?.name) === nameKey(cardName));
    let created = false;

    if (index === -1) {
      const type = TYPES.includes(body.type) ? body.type : 'Unit';
      const cost = Math.max(1, Math.min(12, Number(body.cost) || 1));
      const amp = ['Unit', 'Infrastructure'].includes(type) ? Math.max(0, Math.min(12, Number(body.amp) || 0)) : 0;
      const cap = type === 'Generator' ? 0 : Math.max(0, Math.min(20, Number(body.cap) || 0));
      const bonus = type === 'Generator' ? Math.max(1, Math.min(5, Number(body.bonus) || 1)) : 0;
      cards.push({
        slug: nameKey(cardName).slice(0, 14) || 'card',
        name: cardName,
        type,
        cost,
        amp,
        cap,
        bonus,
        props: [property.name],
        text: String(body.text || property.text || '').slice(0, 400),
      });
      created = true;
    } else {
      const card = cards[index];
      card.props = Array.isArray(card.props) ? card.props : [];
      if (!card.props.some((prop) => nameKey(prop) === nameKey(property.name))) card.props.push(property.name);
    }

    const card = cards[index === -1 ? cards.length - 1 : index];
    await db.entities.CardSet.update(set.id, { cards: JSON.stringify(cards) });

    return Response.json({
      ok: true,
      set: set.name,
      set_key: set.key,
      set_live: !!(set.is_active || set.in_collector_pool),
      card: card.name,
      created,
      props: card.props,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}