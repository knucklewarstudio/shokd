/** Colours a free-for-all seat can wear. No two seats may share one. */
export const FFA_COLORS = [
  { id: 'lime', name: 'Lime' },
  { id: 'red', name: 'Red' },
  { id: 'blue', name: 'Blue' },
  { id: 'orange', name: 'Orange' },
];

export const FFA_COLOR_IDS = FFA_COLORS.map((color) => color.id);

/** Default seat colours for an offline free-for-all. */
export function defaultColors(sides) {
  const colors = {};
  (sides || []).forEach((side, index) => {
    colors[side] = FFA_COLOR_IDS[index % FFA_COLOR_IDS.length];
  });
  return colors;
}