/** Special abilities a map builder can paint onto individual Nodes. */

export const NODE_EFFECTS = [
  { id: 'power', name: 'Power Node', blurb: 'Its occupant earns +1 Voltage at the start of its turn.' },
  { id: 'relay', name: 'Relay Node', blurb: 'Scores a Control point while held.' },
  { id: 'shield', name: 'Shielded Node', blurb: 'Units deployed here arrive with Barrier.' },
  { id: 'surge', name: 'Surge Node', blurb: 'Units deployed here arrive with +1 Amperage and Capacity.' },
  { id: 'trap', name: 'Trap Node', blurb: 'A hidden trap hits the first unit to stop here for 3.' },
  { id: 'rubble', name: 'Rubble', blurb: 'The Node starts collapsed and cannot be used.' },
  { id: 'asteroid', name: 'Asteroid Field', blurb: 'A Unit that moves onto this Node takes 2 Capacity damage.' },
];

const WORMHOLE_PATTERN = /^wormhole-(\d+)$/;

export const isWormholeEffect = (id) => typeof id === 'string' && WORMHOLE_PATTERN.test(id);
export const wormholePairNumber = (id) => {
  const match = typeof id === 'string' ? id.match(WORMHOLE_PATTERN) : null;
  return match ? Number(match[1]) : null;
};
export const wormholePairIds = (nodes = {}) =>
  [...new Set(Object.values(nodes).filter(isWormholeEffect))].sort(
    (a, b) => wormholePairNumber(a) - wormholePairNumber(b)
  );
export const nextWormholePairId = (nodes = {}) => {
  const used = new Set(wormholePairIds(nodes).map(wormholePairNumber));
  let next = 1;
  while (used.has(next)) next += 1;
  return `wormhole-${next}`;
};
export const wormholeHue = (id) => {
  const number = wormholePairNumber(id) || 1;
  return Math.round(((number - 1) * 137.508 + 190) % 360);
};
export const wormholeColor = (id) => `hsl(${wormholeHue(id)} 88% 66%)`;

export const effectById = (id) => {
  const fixed = NODE_EFFECTS.find((effect) => effect.id === id);
  if (fixed) return fixed;
  if (isWormholeEffect(id)) {
    const number = wormholePairNumber(id);
    return { id, name: `Wormhole Pair ${number}`, blurb: 'Units entering either endpoint emerge from its paired endpoint.' };
  }
  return null;
};

export const EFFECT_MARK = {
  power: 'P',
  relay: 'R',
  shield: 'S',
  surge: '+',
  trap: '!',
  rubble: '\u00d7',
  asteroid: 'A',
};

export const EFFECT_STYLE = {
  power: 'border-primary/50 bg-primary/15 text-primary',
  relay: 'border-accent/50 bg-accent/15 text-accent',
  shield: 'border-mate/50 bg-mate/15 text-mate',
  surge: 'border-hazard/50 bg-hazard/15 text-hazard',
  trap: 'border-opponent/50 bg-opponent/15 text-opponent',
  rubble: 'border-white/10 bg-black/60 text-muted-foreground/70',
  asteroid: 'border-orange-400/60 bg-orange-500/20 text-orange-300',
};

export const effectMark = (id) => (isWormholeEffect(id) ? 'W' : EFFECT_MARK[id] || '');
export const effectStyle = (id) => (isWormholeEffect(id) ? '' : EFFECT_STYLE[id] || '');
