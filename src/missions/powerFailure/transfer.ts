import type { CheckOption } from './checks';

/**
 * Transfer questions: circuits the player has never seen, asked on the
 * results page. If they can diagnose these, they learned the method, not
 * the clicks for one station. The second question is built so the "replace
 * whatever shows the biggest reading" shortcut gives the wrong answer.
 */

/** One part drawn in a question's diagram, with the reading measured across it. */
export interface DiagramPart {
  label: string;
  symbol: 'box' | 'bulb' | 'fan';
  reading?: string;
  /** For lamps: drawn glowing when lit. */
  lit?: boolean;
}

export interface TransferQuestion {
  id: string;
  setup: string;
  prompt: string;
  diagram:
    | { kind: 'series'; battery: string; top: [DiagramPart, DiagramPart]; bottom: DiagramPart }
    | { kind: 'parallel'; battery: string; branches: [DiagramPart, DiagramPart] };
  options: CheckOption[];
}

export const TRANSFER_QUESTIONS: TransferQuestion[] = [
  {
    id: 'flashlight-open',
    setup: 'A flashlight has a 9 V battery, a switch (turned on), a fuse and a bulb in one loop. The bulb stays dark. You measure across each part.',
    prompt: 'Which part is broken?',
    diagram: {
      kind: 'series',
      battery: '9 V',
      top: [{ label: 'Switch', symbol: 'box', reading: '0 V' }, { label: 'Fuse', symbol: 'box', reading: '9 V' }],
      bottom: { label: 'Bulb', symbol: 'bulb', reading: '0 V' },
    },
    options: [
      { label: 'The switch', correct: false, why: 'A switch that is on, with 0 V across it, is working: it uses up no voltage.' },
      { label: 'The fuse', correct: true, why: 'Right: the full 9 V shows up across a break, where no current can flow. The fuse is open.' },
      { label: 'The bulb', correct: false, why: 'With no current flowing, the bulb shows 0 V even though it is fine. The full 9 V across the fuse shows where the break is.' },
    ],
  },
  {
    id: 'fan-connector',
    setup: 'A cabin fan on a 24 V supply runs slowly. It is wired through a switch and a plug-in connector. You measure across each part.',
    prompt: 'Which part is causing the problem?',
    diagram: {
      kind: 'series',
      battery: '24 V',
      top: [{ label: 'Switch', symbol: 'box', reading: '0 V' }, { label: 'Connector', symbol: 'box', reading: '10 V' }],
      bottom: { label: 'Fan', symbol: 'fan', reading: '14 V' },
    },
    options: [
      { label: 'The fan', correct: false, why: 'The fan is supposed to use voltage: that is how it does its work. Its problem is that it only gets 14 V instead of 24 V. Something else is taking the rest.' },
      { label: 'The switch', correct: false, why: 'A switch that is on, with 0 V across it, is working.' },
      { label: 'The connector', correct: true, why: 'Right: a connector should use almost no voltage. 10 V across it means corroded, high-resistance contacts, stealing voltage from the fan, even though the fan shows the biggest reading.' },
    ],
  },
  {
    id: 'parallel-lamps',
    setup: 'Two lamps are wired in parallel to the same 12 V battery. Lamp A is lit. Lamp B is dark.',
    prompt: 'Where is the problem?',
    diagram: {
      kind: 'parallel',
      battery: '12 V',
      branches: [{ label: 'Lamp A', symbol: 'bulb', lit: true }, { label: 'Lamp B', symbol: 'bulb', lit: false }],
    },
    options: [
      { label: 'In the battery or the shared wires', correct: false, why: 'Then lamp A would be dark too, because both branches share the battery and those wires.' },
      { label: 'In lamp B’s own branch', correct: true, why: 'Right: every parallel branch gets the same voltage. Lamp A working proves the supply is fine, so the fault is in lamp B’s branch.' },
      { label: 'You can’t tell without replacing parts', correct: false, why: 'You can: lamp A working already proves the battery and shared wires are fine. Next, measure the parts in lamp B’s branch.' },
    ],
  },
];
