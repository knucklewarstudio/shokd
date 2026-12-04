import { CARD_LIBRARY, PROPERTY_TEXT } from '@/game/cards';

const CORE = [
  ['The Grid', 'A 9\u00d79 array of Nodes \u2014 13\u00d713 in 2v2, where all four sides share one board. Each edge holds a Home Base. An occupied Node counts once, no matter how many objects sit on it.'],
  ['Voltage', 'At the start of your turn you gain 1 Voltage per Node you occupy, plus 1 from your Home Base, plus your Generators. Voltage pays for everything.'],
  ['Units', 'Each Unit has Amperage (damage it deals) and Capacity (damage it survives). A Unit may move to one adjacent Node and attack once per turn.'],
  ['Home Base', 'Home Bases hold 18 Capacity, unless the scenario sets another number. Get Units adjacent to an enemy Home Base and attack it until it reaches 0 to win.'],
  ['Local duel', 'Two players share one device and one deck. Player 1 defends the bottom Home Base, Player 2 the top. Only the active player\u2019s hand is shown \u2014 end your turn and pass the device.'],
  ['2v2 teams', 'Four sides, two teams. You and your Ally hold the two bottom Home Bases, two opponents hold the top ones, and turns alternate Lime, Rose, Lime, Rose. Each side keeps its own Voltage, hand and deck. A team is out when both of its Home Bases are dark.'],
  ['Bot difficulty', 'Recruit plays loose and skips Commands. Standard trades, uses Commands and develops a line. Overclocked supercharges its breakers before every swing and hunts your Home Base hard.'],
];

const GLOSSARY = ['Activation', 'Overloaded', 'Overloading a Node', 'Supercharge'];

export default function RulesDialog({ onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-border/70 bg-[#080A0D] sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.3em] text-primary/80">Shokd Classic</p>
            <h2 className="mt-1 font-display text-lg font-medium tracking-tight">Rules of the Grid</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Close
          </button>
        </div>

        <div className="selectable scrollbar-thin scroll-contain overflow-y-auto px-5 py-5">
          <section>
            <h3 className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">Core loop</h3>
            <dl className="mt-3 space-y-3">
              {CORE.map(([term, body]) => (
                <div key={term} className="rounded-lg border border-border/50 bg-card/40 px-3.5 py-3">
                  <dt className="font-heading text-[12.5px] font-medium tracking-tight">{term}</dt>
                  <dd className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{body}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-6">
            <h3 className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">Concepts</h3>
            <div className="mt-3 space-y-3">
              {GLOSSARY.map((term) => (
                <div key={term}>
                  <p className="font-heading text-[12.5px] font-medium tracking-tight">{term}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{PROPERTY_TEXT[term]}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-6">
            <h3 className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">Properties</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {Object.keys(PROPERTY_TEXT)
                .filter((term) => !GLOSSARY.includes(term))
                .map((term) => (
                  <div key={term} className="border-t border-border/50 pt-2.5">
                    <p className="font-heading text-[12px] font-medium tracking-tight">{term}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{PROPERTY_TEXT[term]}</p>
                  </div>
                ))}
            </div>
          </section>

          <section className="mt-7">
            <h3 className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
              Cards in the deck
            </h3>
            <div className="mt-3 divide-y divide-border/40">
              {CARD_LIBRARY.map((card) => (
                <div key={card.id} className="flex items-start justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <p className="font-heading text-[12px] font-medium tracking-tight">
                      {card.name}
                      <span className="ml-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                        {card.type}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{card.text}</p>
                  </div>
                  <span className="shrink-0 rounded-[3px] bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] text-primary">
                    {card.cost}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}