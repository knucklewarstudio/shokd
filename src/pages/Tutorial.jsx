import { useState } from 'react';
import { Link } from 'react-router-dom';

const STEPS = [
  {
    eyebrow: '01 / OBJECTIVE',
    title: 'Take down the enemy Home Base',
    body: 'Shokd is a tactical battle across a shared Grid. Your main objective in Classic is to reduce the enemy Home Base to 0 Capacity while keeping your own online.',
    task: 'Keep your Home Base protected while you build a route toward the opponent.',
    takeaway: 'You do not need to destroy every enemy Unit. The Home Base is the target.',
  },
  {
    eyebrow: '02 / THE GRID',
    title: 'Every Node is a position',
    body: 'The standard board is 9×9. Each Home Base sits on an edge. Units and Infrastructure occupy Nodes, and adjacent means any of the eight surrounding Nodes, including diagonals.',
    task: 'Look for open Nodes that extend your line without leaving your Home Base exposed.',
    takeaway: 'An occupied Node counts once for Voltage, even if a Generator is also placed there.',
  },
  {
    eyebrow: '03 / ECONOMY',
    title: 'Voltage pays for your plays',
    body: 'In the Standard scenario, you begin with 3 Voltage. At the start of each turn, you gain 1 base Voltage, plus 1 for each Node you occupy, plus Generator output and other applicable bonuses. Other scenarios can change your starting Voltage and income.',
    task: 'Expand onto another Node and build a Generator to increase the Voltage you receive on future turns.',
    takeaway: 'The cost in the corner of each card is the Voltage you must spend to play it.',
  },
  {
    eyebrow: '04 / DEPLOY',
    title: 'Build outward with cards',
    body: 'Select a card in your hand, then select a highlighted Node on the Grid. Units and Infrastructure deploy to a legal empty Node next to your Home Base or one of your objects. A Generator is placed on a Node you already occupy.',
    task: 'Try opening with a low-cost Unit, then extend your line with another Unit.',
    takeaway: 'Commands are different: select a Command, then choose a valid target for its effect.',
  },
  {
    eyebrow: '05 / ACTIONS',
    title: 'Move and attack with Units',
    body: 'Select one of your Units. Highlighted lime Nodes show legal moves; red targets show what it can attack. A Unit can move to one adjacent Node once and attack once during your turn. You can move and still attack if a legal target is in range.',
    task: 'Select a Unit, move it one Node closer to the enemy, then attack an adjacent enemy object if one is available.',
    takeaway: 'Infrastructure cannot move, but it can attack adjacent enemy Units and Infrastructure. Generators do not attack.',
  },
  {
    eyebrow: '06 / COMBAT',
    title: 'Amperage versus Capacity',
    body: 'Amperage is the damage an attacker deals. Capacity is how much damage an object can survive. When an object is overloaded, it is removed unless a property says otherwise. Units and Infrastructure can attack adjacent enemy Units or Infrastructure; a Unit next to an enemy Home Base can attack that Base.',
    task: 'Compare the attacker’s Amperage with the target’s remaining Capacity before committing to a fight.',
    takeaway: 'Card properties can change combat. Check the property text before attacking.',
  },
  {
    eyebrow: '07 / POWER UP',
    title: 'Supercharge key pieces',
    body: 'Supercharging a Unit costs 1 Voltage and gives it +1 Amperage and +1 Capacity. You can do this up to 3 times per Unit per turn. Supercharging a Generator costs 2 Voltage and permanently increases its Voltage output by 1; each Generator can be boosted once per turn.',
    task: 'Use Supercharge from the action panel after selecting a friendly Unit or Generator.',
    takeaway: 'Supercharging a Unit makes it hit harder and survive longer. Boosting a Generator improves your future income.',
  },
  {
    eyebrow: '08 / CLOSE IT OUT',
    title: 'Protect your base and finish the match',
    body: 'Keep defenders near important lanes, grow your Voltage economy, and create a safe route for attackers. In Classic, the first player to reduce the opposing Home Base to 0 Capacity wins. Other modes have their own objectives, such as holding Relay Nodes in Control.',
    task: 'Before ending your turn, check for a useful move, attack, Command, or Supercharge.',
    takeaway: 'Your turn’s actions reset when your next turn begins. Use the turn log to review what happened.',
  },
];

const DEMO_CARDS = [
  { name: 'Arc Warden', kind: 'UNIT', cost: '3 V', stats: '2 AMP / 3 CAP', note: 'Balanced frontline Unit' },
  { name: 'Dynamo', kind: 'GENERATOR', cost: '2 V', stats: '+1 VOLTAGE', note: 'Place on a Node you occupy' },
  { name: 'Ground Fault', kind: 'COMMAND', cost: '2 V', stats: '2 DAMAGE', note: 'Deal damage to an enemy object' },
];

function GridDiagram({ step }) {
  const nodes = [
    ['','','E-BASE','',''],
    ['','','ENEMY','',''],
    ['','','TARGET','',''],
    ['','','ALLY','',''],
    ['','','YOU','',''],
  ];
  const labels = {
    'E-BASE': { short: 'BASE', style: 'border-rose-400/70 bg-rose-500/15 text-rose-300' },
    ENEMY: { short: 'FOE', style: 'border-rose-400/60 bg-rose-500/10 text-rose-300' },
    TARGET: { short: 'NODE', style: 'border-primary bg-primary/20 text-primary' },
    ALLY: { short: 'UNIT', style: 'border-lime-400/70 bg-lime-500/15 text-lime-300' },
    YOU: { short: 'HOME', style: 'border-lime-400/70 bg-lime-500/15 text-lime-300' },
  };
  return (
    <div className="bcp-panel bcp-panel-n p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">Grid preview</span>
        <span className="font-mono text-[9px] text-muted-foreground">9 × 9 standard board</span>
      </div>
      <div className="mx-auto grid max-w-[270px] grid-cols-5 gap-1.5" aria-label="Illustrative Grid showing two Home Bases, Units and an open Node">
        {nodes.flatMap((row, r) => row.map((node, col) => {
          const item = labels[node];
          const isFocus = node === (step === 1 ? 'TARGET' : step === 4 ? 'ALLY' : step === 5 ? 'ENEMY' : 'YOU');
          return (
            <div key={`${r}-${col}`} className={`flex aspect-square items-center justify-center rounded-md border text-[8px] font-mono transition-all ${item ? item.style : 'border-border/40 bg-white/[0.025] text-muted-foreground/30'} ${isFocus ? 'ring-2 ring-primary/50 ring-offset-1 ring-offset-[#080A0D]' : ''}`}>
              {item?.short || '·'}
            </div>
          );
        }))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[9px] text-muted-foreground">
        <span><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-lime-400" />Your side</span>
        <span><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-rose-400" />Enemy side</span>
        <span><i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-primary" />Focus Node</span>
      </div>
      <p className="mt-3 text-center text-[9px] leading-relaxed text-muted-foreground/70">Illustrative layout only. Actual Home Base and object positions depend on the match.</p>
    </div>
  );
}

function CardExamples() {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {DEMO_CARDS.map((card) => (
        <div key={card.name} className="bcp-panel bcp-panel-s p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[12px] font-semibold">{card.name}</span>
            <span className="font-mono text-[9px] text-primary">{card.cost}</span>
          </div>
          <p className="mt-2 font-mono text-[8px] uppercase tracking-[0.16em] text-muted-foreground">{card.kind}</p>
          <p className="mt-1 text-[11px] font-medium">{card.stats}</p>
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{card.note}</p>
        </div>
      ))}
    </div>
  );
}

export default function Tutorial() {
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  return (
    <div className="bcp-page min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/" className="font-display text-lg font-bold tracking-tight">SHOKD<span className="text-primary">.</span></Link>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground sm:inline">New player field guide</span>
            <Link to="/play" className="bcp-chip">Skip to play</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="max-w-3xl">
          <p className="bcp-tag">Training sequence / 8 lessons</p>
          <h1 className="bcp-title mt-4">Learn the Grid.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">A quick guided introduction to the core systems. Work through the lessons in order, or jump to any topic whenever you need a refresher.</p>
        </div>

        <div className="mt-8 h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
          <span>Lesson {stepIndex + 1} of {STEPS.length}</span>
          <span>{Math.round(progress)}% complete</span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="Tutorial lessons" className="grid grid-cols-2 gap-2 self-start sm:grid-cols-4 lg:grid-cols-1">
            {STEPS.map((item, index) => (
              <button key={item.eyebrow} type="button" onClick={() => setStepIndex(index)} aria-current={index === stepIndex ? 'step' : undefined} className={`bcp-panel bcp-panel-s px-3 py-3 text-left transition-colors ${index === stepIndex ? '' : 'bcp-panel-n'}`}>
                <span className="block font-mono text-[8px] uppercase tracking-[0.15em] text-muted-foreground">Lesson {index + 1}</span>
                <span className={`mt-1 block text-[11px] font-medium leading-snug ${index === stepIndex ? 'text-foreground' : 'text-muted-foreground'}`}>{item.title}</span>
              </button>
            ))}
          </nav>

          <section className="bcp-panel min-w-0 p-4 sm:p-6 lg:p-7">
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-primary/80">{step.eyebrow}</p>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{step.title}</h2>
                <p className="mt-4 text-[13px] leading-[1.8] text-muted-foreground">{step.body}</p>

                <div className="bcp-panel bcp-panel-s mt-6 p-4">
                  <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary">Try this</p>
                  <p className="mt-2 text-[12px] leading-relaxed">{step.task}</p>
                </div>

                <div className="mt-4 border-l-2 border-primary/60 pl-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Remember</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{step.takeaway}</p>
                </div>

                {stepIndex === 3 && <div className="mt-6"><CardExamples /></div>}
              </div>
              <GridDiagram step={stepIndex} />
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-5">
              <button type="button" onClick={() => setStepIndex((current) => Math.max(0, current - 1))} disabled={stepIndex === 0} className="bcp-chip disabled:opacity-35">Previous</button>
              {stepIndex < STEPS.length - 1 ? (
                <button type="button" onClick={() => setStepIndex((current) => Math.min(STEPS.length - 1, current + 1))} className="bcp-btn">Next lesson <span aria-hidden="true">→</span></button>
              ) : (
                <Link to="/play" className="bcp-btn">Start your first match <span aria-hidden="true">→</span></Link>
              )}
            </div>
          </section>
        </div>

        <div className="bcp-panel bcp-panel-n mt-8 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="font-heading text-[13px] font-medium">Need the full reference?</p>
            <p className="mt-1 text-[11px] text-muted-foreground">The in-game Rules panel includes the complete glossary and card list.</p>
          </div>
          <Link to="/play" className="text-[11px] font-medium text-primary hover:underline">Open match setup</Link>
        </div>
      </main>
    </div>
  );
}