import type { FaultScenario } from './faults';
import { workOrder, type ObjectiveInputs } from './objectives';
import { bracketsSlot, isolatesSlot } from './scoring';
import type { StationConfig } from './station';

export interface Hint {
  /** Stable id: asking again at the same step shows the same hint for free. */
  id: string;
  text: string;
}

export interface HintInputs extends ObjectiveInputs {
  scenario: FaultScenario;
  config: StationConfig;
  /** Ids of hints already shown, so a second request can go one level deeper. */
  hintsUsed: string[];
}

/**
 * The next nudge for wherever the student is in the troubleshooting method.
 *
 * Hints teach the method, not the answer. None of them names the faulty
 * component; the deepest one narrows the search to a region of the
 * circuit. The student still has to measure to find the part.
 */
export function nextHint(i: HintInputs): Hint {
  const objectives = workOrder(i);
  const done = (id: string) => objectives.find((o) => o.id === id)!.done;
  const isolated =
    i.measurements.some((m) => isolatesSlot(m, i.scenario.slot)) || bracketsSlot(i.measurements, i.scenario.slot);

  if (!done('access')) {
    return { id: 'access', text: 'Go to the power panel on the left wall and open it.' };
  }
  if (!done('supply')) {
    return {
      id: 'supply',
      text: 'Check the battery first. Set the meter to V and click Point 3. If it reads about 28 V, the battery is fine.',
    };
  }

  if (i.interventions.length === 0) {
    if (!done('trace')) {
      return {
        id: 'trace',
        text: 'Some equipment works and some doesn’t. The fault is on the wiring that only the broken equipment uses. Measure test points along it.',
      };
    }
    if (!isolated && i.scenario.kind === 'short') {
      // Voltage readings can't find a short (no current flows once the fuse blows), so teach resistance.
      if (!i.hintsUsed.includes('isolate-1')) {
        return {
          id: 'isolate-1',
          text: 'A blown fuse means too much current flowed. Something after the fuse may have almost no resistance. Turn off the power, set the meter to Ω, and measure the equipment after the fuse.',
        };
      }
      return {
        id: 'isolate-2',
        text: `Look ${i.scenario.hintRegion}. Unplug its plug so you measure that part on its own, then check its resistance.`,
      };
    }
    if (!isolated) {
      if (!i.hintsUsed.includes('isolate-1')) {
        return {
          id: 'isolate-1',
          text: 'Measure across each part on that wiring: on the V setting, click a part. A good part shows almost 0 V. The broken one shows a lot.',
        };
      }
      return {
        id: 'isolate-2',
        text: `Look ${i.scenario.hintRegion}. Measure across every part there.`,
      };
    }
    if (i.config.switches.CB1) {
      return {
        id: 'lockout',
        text: 'Found it? Turn off the power first: click the main breaker, then Turn off power.',
      };
    }
    return {
      id: 'replace',
      text: 'Click the broken part, choose Replace, and pick the part with the value it should have.',
    };
  }

  if (!i.status.restored) {
    if (!i.config.switches.CB1) {
      return { id: 're-energize', text: 'Turn the power back on: click the main breaker, then Turn power back on.' };
    }
    if (i.config.blownFuses.length > 0) {
      return {
        id: 'blown-again',
        text: 'A fuse blew. Either it is too small for the current, or something after it lets far too much current through. Turn off the power and find out which before you replace it again.',
      };
    }
    return {
      id: 'still-failing',
      text: 'Still not working. Either that wasn’t the broken part, or the new part has the wrong value. Measure again.',
    };
  }

  if (!done('verify')) {
    return { id: 'verify', text: 'Prove it works: click Point 7. It should read about 24 V.' };
  }
  return { id: 'submit', text: 'Everything checks out. Click Finish mission.' };
}
