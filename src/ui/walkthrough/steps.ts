import type { MeterMode } from '../../missions/engine/meter';
import { getPart } from '../../missions/engine/parts';
import { isolatesSlot } from '../../missions/engine/scoring';
import { thePart, unpluggedPlug } from '../../missions/engine/station';
import { CHECKS } from '../../missions/powerFailure/checks';
import { verifiesHabitat } from '../../missions/powerFailure/objectives';
import { STATION } from '../../missions/powerFailure/station';
import type { MeasurementRecord, SensorStatus, SlotId, StationConfig, StationDefinition, UnderstandingCheck } from '../../missions/types';
import type { NavMode, Overlay, Screen } from '../../state/appStore';

/** Everything a step needs to decide what to say, what to highlight, and whether it is done. */
export interface TourContext {
  screen: Screen;
  overlay: Overlay;
  navMode: NavMode;
  pointerLocked: boolean;
  meterMode: MeterMode;
  selected: SlotId | null;
  serviceTarget: SlotId | null;
  config: StationConfig;
  restored: boolean;
  measurements: MeasurementRecord[];
  restoredSinceMs: number | null;
  /** Understanding checks the player has answered correctly. */
  checksPassed: string[];
  /** What each sensor reads and what it should read (empty for a station without sensors). */
  sensors: Record<string, SensorStatus>;
  /** True while the player is in VR: the thumbstick walks and the trigger selects. */
  vr: boolean;
}

export interface TourStep {
  id: string;
  title: string;
  text: (c: TourContext) => string;
  /** Shown as a ✓ line at the start of the next step, so the judge learns what just happened. */
  result?: string;
  /** `data-tour` key of the element to outline, if any. */
  target?: (c: TourContext) => string | null;
  /** Object to float a 3D marker over while in the station. */
  beacon?: (c: TourContext) => string | null;
  /** When the step is complete. Steps without it wait for a Next button. */
  done?: (c: TourContext) => boolean;
  next?: string;
  /** A question the player answers before the walkthrough moves on (see checks.ts). */
  check?: UnderstandingCheck;
  /** What has to be true before this step's instruction makes sense (see `guarded`). */
  needs?: StepNeeds;
}

/**
 * Things a player can undo by accident in the middle of a step: closing the
 * panel, turning the power off, unplugging a plug or fitting the wrong part.
 */
export interface StepNeeds {
  /** The power panel is open. */
  panel?: boolean;
  /** The main breaker is on, so a reading means something. */
  power?: boolean;
  /** No plug left unplugged and no wrong or blown part, so the station can work. */
  working?: boolean;
}

/** A walkthrough step that asks one understanding check and waits for the right answer. */
export function checkStep(check: UnderstandingCheck, title: string): TourStep {
  const correct = check.options.find((o) => o.correct)!;
  return {
    id: `check-${check.id}`,
    title,
    text: () => check.prompt,
    check,
    done: (c) => c.checksPassed.includes(check.id),
    result: correct.why.replace(/^Right: /, ''),
  };
}

export const inPanel = (c: TourContext) => c.overlay === 'panel';
/** A reading taken with the power on. One taken with it off shows 0 and would not match what the step says. */
const live = (m: MeasurementRecord) => m.energized !== false;
export const voltageAt = (c: TourContext, red: string) =>
  c.measurements.some((m) => live(m) && m.mode === 'voltage' && m.red === red && m.black === 'gnd');
export const acrossSlotOf = (station: StationDefinition) => (c: TourContext, slot: SlotId) =>
  c.measurements.some((m) => live(m) && m.mode === 'voltage' && isolatesSlot(station, m, slot));
export const currentThrough = (c: TourContext, target: string) =>
  c.measurements.some((m) => live(m) && m.mode === 'current' && m.target === target);
const acrossSlot = acrossSlotOf(STATION);

/** "Get to the power panel" reads differently for each way of moving. */
export function goToPanelText(c: TourContext): string {
  if (c.vr) return 'Select Take me there on your left wrist, or walk to the glowing marker on your left with the left thumbstick. Then point at the cabinet and pull the trigger.';
  if (c.navMode === 'click') return 'Click Power panel in the Go to bar at the bottom of the screen.';
  if (!c.pointerLocked) return 'Click the screen to take control. Then walk to the glowing marker on your left.';
  return 'Walk to the glowing marker on your left (W A S D to move, mouse to look). Aim at the cabinet and press E.';
}

/** Steps every mission's walkthrough shares: walking to the panel, the main breaker, and finishing. */
export const GO_TO_PANEL: TourStep = {
  id: 'go-to-panel',
  title: 'Go to the power panel',
  text: goToPanelText,
  target: (c) => ((c.navMode === 'click' || c.vr) && !inPanel(c) ? 'goto-pdu' : null),
  beacon: (c) => (c.overlay === null ? 'pdu' : null),
  done: inPanel,
};

export const LOCKOUT: TourStep = {
  id: 'lockout',
  title: 'Turn off the power',
  text: (c) => (c.selected === 'CB1' ? 'Click Turn off power.' : 'Never replace parts with the power on. Click the main breaker at the top left.'),
  target: (c) => (c.selected === 'CB1' ? 'inspector-toggle' : 'part-CB1'),
  done: (c) => !c.config.switches.CB1,
  result: 'Power is off. Now it is safe to work.',
  needs: { panel: true },
};

export function powerOnStep(result: string): TourStep {
  return {
    id: 'power-on',
    title: 'Turn the power back on',
    text: (c) => (c.selected === 'CB1' ? 'Click Turn power back on.' : 'Click the main breaker.'),
    target: (c) => (c.selected === 'CB1' ? 'inspector-toggle' : 'part-CB1'),
    done: (c) => c.config.switches.CB1 === true && c.restored,
    result,
    needs: { panel: true, working: true },
  };
}

export const FINISH: TourStep = {
  id: 'finish',
  title: 'Finish the mission',
  text: (c) =>
    inPanel(c)
      ? 'Click Finish mission to see your score.'
      : c.vr
        ? 'Select Take me there on your wrist, or walk back to the glowing marker. Point at the cabinet, pull the trigger, then select Finish mission.'
        : c.navMode === 'click'
        ? 'Click Power panel in the Go to bar, then click Finish mission.'
        : 'Go back to the glowing marker and press E, then click Finish mission.',
  target: (c) => (inPanel(c) ? 'finish' : c.navMode === 'click' || c.vr ? 'goto-pdu' : null),
  beacon: (c) => (c.overlay === null ? 'pdu' : null),
  done: (c) => c.screen === 'debrief',
  needs: { working: true },
};

/** "Swap in the right part", for whichever slot and part a walkthrough's fault needs. */
export function replaceStep(slot: SlotId, partId: string, what: { name: string; pick: string; wrong: string; result: string }): TourStep {
  return {
    id: 'replace',
    title: `Replace ${what.name}`,
    text: (c) => {
      if (c.config.switches.CB1) return 'Turn off the main breaker first.';
      if (c.serviceTarget === slot) return what.pick;
      if (c.config.installed[slot] !== partId) return what.wrong;
      if (c.selected !== slot) return `Click ${what.name} on the diagram.`;
      return 'Click Replace.';
    },
    target: (c) => {
      if (c.config.switches.CB1) return c.selected === 'CB1' ? 'inspector-toggle' : 'part-CB1';
      if (c.serviceTarget === slot) return `install-${partId}`;
      return c.selected === slot ? 'inspector-replace' : `part-${slot}`;
    },
    done: (c) => c.config.installed[slot] === partId && c.config.faults[slot] === undefined,
    result: what.result,
    needs: { panel: true },
  };
}

/** Steps that take a reading: the panel open, the power on and nothing left unplugged or swapped wrong. */
export const MEASURING: StepNeeds = { panel: true, power: true, working: true };

/** What to ask for before a step, when the player has undone something it needs. */
interface Detour {
  text: string;
  target: string | null;
}

const powered = (c: TourContext) => c.config.switches.CB1 === true;

function breakerDetour(c: TourContext, why: string, on: boolean): Detour {
  return c.selected === 'CB1'
    ? { text: `${why} Click ${on ? 'Turn power back on' : 'Turn off power'}.`, target: 'inspector-toggle' }
    : { text: `${why} Click the main breaker at the top left.`, target: 'part-CB1' };
}

/** The first thing to put right before a step's own instruction makes sense, or null. */
export function detourFor(station: StationDefinition, needs: StepNeeds, c: TourContext): Detour | null {
  if (needs.panel && !inPanel(c)) {
    return { text: `The power panel is closed. ${goToPanelText(c)}`, target: c.navMode === 'click' || c.vr ? 'goto-pdu' : null };
  }
  if (!inPanel(c)) return null;
  if (needs.working) {
    const plug = unpluggedPlug(station, c.config);
    if (plug) {
      const why = `${thePart(station, plug, true)} is unplugged.`;
      return c.selected === plug
        ? { text: `${why} Click Plug back in.`, target: 'inspector-plug' }
        : { text: `${why} Click it on the diagram.`, target: `part-${plug}` };
    }
    const wrong = station.slotOrder.find((id) => {
      const nominal = station.slots[id]!.nominalPartId;
      return nominal !== null && (c.config.installed[id] !== nominal || c.config.blownFuses.includes(id));
    });
    if (wrong) {
      const nominal = station.slots[wrong]!.nominalPartId!;
      const why = `${thePart(station, wrong, true)} ${c.config.installed[wrong] === nominal ? 'has blown' : 'has the wrong part in it'}.`;
      if (powered(c)) return breakerDetour(c, `${why} Turn off the power first.`, false);
      if (c.serviceTarget === wrong) return { text: `${why} Pick the ${getPart(nominal).name} and click Install.`, target: `install-${nominal}` };
      if (c.selected === wrong) return { text: `${why} Click Replace.`, target: 'inspector-replace' };
      return { text: `${why} Click it on the diagram.`, target: `part-${wrong}` };
    }
  }
  if (needs.power && !powered(c)) return breakerDetour(c, 'The power is off, so there is nothing to measure.', true);
  return null;
}

/**
 * A walkthrough that cannot strand anyone. Each step with `needs` first
 * asks the player to put right whatever they undid (reopen the panel, turn
 * the power back on, plug a plug back in, refit the right part), then gives
 * its own instruction again. Nothing about when a step is done changes.
 */
export function guarded(station: StationDefinition, steps: TourStep[]): TourStep[] {
  return steps.map((step) => {
    const needs = step.needs;
    if (!needs) return step;
    return {
      ...step,
      text: (c) => detourFor(station, needs, c)?.text ?? step.text(c),
      target: (c) => {
        const d = detourFor(station, needs, c);
        return d ? d.target : step.target?.(c) ?? null;
      },
      beacon: (c) => (needs.panel && c.overlay === null ? 'pdu' : step.beacon?.(c) ?? null),
    };
  });
}

/**
 * The guided walkthrough for the presentation scenario (R-LIM has failed).
 * Each step is one action. Steps check the real mission state, so the
 * walkthrough only moves on when the judge has actually done the thing.
 */
export const TOUR: TourStep[] = [
  {
    id: 'welcome',
    title: 'How this works',
    text: () => 'Habitat B is losing power. These steps show you how to find the broken part and replace it. Click whatever is outlined, and answer the 4 questions along the way: guessing wrong costs points. It takes about 4 minutes.',
    next: 'Let’s go',
  },
  GO_TO_PANEL,
  {
    id: 'diagram',
    title: 'This is the circuit',
    text: () => 'Each symbol is a part of the circuit. The moving dots show current. Almost none of it is reaching the lights and the fan.',
    next: 'Got it',
    needs: { panel: true },
  },
  {
    id: 'battery',
    title: 'Check the battery',
    text: (c) => (c.meterMode === 'voltage' ? 'Click Point 3 on the diagram. The meter on the right shows the voltage.' : 'Click V (volts) on the meter.'),
    target: (c) => (c.meterMode === 'voltage' ? 'tp-tp3' : 'dial-voltage'),
    done: (c) => voltageAt(c, 'tp3'),
    result: 'About 28 V, so the battery is fine. The problem is further along.',
    needs: MEASURING,
  },
  checkStep(CHECKS.fuse, 'Predict first'),
  {
    id: 'fuse',
    title: 'Test the fuse',
    text: () => 'Click the habitat fuse to measure the voltage across it.',
    target: () => 'part-F2',
    done: (c) => acrossSlot(c, 'F2'),
    needs: MEASURING,
    result: 'Almost 0 V across the fuse. A working part uses up almost no voltage, so the fuse is fine.',
  },
  {
    id: 'resistor',
    title: 'Test the resistor',
    text: () => 'Now click the resistor, the zigzag symbol next to the fuse.',
    target: () => 'part-R_LIM',
    done: (c) => acrossSlot(c, 'R_LIM'),
    needs: MEASURING,
    result: 'About 24 V across the resistor. That voltage is used up here instead of reaching the lights.',
  },
  {
    id: 'current',
    title: 'Measure the current',
    text: (c) => (c.meterMode === 'current' ? 'Now click the resistor again.' : 'Click A (amps) on the meter.'),
    target: (c) => (c.meterMode === 'current' ? 'part-R_LIM' : 'dial-current'),
    done: (c) => currentThrough(c, 'R_LIM'),
    needs: MEASURING,
    result: 'About 0.52 A flows through the resistor.',
  },
  checkStep(CHECKS.ohms, 'Do the math'),
  LOCKOUT,
  checkStep(CHECKS.swap, 'Think before you replace'),
  replaceStep('R_LIM', 'res-1r0', {
    name: 'the resistor',
    pick: 'Pick the 1.0 Ω resistor and click Install.',
    wrong: 'That part has the wrong value. Click the resistor, then Replace, and pick 1.0 Ω.',
    result: 'New 1.0 Ω resistor installed.',
  }),
  powerOnStep('The simulation says everything is working again.'),
  checkStep(CHECKS.verify, 'Predict the result'),
  {
    id: 'verify',
    title: 'Prove it works',
    text: (c) => (c.meterMode === 'voltage' ? 'Click Point 7. About 24 V means the habitat is getting power.' : 'Click V (volts) on the meter.'),
    target: (c) => (c.meterMode === 'voltage' ? 'tp-tp7' : 'dial-voltage'),
    done: (c) =>
      c.restoredSinceMs !== null && c.measurements.some((m) => verifiesHabitat(m) && m.atMs >= c.restoredSinceMs!),
    result: 'Point 7 reads about 24 V, so the habitat has power again.',
    needs: MEASURING,
  },
  {
    id: 'see-it',
    title: 'See the result',
    text: () => 'Click Close (top right) and look around: the lights are back on.',
    target: () => 'panel-close',
    done: (c) => c.overlay === null,
    result: 'Lights on, CO₂ scrubber running.',
  },
  FINISH,
];
