import { allProperties } from '@/game/properties';

const ORDER = [
  'Shockwave',
  'Conductor',
  'Surge',
  'Power Trip',
  'Short Circuiting',
  'Insulated',
  'Grounded',
  'Parallel Circuits',
  'Regenerate',
  'Fuse',
  'Capacitor',
  'Supercharge',
  'Overloaded',
  'Overloading a Node',
  'Activation',
];

export default function PropertyGlossary() {
  const properties = allProperties();
  const names = [
    ...ORDER.filter((name) => properties.some((entry) => entry.name === name)),
    ...properties.filter((entry) => !ORDER.includes(entry.name)).map((entry) => entry.name),
  ];

  return (
    <div>
      <span className="bc-tag bc-tag-l">Property glossary</span>
      <h2 className="bc-disp bc-h2">The rules that break the rules.</h2>
      <dl className="bc-gl">
        {names.map((name) => (
          <div key={name}>
            <dt className="bc-disp">{name}</dt>
            <dd>{properties.find((entry) => entry.name === name)?.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}