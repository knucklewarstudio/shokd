const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };


import { PROPERTY_TEXT } from './cards';

export const ENGINE_BEHAVIOURS = [
  'Shockwave', 'Conductor', 'Surge', 'Power Trip', 'Short Circuiting',
  'Insulated', 'Parallel Circuits', 'Regenerate', 'Fuse', 'Grounded',
  'Barrier', 'Static', 'Volatile', 'Leech', 'Capacitor', 'Mothership', 'Zoomer',
];

export const PROPERTY_TRIGGERS = [
  { value: 'turn_start', label: 'At the start of your turn' },
  { value: 'on_attack', label: 'Whenever this object attacks' },
  { value: 'on_attacked', label: 'Whenever this object is attacked' },
  { value: 'on_overload', label: 'When this object is Overloaded' },
];

export const PROPERTY_EFFECTS = [
  { value: 'gain_voltage', label: 'Gain Voltage', targets: ['self'] },
  { value: 'restore_capacity', label: 'Restore Capacity', targets: ['self'] },
  { value: 'gain_amperage', label: 'Gain temporary Amperage', targets: ['self'] },
  { value: 'reduce_amperage', label: 'Reduce attacker Amperage', targets: ['attacker'] },
  { value: 'damage', label: 'Deal damage', targets: ['attacker', 'adjacent_enemies'] },
];

export const PROPERTY_TARGETS = [
  { value: 'self', label: 'This object' },
  { value: 'attacker', label: 'The attacking object' },
  { value: 'adjacent_enemies', label: 'Adjacent enemy objects' },
];

export function validatePropertyMechanic({ trigger, effect, amount, target }) {
  if (!trigger || !effect || !target) return 'Choose a trigger, effect, and target.';
  if (!PROPERTY_TRIGGERS.some((entry) => entry.value === trigger)) return 'Unsupported trigger.';
  const definition = PROPERTY_EFFECTS.find((entry) => entry.value === effect);
  if (!definition) return 'Unsupported effect.';
  if (!definition.targets.includes(target)) return 'That effect cannot use the selected target.';
  if (trigger === 'turn_start' && target !== 'self') return 'Turn-start effects must target this object.';
  if (trigger === 'on_attack' && target !== 'self') return 'Attack effects must target this object.';
  if (trigger === 'on_attacked' && !['self', 'attacker'].includes(target)) return 'When-attacked effects must target this object or its attacker.';
  if (trigger === 'on_overload' && !['self', 'adjacent_enemies'].includes(target)) return 'Overload effects must target this object or adjacent enemies.';
  const n = Number(amount);
  if (!Number.isInteger(n) || n < 1 || n > 5) return 'Amount must be a whole number from 1 to 5.';
  if (effect === 'reduce_amperage' && trigger !== 'on_attacked') return 'Reducing Amperage is only supported when this object is attacked.';
  if (effect === 'damage' && trigger !== 'on_attacked' && trigger !== 'on_overload') return 'Damage is only supported when attacked or Overloaded.';
  return '';
}

/** Conservative rules-text parser: only emits mechanics the engine can execute. */
export function suggestMechanicFromText(text) {
  const source = String(text || '').trim();
  if (!source) return null;
  let trigger = '';
  if (/at the start of your turn|at start of your turn/i.test(source)) trigger = 'turn_start';
  else if (/when(?:ever)?\s+(?:this\s+)?(?:unit|object)\s+is\s+attacked/i.test(source)) trigger = 'on_attacked';
  else if (/when(?:ever)?\s+(?:this\s+)?(?:unit|object)\s+attacks?/i.test(source)) trigger = 'on_attack';
  else if (/when(?:ever)?\s+(?:this\s+)?(?:unit|object)\s+is\s+overloaded|when(?:ever)?\s+overloaded/i.test(source)) trigger = 'on_overload';
  if (!trigger) return null;

  let effect = '';
  let target = '';
  let match = null;
  if (trigger === 'turn_start' && (match = source.match(/(?:restores?|restore|regains?|regain)\s+(\d+)\s+capacity/i))) {
    effect = 'restore_capacity'; target = 'self';
  } else if (trigger === 'on_attacked' && (match = source.match(/(?:attacker|attacking object)[^.!?]{0,50}?(?:loses?|lose)\s+(\d+)\s+amperage/i))) {
    effect = 'reduce_amperage'; target = 'attacker';
  } else if (trigger === 'on_attacked' && (match = source.match(/(?:deals?|deal)\s+(\d+)\s+damage[^.!?]{0,60}(?:attacker|attacking object)/i))) {
    effect = 'damage'; target = 'attacker';
  } else if (trigger === 'on_overload' && (match = source.match(/(?:deals?|deal)\s+(\d+)\s+damage[^.!?]{0,80}adjacent enemy/i))) {
    effect = 'damage'; target = 'adjacent_enemies';
  } else if ((trigger === 'turn_start' || trigger === 'on_attack' || trigger === 'on_attacked' || trigger === 'on_overload') &&
    (match = source.match(/(?:gains?|gain)\s+(\d+)\s+voltage/i))) {
    effect = 'gain_voltage'; target = 'self';
  } else if ((trigger === 'turn_start' || trigger === 'on_attack') &&
    (match = source.match(/(?:gains?|gain)\s+(\d+)\s+amperage/i))) {
    effect = 'gain_amperage'; target = 'self';
  }
  if (!effect || !match) return null;
  const suggestion = { trigger, effect, amount: Number(match[1]), target };
  return validatePropertyMechanic(suggestion) ? null : suggestion;
}

const BUILTIN = Object.keys(PROPERTY_TEXT).map((name) => ({
  name,
  text: PROPERTY_TEXT[name],
  behaviour: ENGINE_BEHAVIOURS.includes(name) ? name : 'none',
  custom: false,
}));

let customs = [];
let loading = null;

export function allProperties() {
  return [...BUILTIN, ...customs];
}

export function propertyText(name) {
  const found = [...allProperties()].reverse().find((entry) => entry.name === name);
  return found ? found.text : '';
}

export function behaviourOf(name) {
  const found = [...allProperties()].reverse().find((entry) => entry.name === name);
  return found ? found.behaviour || 'none' : 'none';
}

export function propertyEffectOf(name) {
  const found = [...customs].reverse().find((entry) => entry.name === name);
  if (!found?.trigger || !found?.effect || !found?.target) return null;
  return {
    name: found.name,
    trigger: found.trigger,
    effect: found.effect,
    amount: Number(found.amount) || 1,
    target: found.target,
  };
}

export function customProperties() {
  return customs;
}

export async function ensureProperties() {
  if (!loading) {
    loading = db.entities.CardProperty.filter({}, { sort: 'created_date', limit: 200 })
      .then((page) => {
        const rows = page?.items || [];
        customs = rows
          .filter((row) => row.name && row.is_active !== false)
          .map((row) => ({
            name: row.name,
            text: row.text || '',
            behaviour: row.behaviour || 'none',
            trigger: row.trigger || '',
            effect: row.effect || '',
            amount: Number(row.amount) || 1,
            target: row.target || '',
            custom: true,
          }));
        return customs;
      })
      .catch(() => {
        customs = [];
        return [];
      });
  }
  return loading;
}

export function refreshProperties() {
  loading = null;
  return ensureProperties();
}
