import { cn } from '@/lib/utils';

const CELLS = Array.from({ length: 81 }, (_, i) => ({
  row: Math.floor(i / 9),
  col: i % 9,
}));

const MARKS = {
  '0,4': { side: 'bot', kind: 'home' },
  '8,4': { side: 'player', kind: 'home' },
  '1,4': { side: 'bot', kind: 'unit', label: '3/2' },
  '2,3': { side: 'bot', kind: 'unit', label: '2/3' },
  '1,5': { side: 'bot', kind: 'gen', label: '+2' },
  '3,6': { side: 'bot', kind: 'unit', label: '1/2' },
  '7,4': { side: 'player', kind: 'unit', label: '2/3' },
  '6,5': { side: 'player', kind: 'unit', label: '1/4' },
  '7,3': { side: 'player', kind: 'gen', label: '+1' },
  '5,2': { side: 'player', kind: 'unit', label: '3/2' },
};

function Cell({ mark }) {
  if (!mark) return <div className="bc-c" />;

  const side = mark.side === 'player' ? 'bc-pl' : 'bc-bt';

  if (mark.kind === 'home') {
    return <div className={cn('bc-c bc-hm', side)}>HOME</div>;
  }

  return <div className={cn('bc-c', side)}>{mark.label}</div>;
}

export default function GridPreview() {
  return (
    <div className="bc-gridwrap">
      <div className="bc-gp">
        <div className="bc-gh bc-mono">
          <span>The Grid</span>
          <span>9 &times; 9</span>
        </div>
        <div className="bc-gg">
          {CELLS.map(({ row, col }) => (
            <Cell key={`${row}-${col}`} mark={MARKS[`${row},${col}`]} />
          ))}
        </div>
        <div className="bc-gf bc-mono">
          <span style={{ color: '#FF3DA6' }}>Bot</span>
          <span style={{ color: '#6c7488' }}>5 &middot; 5</span>
          <span style={{ color: '#B7FF2E' }}>You</span>
        </div>
      </div>
    </div>
  );
}