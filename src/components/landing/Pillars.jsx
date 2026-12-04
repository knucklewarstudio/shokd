const PILLARS = [
  {
    number: '01',
    title: 'Voltage',
    body: 'The action currency. At the start of your turn you gain 1 Voltage for every Node you occupy, plus 1 from your Home Base and whatever your Generators produce.',
  },
  {
    number: '02',
    title: 'Amperage & Capacity',
    body: 'Every Unit deals its Amperage when it attacks and survives until its Capacity drops below 1. No dice, no draws — only what is on the Grid.',
  },
  {
    number: '03',
    title: 'Home Base',
    body: 'Each edge holds a Home Base on its fifth Node. Break through the enemy line and shut theirs down to take the match.',
  },
];

export default function Pillars() {
  return (
    <div>
      <span className="bc-tag">Foundations</span>
      <h2 className="bc-disp bc-h2">Three things decide every match.</h2>
      <div className="bc-cards">
        {PILLARS.map((pillar) => (
          <div key={pillar.number} className="bc-card">
            <div className="bc-mono">{pillar.number}</div>
            <h3 className="bc-disp">{pillar.title}</h3>
            <p>{pillar.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}