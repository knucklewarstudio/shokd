import { useEffect, useRef, useState } from 'react';

const DEADZONE = 0.5;
const REPEAT_DELAY = 340;
const REPEAT_RATE = 110;

/** Standard-mapping buttons: face buttons, shoulders and the d-pad. */
const BUTTONS = {
  0: 'confirm',
  1: 'cancel',
  2: 'endTurn',
  3: 'supercharge',
  4: 'prevCard',
  5: 'nextCard',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};
const REPEATS = new Set(['up', 'down', 'left', 'right']);

function readPad(pad) {
  const pressed = new Set();
  Object.entries(BUTTONS).forEach(([index, action]) => {
    if (pad.buttons[index]?.pressed) pressed.add(action);
  });
  const [x = 0, y = 0] = pad.axes;
  if (y <= -DEADZONE) pressed.add('up');
  else if (y >= DEADZONE) pressed.add('down');
  if (x <= -DEADZONE) pressed.add('left');
  else if (x >= DEADZONE) pressed.add('right');
  return pressed;
}

/**
 * Polls the Gamepad API and reports presses to onAction. Directions fire once
 * and then repeat while held, so the grid cursor can be walked with the d-pad
 * or the left stick.
 */
export default function useGamepad(onAction) {
  const actionRef = useRef(onAction);
  const [padName, setPadName] = useState('');

  useEffect(() => {
    actionRef.current = onAction;
  });

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return undefined;

    let frame = 0;
    let current = '';
    const held = new Map();

    function step(now) {
      const pad = Array.from(navigator.getGamepads() || []).find((entry) => entry && entry.connected);
      const name = pad ? pad.id.replace(/\s*\(.*?\)\s*/g, '').trim() : '';
      if (name !== current) {
        current = name;
        setPadName(name);
      }

      const pressed = pad ? readPad(pad) : new Set();
      pressed.forEach((action) => {
        const next = held.get(action);
        if (!next) {
          held.set(action, now + REPEAT_DELAY);
          actionRef.current?.(action);
        } else if (REPEATS.has(action) && now >= next) {
          held.set(action, now + REPEAT_RATE);
          actionRef.current?.(action);
        }
      });
      [...held.keys()].forEach((action) => {
        if (!pressed.has(action)) held.delete(action);
      });

      frame = requestAnimationFrame(step);
    }

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  return { connected: !!padName, padName };
}