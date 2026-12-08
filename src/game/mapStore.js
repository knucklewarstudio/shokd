import { effectById } from './mapEffects.js';

/** The two maps that ship with the game. Custom maps are added by the admin panel. */
export const BUILTIN_MAPS = [
  { id: 'open', name: 'Open Grid', blurb: 'Clean Nodes, nothing buried.', size: 0, spawns: [], nodes: {} },
  { id: 'killbox', name: 'Killbox', blurb: 'Hidden traps wait in the interior.', size: 0, spawns: [], nodes: {} },
];

let custom = [];

export function setCustomMaps(list) {
  custom = list.filter((map) => map?.id);
}

export function customMaps() {
  return custom;
}

export function allMaps() {
  return [...BUILTIN_MAPS, ...custom];
}

export function mapById(id) {
  return allMaps().find((map) => map.id === id) || BUILTIN_MAPS[0];
}

export function parseCells(raw) {
  try {
    const parsed = Array.isArray(raw) ? raw : JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

/** A stored map record, turned into the shape the engine reads. */
export function mapFromRecord(record) {
  if (!record?.key) return null;
  const nodes = {};
  parseCells(record.nodes).forEach((node) => {
    if (effectById(node?.effect)) nodes[`${node.row},${node.col}`] = node.effect;
  });
  return {
    id: record.key,
    name: record.name || record.key,
    blurb: record.blurb || '',
    rows: Number(record.rows) || Number(record.size) || 9,
    cols: Number(record.cols) || Number(record.size) || 9,
    size: Number(record.size) || (Number(record.rows) === Number(record.cols) ? Number(record.rows) : 9),
    spawns: parseCells(record.spawns).filter(
      (spot) => Number.isInteger(spot?.row) && Number.isInteger(spot?.col)
    ),
    nodes,
    active: record.is_active !== false,
  };
}
