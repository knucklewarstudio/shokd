const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { registerCards } from './cards';
import { behaviourOf, ensureProperties, propertyEffectOf, propertyText } from './properties';

let loading = null;
let sets = [];

export function slugify(value) {
  return (
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 14) || 'card'
  );
}

const cardNameKey = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function cardsOf(record) {
  try {
    const parsed = JSON.parse(record?.cards || '[]');
    const list = Array.isArray(parsed) ? parsed : [];
    if (slugify(record?.key) === 'tothestars') {
      if (!list.some((card) => cardNameKey(card?.name) === 'divertpower')) {
        list.push({
          slug: 'divertpower',
          name: 'Divert Power',
          type: 'Command',
          cost: 1,
          amp: 0,
          cap: 0,
          bonus: 0,
          props: [],
          text: 'Deactivate target Unit you control. Reactivate target Unit you control.',
        });
      }
      if (!list.some((card) => cardNameKey(card?.name) === 'evasivemaneuvers')) {
        list.push({
          slug: 'evasivemaneuvers',
          name: 'Evasive Maneuvers',
          type: 'Command',
          cost: 4,
          amp: 0,
          cap: 0,
          bonus: 0,
          props: [],
          effect: 'evasive',
          text: 'Target Unit cannot be attacked until the beginning of your next turn.',
        });
      }
      if (!list.some((card) => cardNameKey(card?.name) === 'zoomer')) {
        list.push({
          slug: 'zoomer',
          name: 'Zoomer',
          type: 'Unit',
          cost: 2,
          amp: 2,
          cap: 2,
          bonus: 0,
          props: ['Zoomer'],
          text: 'Can move an additional Node each turn, but must continue in a straight line.',
        });
      }
      if (!list.some((card) => cardNameKey(card?.name) === 'fullthrust')) {
        list.push({
          slug: 'fullthrust',
          name: 'Full Thrust',
          type: 'Command',
          cost: 3,
          amp: 0,
          cap: 0,
          bonus: 0,
          props: [],
          effect: 'reactivate',
          text: 'Reactivate target Unit you control.',
        });
      }
      if (!list.some((card) => cardNameKey(card?.name) === 'dismount')) {
        list.push({
          slug: 'dismount',
          name: 'Dismount',
          type: 'Command',
          cost: 2,
          amp: 0,
          cap: 0,
          bonus: 0,
          props: [],
          effect: 'dismount',
          text: 'Unpilot target Unit. Move it to an adjacent empty Node.',
        });
      }
      if (!list.some((card) => cardNameKey(card?.name) === 'lightspeed')) {
        list.push({
          slug: 'lightspeed',
          name: 'Lightspeed',
          type: 'Command',
          cost: 5,
          amp: 0,
          cap: 0,
          bonus: 0,
          props: [],
          effect: 'lightspeed',
          text: 'Move target Unit to any unoccupied Node along a clear straight line.',
        });
      }
      list.forEach((card) => {
        if (cardNameKey(card?.name) === 'evasivemaneuvers') card.effect = 'evasive';
        if (cardNameKey(card?.name) === 'fullthrust') card.effect = 'reactivate';
        if (cardNameKey(card?.name) === 'dismount') card.effect = 'dismount';
        if (cardNameKey(card?.name) === 'lightspeed') {
          card.effect = 'lightspeed';
          card.text = 'Move target Unit to any unoccupied Node along a clear straight line.';
        }
        if (cardNameKey(card?.name) === 'dismount') card.text = 'Unpilot a Unit and move it to an adjacent empty Node.';
        if (cardNameKey(card?.name) === 'zoomer') {
          card.props = Array.isArray(card.props) ? card.props : [];
          if (!card.props.includes('Zoomer')) card.props.push('Zoomer');
        }
        if (cardNameKey(card?.name) === 'fighter') {
          card.props = Array.isArray(card.props) ? card.props : [];
          if (!card.props.includes('Pilot')) card.props.push('Pilot');
        }
      });
    }
    return list;
  } catch (err) {
    return [];
  }
}

/** A set record's cards, turned into playable card definitions. */
export function defsFor(record) {
  const key = record?.key;
  if (!key) return [];
  return cardsOf(record)
    .filter((card) => card?.name)
    .map((card, index) => {
      const slug = card.slug || slugify(card.name);
      return {
      id: slugify(key) === 'tothestars' && slugify(card.name) === 'divertpower'
        ? 'tothestars_divertpower'
        : `${key}_${slug}${index ? `_${index}` : ''}`,
      name: card.name,
      type: ['Unit', 'Generator', 'Command', 'Infrastructure'].includes(card.type) ? card.type : 'Unit',
      cost: Number(card.cost) || 1,
      amp: Number(card.amp) || 0,
      cap: Number(card.cap) || 0,
      bonus: Number(card.bonus) || 0,
      effect: card.effect || (slugify(key) === 'tothestars' && slugify(card.name) === 'divertpower' ? 'divertpower' : undefined),
      amount: Number(card.amount) || 0,
      props: Array.isArray(card.props) ? card.props.filter((prop) => propertyText(prop)) : [],
      fx: Array.isArray(card.props)
        ? card.props.map((prop) => behaviourOf(prop)).filter((fx) => fx && fx !== 'none')
        : [],
      propertyEffects: Array.isArray(card.props)
        ? card.props.map((prop) => propertyEffectOf(prop)).filter(Boolean)
        : [],
      text: card.text || '',
      set: slugify(key) === 'tothestars' ? 'tothestars' : key,
      };
    });
}

export function setLabel(set) {
  if (!set || set === 'core') return 'Core';
  if (set === 'robots') return 'Robots Activate';
  if (slugify(set) === 'tothestars') return 'To the Stars';
  if (slugify(set) === 'holiday') return 'Holiday';
  return sets.find((record) => record.key === set)?.name || set;
}

/** Loads every custom set and registers its cards in the live catalogue. */
export async function ensureCardSets() {
  if (!loading) {
    loading = ensureProperties().then(() => db.entities.CardSet.filter({}, { sort: '-created_date', limit: 100 })
      .then((page) => {
        sets = page?.items || [];
        // A set that is neither on sale nor in the collector pool stays out of the live catalogue.
        sets.filter((record) => record.is_active || record.in_collector_pool).forEach((record) => registerCards(defsFor(record)));
        return sets;
      })
      .catch(() => {
        sets = [];
        return [];
      }));
  }
  return loading;
}

export function getCardSets() {
  return sets;
}

/** Set keys the admin added to the shared collector pool. */
export function collectorPoolSets() {
  return sets.filter((record) => record.in_collector_pool).map((record) => record.key);
}

/** Shop crates for every active custom set. */
export function customPacks() {
  return sets
    .filter((record) => record.is_active)
    .map((record) => ({
      id: `set:${record.key}`,
      name: `${record.name} crate`,
      cost: record.crate_cost || 250,
      pulls: record.crate_pulls || 1,
      set: record.key,
      blurb: record.blurb || `One machine from the ${record.name} set.`,
    }));
}

export function refreshCardSets() {
  loading = null;
  return ensureCardSets();
}