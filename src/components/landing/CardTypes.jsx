const TYPES = [
  {
    type: 'Unit',
    body: 'Placed on the Grid, moves to any adjacent Node once per turn, and fights with Amperage and Capacity.',
    examples: 'Livewire, Arc Warden, Shock Trooper',
  },
  {
    type: 'Generator',
    body: 'Sits on a Node you already occupy and pays out extra Voltage every turn. One Generator per Node.',
    examples: 'Dynamo, Arc Furnace',
  },
  {
    type: 'Command',
    body: 'A one-shot action taken at any point in your turn to bend the Grid — damage, buffs, or outright erasure.',
    examples: 'Ground Fault, Overclock, Node Collapse',
  },
  {
    type: 'Infrastructure',
    body: 'Immobile and permanent. Acts once per turn, then deactivates until your next turn begins.',
    examples: 'Tesla Coil',
  },
];

export default function CardTypes() {
  return (
    <div>
      <span className="bc-tag">Cards</span>
      <h2 className="bc-disp bc-h2">Four ways to touch the Grid.</h2>
      <div className="bc-cards">
        {TYPES.map((item) => (
          <div key={item.type} className="bc-card bc-m">
            <div className="bc-mono">{item.examples.split(',').length} in deck</div>
            <h3 className="bc-disp">{item.type}</h3>
            <p>{item.body}</p>
            <p className="bc-ex">{item.examples}</p>
          </div>
        ))}
      </div>
    </div>
  );
}