/** Map reference shared by the Discord bot: the built-in Grids and the special tiles a map can carry. */

export const NODE_EFFECTS = {
  power: { name: 'Power Node', mark: 'P', blurb: 'Its occupant earns +1 Voltage at the start of its turn.' },
  relay: { name: 'Relay Node', mark: 'R', blurb: 'Scores a Control point while held.' },
  shield: { name: 'Shielded Node', mark: 'S', blurb: 'Units deployed here arrive with Barrier.' },
  surge: { name: 'Surge Node', mark: '+', blurb: 'Units deployed here arrive with +1 Amperage and Capacity.' },
  trap: { name: 'Trap Node', mark: '!', blurb: 'A hidden trap hits the first unit to stop here for 3.' },
  rubble: { name: 'Rubble', mark: '\u00d7', blurb: 'The Node starts collapsed and cannot be used.' },
};

/** Maps that ship with the game. Their board size is picked at match start. */
export const BUILTIN_MAPS = [
  { key: 'open', name: 'Open Grid', blurb: 'Clean Nodes, nothing buried.', size: 0, spawns: [], nodes: [] },
  { key: 'killbox', name: 'Killbox', blurb: 'Hidden traps wait in the interior.', size: 0, spawns: [], nodes: [] },
];

export function parseJsonList(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

/** A stored GameMap record in the shape the readout needs. */
export function normalizeMap(record) {
  return {
    key: record.key,
    name: record.name || record.key,
    blurb: record.blurb || '',
    size: Number(record.size) || 9,
    spawns: parseJsonList(record.spawns).filter(
      (spot) => Number.isInteger(spot?.row) && Number.isInteger(spot?.col)
    ),
    nodes: parseJsonList(record.nodes).filter(
      (node) => NODE_EFFECTS[node?.effect] && Number.isInteger(node?.row) && Number.isInteger(node?.col)
    ),
  };
}

function gridLines(map, size) {
  const marks = new Map();
  map.spawns.forEach((spot) => marks.set(`${spot.row},${spot.col}`, 'o'));
  map.nodes.forEach((node) => marks.set(`${node.row},${node.col}`, NODE_EFFECTS[node.effect].mark));
  const lines = [];
  for (let row = 0; row < size; row += 1) {
    const cells = [];
    for (let col = 0; col < size; col += 1) cells.push(marks.get(`${row},${col}`) || '\u00b7');
    lines.push(cells.join(' '));
  }
  return lines.join('\n');
}

/** One map, written out the way /map shows it. */
export function mapBlock(map) {
  const size = Number(map.size) || 0;
  const lines = [`**${map.name}** \u00b7 ${size ? `${size}\u00d7${size} Grid` : 'Board sized at match start'}`];
  if (map.blurb) lines.push(`> ${map.blurb}`);
  lines.push('');

  const grouped = new Map();
  (map.nodes || []).forEach((node) => {
    const entry = grouped.get(node.effect) || [];
    entry.push(`(${node.row + 1},${node.col + 1})`);
    grouped.set(node.effect, entry);
  });

  if (map.key === 'killbox') {
    lines.push('**Special tiles**');
    lines.push(`**Trap Node** \u00b7 buried when the match starts`);
    lines.push(`-# ${NODE_EFFECTS.trap.blurb}`);
    lines.push('At least 4 traps, scaled to the Grid (7 on a 9\u00d79), never within 2 Nodes of a Home Base.');
  } else if (!grouped.size) {
    lines.push('**Special tiles**');
    lines.push('None \u2014 a clean Grid of plain Nodes.');
  } else {
    lines.push('**Special tiles**');
    grouped.forEach((spots, effect) => {
      const shown = spots.slice(0, 10).join(' ');
      lines.push(`**${NODE_EFFECTS[effect].name}** \u00d7${spots.length} \u00b7 ${shown}${spots.length > 10 ? ' \u2026' : ''}`);
      lines.push(`-# ${NODE_EFFECTS[effect].blurb}`);
    });

    const boardSize = size || 9;
    if (size && boardSize <= 11) {
      lines.push('', '```', gridLines({ nodes: map.nodes, spawns: map.spawns || [] }, boardSize), '```');
      lines.push(
        `-# ${Object.values(NODE_EFFECTS)
          .map((effect) => `${effect.mark} ${effect.name}`)
          .join(' \u00b7 ')} \u00b7 o Home Base`
      );
    }
  }

  if (map.spawns?.length) lines.push(`**Home Bases** \u00b7 ${map.spawns.length} preset spawn Nodes`);
  return lines.join('\n');
}