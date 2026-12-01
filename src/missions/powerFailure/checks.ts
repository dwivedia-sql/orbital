/**
 * Understanding checks: short questions the guided walkthrough asks at the
 * moments where a player could otherwise just click. The player predicts or
 * calculates first, then the simulation shows whether they were right
 * (predict, observe, explain).
 *
 * Every option carries a "why", so a wrong answer teaches instead of just
 * failing. Missing a question on the first try costs more than a hint, so
 * asking for help is always better than guessing.
 */

export interface CheckOption {
  label: string;
  correct: boolean;
  /** Shown after the player picks this option. */
  why: string;
}

export interface UnderstandingCheck {
  id: 'fuse' | 'ohms' | 'swap' | 'verify';
  prompt: string;
  options: CheckOption[];
}

export const PENALTY_PER_MISSED_CHECK = 3;

export const CHECKS: Record<UnderstandingCheck['id'], UnderstandingCheck> = {
  fuse: {
    id: 'fuse',
    prompt: 'A working fuse is a thin wire with almost no resistance. What will the meter read across it?',
    options: [
      { label: 'The full 28 V', correct: false, why: 'You only see the full battery voltage across a break, where no current can flow.' },
      { label: 'Almost 0 V', correct: true, why: 'Right: V = I × R, and R is almost 0, so almost no voltage is used up across a working fuse.' },
      { label: 'About 24 V', correct: false, why: 'A big voltage across a part means it has a lot of resistance. A working fuse has almost none.' },
    ],
  },
  ohms: {
    id: 'ohms',
    prompt: 'You measured 24.4 V across the resistor and 0.52 A through it. What is its resistance? (R = V ÷ I)',
    options: [
      { label: 'About 12.7 Ω', correct: false, why: 'That is 24.4 × 0.52. Ohm’s law divides: R = V ÷ I.' },
      { label: 'About 0.02 Ω', correct: false, why: 'That is 0.52 ÷ 24.4, upside down. Divide the voltage by the current.' },
      { label: 'About 47 Ω', correct: true, why: 'Right: 24.4 ÷ 0.52 ≈ 47 Ω. It should be 1 Ω, so this is the broken part.' },
    ],
  },
  swap: {
    id: 'swap',
    prompt: 'The resistor should be 1 Ω. What would happen if you installed a 0.1 Ω resistor instead?',
    options: [
      { label: 'The equipment gets too much voltage', correct: true, why: 'Right: less resistance uses up less voltage, so almost the full 28 V reaches equipment built for 24 V.' },
      { label: 'The equipment gets too little voltage', correct: false, why: 'That happens with too much resistance, like the broken 47 Ω part.' },
      { label: 'Nothing changes', correct: false, why: 'The value matters: the resistor is there to use up about 4 V, so the equipment gets 24 V.' },
    ],
  },
  verify: {
    id: 'verify',
    prompt: 'The power is back on. What should Point 7 read if the fix worked?',
    options: [
      { label: 'About 28 V', correct: false, why: 'The resistor is supposed to use up about 4 V, so the habitat gets less than the full 28 V.' },
      { label: 'About 24 V', correct: true, why: 'Right: the new resistor uses up about 4 V on purpose, so the habitat gets the 24 V its equipment needs.' },
      { label: 'About 0 V', correct: false, why: '0 V would mean no power reaches the habitat, so the fix did not work.' },
    ],
  },
};

/** How many checks were answered wrong on the first try. */
export function missedChecks(firstTry: Record<string, boolean>): number {
  return Object.values(firstTry).filter((ok) => !ok).length;
}
