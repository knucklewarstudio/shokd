import { useEffect, useMemo, useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  applyAction,
  attackTargets,
  canDeploy,
  canMoveTo,
  createGame,
  gameReducer,
  generatorAt,
  unitAt,
} from '@/game/engine';
import { CARDS } from '@/game/cards';
import GridBoard from '@/components/game/GridBoard';
import HandRail from '@/components/game/HandRail';
import ActionBar from '@/components/game/ActionBar';

const TRAINING_DECK = [
  ['livewire', 3],
  ['microcell', 2],
  ['arcwarden', 2],
  ['earthwire', 2],
  ['dynamo', 2],
  ['shocktrooper', 1],
];

const OPENING_HAND = ['livewire', 'microcell', 'arcwarden', 'earthwire'];

function createTrainingGame() {
  const state = createGame({
    deck: TRAINING_DECK,
    opponentDeck: TRAINING_DECK,
    mode: 'solo',
    difficulty: 'easy',
    scenario: 'standard',
    map: 'open',
  });
  state.hand.player = [...OPENING_HAND];
  state.deck.player = ['livewire', 'microcell', 'arcwarden', 'earthwire', 'dynamo', 'shocktrooper', 'livewire', 'arcwarden'];
  return state;
}

function tutorialReducer(state, action) {
  if (action.type === 'RESET_TUTORIAL') return createTrainingGame();
  return gameReducer(state, action);
}

const LESSONS = [
  {
    title: 'Deploy your first Unit',
    eyebrow: '01 / DEPLOYMENT',
    instruction: 'Select Livewire in your hand, then choose a highlighted empty Node next to your Home Base. Your Unit becomes a new point of control on the Grid.',
    explain: 'Units occupy Nodes, extend your deployment network, move, and attack. You can deploy to an empty Node adjacent to your Home Base or one of your objects.',
    done: (state, progress) => progress.deploy || state.objects.some((object) => object.owner === 'player' && object.kind === 'unit'),
    success: 'Unit deployed. You have established a foothold on the Grid.',
  },
  {
    title: 'Install a Generator',
    eyebrow: '02 / VOLTAGE ECONOMY',
    instruction: 'Choose Micro Cell, then select the Node occupied by your Livewire. Generators attach to a friendly Unit’s Node and increase your future Voltage.',
    explain: 'Voltage is your resource. You gain base Voltage and income from occupied Nodes, Generators, and other effects at the start of your turn. Micro Cell costs 1 and adds +1 Voltage each turn.',
    done: (state, progress) => progress.generator || state.objects.some((object) => object.owner === 'player' && object.kind === 'generator'),
    success: 'Generator installed. Your economy will now scale each turn.',
  },
  {
    title: 'Move a Unit',
    eyebrow: '03 / POSITIONING',
    instruction: 'Select your Livewire on the Grid. Lime-highlighted Nodes are legal movement destinations. Move it one Node toward the enemy Home Base.',
    explain: 'A Unit can move to one adjacent Node once per turn. Diagonal movement counts as adjacent. Moving does not use its attack, so you may still attack afterward if a target is in range.',
    done: (state, progress) => progress.move || state.objects.some((object) => object.owner === 'player' && object.kind === 'unit' && object.moved),
    success: 'Movement complete. You can reposition and still attack in the same turn.',
  },
  {
    title: 'Attack an enemy',
    eyebrow: '04 / COMBAT',
    instruction: 'Select a Unit with an available attack. Red-highlighted targets are in range. Select an enemy Unit, Infrastructure, or an exposed Home Base to strike.',
    explain: 'Amperage is damage; Capacity is durability. Damage reduces Capacity. When an object reaches 0 Capacity it is Overloaded and removed. Home Bases are attacked by adjacent Units.',
    done: (state, progress) => progress.attack || state.unitKills.player > 0 || state.homes.bot.capacity < state.homeCapacity,
    success: 'Attack resolved. Check the combat log to see the damage and result.',
  },
  {
    title: 'Supercharge a Unit',
    eyebrow: '05 / OVERCHARGE',
    instruction: 'Select one of your Units, then use Supercharge in the action panel. It costs 1 Voltage and adds +1 Amperage and +1 Capacity.',
    explain: 'You can Supercharge a Unit up to three times per turn. A Generator can also be Supercharged for 2 Voltage to permanently add +1 Voltage to its output once per turn.',
    done: (state, progress) => progress.supercharge || state.objects.some((object) => object.owner === 'player' && object.kind === 'unit' && object.chargeUsed > 0),
    success: 'Supercharge complete. Your Unit now hits harder and can withstand more damage.',
  },
  {
    title: 'Win the match',
    eyebrow: '06 / PUT IT TOGETHER',
    instruction: 'Keep expanding, build your Voltage income, and push a Unit next to the enemy Home Base. Attack the Base until its Capacity reaches zero.',
    explain: 'Classic is won by destroying the opposing Home Base, not by eliminating every enemy Unit. Protect your own Base while creating a safe attacking lane.',
    done: (state) => state.winner === 'player',
    success: 'Victory. You have completed the guided match and learned the core turn loop.',
  },
];

function getLessonIndex(state, progress) {
  const index = LESSONS.findIndex((lesson) => !lesson.done(state, progress));
  return index === -1 ? LESSONS.length - 1 : index;
}

function isLegalCardTarget(state, card, row, col) {
  if (card.type === 'Generator') {
    const host = unitAt(state, row, col);
    return !!host && host.owner === 'player' && !generatorAt(state, row, col);
  }
  return canDeploy(state, 'player', row, col, card);
}

export default function Tutorial() {
  const [state, dispatch] = useReducer(tutorialReducer, undefined, createTrainingGame);
  const [selectedCard, setSelectedCard] = useState(null);
  const [selectedObject, setSelectedObject] = useState(null);
  const [progress, setProgress] = useState({});
  const [feedback, setFeedback] = useState('Select Livewire from your hand to begin.');
  const lessonIndex = getLessonIndex(state, progress);
  const lesson = LESSONS[lessonIndex];
  const playerTurn = state.turn === 'player' && !state.winner;

  useEffect(() => {
    if (state.turn !== 'bot' || state.winner) return undefined;
    const timer = window.setTimeout(() => dispatch({ type: 'BOT_STEP' }), 520);
    return () => window.clearTimeout(timer);
  }, [state]);

  const selected = selectedObject
    ? state.objects.find((object) => object.uid === selectedObject) || null
    : null;

  const markers = useMemo(() => {
    const next = new Map();
    if (selectedCard !== null && playerTurn) {
      const card = CARDS[state.hand.player[selectedCard]];
      if (card) {
        for (let row = 0; row < state.rows; row += 1) {
          for (let col = 0; col < state.cols; col += 1) {
            if (isLegalCardTarget(state, card, row, col)) next.set(`${row},${col}`, { highlight: 'move' });
          }
        }
      }
    } else if (selected && playerTurn) {
      if (selected.kind === 'unit' && !selected.moved && !selected.deactivated) {
        for (let row = 0; row < state.rows; row += 1) {
          for (let col = 0; col < state.cols; col += 1) {
            if (canMoveTo(state, selected, row, col)) next.set(`${row},${col}`, { highlight: 'move' });
          }
        }
      }
      if ((selected.kind === 'unit' || selected.kind === 'infrastructure') && !selected.attacked && !selected.deactivated) {
        attackTargets(state, selected).forEach((target) => {
          next.set(`${target.row},${target.col}`, { highlight: 'attack', target });
        });
      }
      next.set(`${selected.row},${selected.col}`, { selected: true });
    }
    return next;
  }, [state, selectedCard, selected, playerTurn]);

  function handleCard(index) {
    if (!playerTurn) return;
    setSelectedObject(null);
    setSelectedCard((current) => (current === index ? null : index));
    const card = CARDS[state.hand.player[index]];
    setFeedback(card ? `Choose a highlighted Node to play ${card.name}.` : 'Select a card to play.');
  }

  function handleNode(row, col) {
    if (!playerTurn) return;

    if (selectedCard !== null) {
      const cardId = state.hand.player[selectedCard];
      const card = CARDS[cardId];
      if (!card || !isLegalCardTarget(state, card, row, col)) {
        setFeedback(card?.type === 'Generator'
          ? 'Generators must be installed on a friendly Unit’s Node that has no Generator.'
          : 'That Node is not a legal deployment point. Choose a highlighted Node.');
        return;
      }
      const next = applyAction(state, { type: 'PLAY', owner: 'player', handIndex: selectedCard, row, col });
      if (next === state) {
        setFeedback('That play was not accepted. Check the Voltage cost and highlighted Nodes.');
        return;
      }
      dispatch({ type: 'PLAY', owner: 'player', handIndex: selectedCard, row, col });
      setProgress((current) => ({ ...current, ...(card.type === 'Generator' ? { generator: true } : { deploy: true }) }));
      setSelectedCard(null);
      setSelectedObject(null);
      setFeedback(`${card.name} deployed. ${card.type === 'Generator' ? 'Your future Voltage income has increased.' : 'Select it to inspect movement and attack options.'}`);
      return;
    }

    if (selected) {
      const target = attackTargets(state, selected).find((entry) => entry.row === row && entry.col === col);
      if (target) {
        const next = applyAction(state, { type: 'ATTACK', owner: 'player', uid: selected.uid, target });
        if (next !== state) {
          dispatch({ type: 'ATTACK', owner: 'player', uid: selected.uid, target });
          setProgress((current) => ({ ...current, attack: true }));
          setSelectedObject(null);
          setFeedback('Attack committed. Watch the combat log for the damage result.');
          return;
        }
      }
      if (selected.kind === 'unit' && canMoveTo(state, selected, row, col)) {
        const next = applyAction(state, { type: 'MOVE', owner: 'player', uid: selected.uid, row, col });
        if (next !== state) {
          dispatch({ type: 'MOVE', owner: 'player', uid: selected.uid, row, col });
          setProgress((current) => ({ ...current, move: true }));
          setSelectedObject(null);
          setFeedback('Unit moved. It can still attack this turn if an enemy is in range.');
          return;
        }
      }
    }

    const object = state.objects.find((entry) => entry.row === row && entry.col === col && entry.owner === 'player' && !entry.pilotedBy);
    if (object) {
      setSelectedCard(null);
      setSelectedObject(object.uid);
      setFeedback(`${object.name} selected. Lime Nodes show movement; red Nodes show attack targets.`);
    } else {
      setSelectedObject(null);
      setFeedback('Select one of your Units or a card in your hand.');
    }
  }

  function restart() {
    dispatch({ type: 'RESET_TUTORIAL' });
    setSelectedCard(null);
    setSelectedObject(null);
    setProgress({});
    setFeedback('Select Livewire from your hand to begin.');
  }

  return (
    <div className="min-h-screen bg-background pb-[190px] text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <div>
            <Link to="/" className="font-display text-sm font-bold tracking-[0.22em]">SHOKD<span className="text-primary">.</span></Link>
            <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.22em] text-muted-foreground">Interactive field training</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-primary/30 px-2.5 py-1 font-mono text-[9px] text-primary">{state.voltage.player} VOLTAGE</span>
            <button type="button" onClick={() => dispatch({ type: 'END_TURN', owner: 'player' })} disabled={!playerTurn} className="rounded-full bg-primary px-3.5 py-2 font-heading text-[11px] font-semibold text-primary-foreground disabled:opacity-35">End turn</button>
            <button type="button" onClick={restart} className="rounded-full border border-border px-3 py-2 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Restart</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6 sm:py-6">
        <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-primary">{lesson.eyebrow}</p>
              <p className="font-mono text-[9px] text-muted-foreground">Lesson {lessonIndex + 1} / {LESSONS.length}</p>
            </div>
            <h1 className="mt-2 font-display text-xl font-semibold sm:text-2xl">{lesson.title}</h1>
            <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-foreground/85">{lesson.instruction}</p>
            <div className="mt-3 border-l-2 border-primary/60 pl-3">
              <p className="font-mono text-[8px] uppercase tracking-[0.18em] text-muted-foreground">Why it matters</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{lesson.explain}</p>
            </div>
            <p className="mt-3 text-[10px] text-primary/90">{lesson.done(state, progress) ? lesson.success : feedback}</p>
          </div>

          <aside className="rounded-2xl border border-border/70 bg-card/40 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Training objectives</p>
            <div className="mt-3 space-y-2">
              {LESSONS.map((item, index) => (
                <div key={item.eyebrow} className="flex items-center gap-2 text-[10px]">
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono ${item.done(state, progress) ? 'border-primary/50 bg-primary/10 text-primary' : index === lessonIndex ? 'border-primary text-primary' : 'border-border text-muted-foreground'}`}>
                    {item.done(state, progress) ? '✓' : index + 1}
                  </span>
                  <span className={item.done(state, progress) ? 'text-foreground' : 'text-muted-foreground'}>{item.title}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[9px] leading-relaxed text-muted-foreground">This is a real match using Shokd’s game rules against the Recruit bot. Your progress is based on actions you complete on the Grid.</p>
          </aside>
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              <span>{state.turn === 'player' ? 'Your turn' : state.winner ? 'Match complete' : 'Recruit bot turn'}</span>
              <span>Home Base {state.homes.player.capacity}/{state.homeCapacity}</span>
            </div>
            <GridBoard state={state} markers={markers} onNode={handleNode} viewer="player" />
            <ActionBar
              hint={feedback}
              selectedObj={selected}
              voltage={state.voltage.player}
              canAct={playerTurn}
              onSupercharge={(uid) => {
                const next = applyAction(state, { type: 'SUPERCHARGE', owner: 'player', uid });
                if (next !== state) {
                  dispatch({ type: 'SUPERCHARGE', owner: 'player', uid });
                  setProgress((current) => ({ ...current, supercharge: true }));
                  setFeedback('Supercharge applied. Amperage and Capacity increase by one.');
                }
              }}
              onClear={() => { setSelectedObject(null); setSelectedCard(null); }}
            />
          </div>

          <aside className="rounded-2xl border border-border/70 bg-card/35 p-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Match telemetry</p>
            <div className="mt-3 space-y-3">
              <div>
                <p className="text-[9px] text-muted-foreground">Enemy Home Base</p>
                <p className="font-mono text-lg text-opponent">{state.homes.bot.capacity}/{state.homeCapacity}</p>
              </div>
              <div>
                <p className="text-[9px] text-muted-foreground">Occupied Nodes</p>
                <p className="font-mono text-lg">{state.objects.filter((object) => object.owner === 'player').length}</p>
              </div>
              <div>
                <p className="text-[9px] text-muted-foreground">Your turn number</p>
                <p className="font-mono text-lg">{Math.ceil(state.turnNumber / 2)}</p>
              </div>
              <div className="border-t border-border/60 pt-3">
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-muted-foreground">Latest event</p>
                <p className="mt-1 text-[10px] leading-relaxed">{state.log[state.log.length - 1]?.text || 'The Grid is live.'}</p>
              </div>
            </div>
          </aside>
        </section>

        {state.winner && (
          <section className="rounded-2xl border border-primary/40 bg-primary/[0.07] p-5 text-center">
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-primary">Training match complete</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">{state.winner === 'player' ? 'Grid secured.' : 'The bot took the Grid.'}</h2>
            <p className="mt-2 text-[11px] text-muted-foreground">{state.winner === 'player' ? 'You destroyed the opposing Home Base.' : 'Run the lesson again and try building your economy before advancing.'}</p>
            <button type="button" onClick={restart} className="bcp-btn mt-4">Run training again →</button>
            <Link to="/play" className="ml-3 inline-flex rounded-full border border-border px-4 py-2 text-[11px] text-muted-foreground">Play a full match</Link>
          </section>
        )}
      </main>

      {!state.winner && (
        <HandRail
          hand={state.hand.player}
          voltage={state.voltage.player}
          selection={selectedCard === null ? null : { kind: 'card', index: selectedCard }}
          disabled={!playerTurn}
          onSelect={handleCard}
        />
      )}
    </div>
  );
}
