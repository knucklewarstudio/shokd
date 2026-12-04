const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const TRIGGERS = ['turn_start', 'on_attack', 'on_attacked', 'on_overload'];
const EFFECTS = ['gain_voltage', 'restore_capacity', 'gain_amperage', 'reduce_amperage', 'damage'];
const TARGETS = ['self', 'attacker', 'adjacent_enemies'];

function validateMechanic({ trigger, effect, amount, target }) {
  if (!TRIGGERS.includes(trigger)) return 'Unsupported trigger.';
  if (!EFFECTS.includes(effect)) return 'Unsupported effect.';
  if (!TARGETS.includes(target)) return 'Unsupported target.';
  const allowedTargets = {
    gain_voltage: ['self'],
    restore_capacity: ['self'],
    gain_amperage: ['self'],
    reduce_amperage: ['attacker'],
    damage: ['attacker', 'adjacent_enemies'],
  };
  if (!allowedTargets[effect].includes(target)) return 'That effect cannot use the selected target.';
  if (trigger === 'turn_start' && target !== 'self') return 'Turn-start effects must target this object.';
  if (trigger === 'on_attack' && target !== 'self') return 'Attack effects must target this object.';
  if (trigger === 'on_attacked' && !['self', 'attacker'].includes(target)) {
    return 'When-attacked effects must target this object or its attacker.';
  }
  if (trigger === 'on_overload' && !['self', 'adjacent_enemies'].includes(target)) {
    return 'Overload effects must target this object or adjacent enemies.';
  }
  if (!Number.isInteger(amount) || amount < 1 || amount > 5) {
    return 'The amount must be a whole number from 1 to 5.';
  }
  if (effect === 'reduce_amperage' && trigger !== 'on_attacked') {
    return 'Reducing Amperage is only supported when this object is attacked.';
  }
  if (effect === 'damage' && !['on_attacked', 'on_overload'].includes(trigger)) {
    return 'Damage is only supported when attacked or Overloaded.';
  }
  return '';
}

const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    status: { type: 'string', enum: ['supported', 'unsupported', 'needs_clarification'] },
    trigger: { type: 'string', enum: ['', ...TRIGGERS] },
    effect: { type: 'string', enum: ['', ...EFFECTS] },
    amount: { type: 'integer' },
    target: { type: 'string', enum: ['', ...TARGETS] },
    explanation: { type: 'string' },
    clarification: { type: 'string' },
  },
  required: ['status', 'trigger', 'effect', 'amount', 'target', 'explanation', 'clarification'],
};

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await db.auth
      .me()
      .catch((error) => (error.status === 401 ? null : Promise.reject(error)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
    if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });

    const body = await req.json().catch(() => ({}));
    const rulesText = String(body.rulesText || '').trim();
    if (!rulesText) return Response.json({ error: 'Enter rules text to translate.' }, { status: 400 });
    if (rulesText.length > 1200) {
      return Response.json({ error: 'Rules text must be 1,200 characters or fewer.' }, { status: 400 });
    }

    const prompt = [
      'You are the rules translator for Shokd, a tactical grid-based card game.',
      'Translate the administrator rules text into at most ONE mechanic from the exact supported vocabulary below. You are proposing a structured mechanic, not writing code.',
      '',
      'Supported triggers:',
      '- turn_start: at the start of the owning player turn, for this object.',
      '- on_attack: whenever this object attacks.',
      '- on_attacked: whenever this object is attacked; the attacker is available as a target.',
      '- on_overload: when this object is Overloaded and about to be removed.',
      '',
      'Supported effects:',
      '- gain_voltage: add the amount of Voltage to this object owner.',
      '- restore_capacity: restore this object Capacity, up to its maximum.',
      '- gain_amperage: add temporary Amperage to this object for the current turn.',
      '- reduce_amperage: reduce the attacker Amperage for the current turn.',
      '- damage: deal the amount of Capacity damage to a target.',
      '',
      'Supported targets:',
      '- self: this object.',
      '- attacker: the object attacking this object.',
      '- adjacent_enemies: adjacent enemy Units (not Generators).',
      '',
      'Compatibility constraints:',
      '- gain_voltage, restore_capacity, and gain_amperage target self only.',
      '- reduce_amperage targets attacker only and requires on_attacked.',
      '- damage targets attacker or adjacent_enemies; it is supported only with on_attacked or on_overload.',
      '- turn_start and on_attack can only target self.',
      '- on_attacked can target self or attacker.',
      '- on_overload can target self or adjacent_enemies.',
      '- Amount must be a whole number from 1 through 5.',
      '- The current engine supports only ONE trigger/effect/target/amount per property. If the text contains multiple distinct effects, multiple triggers, conditional logic, durations other than current-turn temporary Amperage, or anything else not explicitly supported, do not approximate it. Set status to unsupported or needs_clarification.',
      '- Do not invent implied effects. Distinguish damage to an attacker from damage to adjacent enemies.',
      '- If the text is ambiguous about who acts, when it happens, or what is affected, ask for clarification.',
      '- If the text cannot be represented exactly, set status to unsupported.',
      '- For any status other than supported, set trigger, effect, and target to empty strings and amount to 1.',
      '- Keep explanation concise and explain the mapping or why it is not supported. Put a specific question in clarification only when clarification could make the rule representable.',
      '',
      'Return a supported mechanic only when the rule maps cleanly and exactly to this vocabulary.',
      '',
      'Rules text:',
      JSON.stringify(rulesText),
    ].join('\n');

    const result = await db.integrations.Core.InvokeLLM({
      response_json_schema: RESPONSE_SCHEMA,
      prompt,
    });

    const suggestion = typeof result === 'string' ? JSON.parse(result) : result;
    if (!suggestion || !['supported', 'unsupported', 'needs_clarification'].includes(suggestion.status)) {
      return Response.json({ error: 'The translator returned an invalid response. Please try again.' }, { status: 502 });
    }

    if (suggestion.status !== 'supported') {
      return Response.json({
        suggestion: {
          status: suggestion.status,
          trigger: '',
          effect: '',
          amount: 1,
          target: '',
          explanation: String(suggestion.explanation || 'This wording cannot be mapped to a supported mechanic.'),
          clarification: String(suggestion.clarification || ''),
        },
      });
    }

    const mechanic = {
      trigger: String(suggestion.trigger || ''),
      effect: String(suggestion.effect || ''),
      amount: Number(suggestion.amount),
      target: String(suggestion.target || ''),
    };
    const validationError = validateMechanic(mechanic);
    if (validationError) {
      return Response.json({
        suggestion: {
          status: 'needs_clarification',
          trigger: '',
          effect: '',
          amount: 1,
          target: '',
          explanation: "The AI proposed a mechanic that did not pass Shokd's engine validation, so it was not applied.",
          clarification: validationError,
        },
      });
    }

    return Response.json({
      suggestion: {
        status: 'supported',
        ...mechanic,
        explanation: String(suggestion.explanation || 'Mapped to a supported Shokd mechanic.'),
        clarification: '',
      },
    });
  } catch (error) {
    return Response.json({ error: String(error?.message || 'Rules translation failed.').slice(0, 400) }, { status: 500 });
  }
}
