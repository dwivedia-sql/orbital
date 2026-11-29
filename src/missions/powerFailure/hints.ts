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
    return { id: 'access', text: 'Walk to the power distribution unit on the left wall, aim at it, and press E.' };
  }
  if (!done('supply')) {
    return {
      id: 'supply',
      text: 'Start at the source. With the meter on V, click TP3 to measure the main bus against GND. If the supply is healthy, the fault is further downstream.',
    };
  }

  if (i.interventions.length === 0) {
    if (!done('trace')) {
      return {
        id: 'trace',
        text: 'Compare which systems still work and which do not. The fault sits on the path the failing loads share and the working ones do not. Measure test points along that path.',
      };
    }
    if (!isolated) {
      if (!i.hintsUsed.includes('isolate-1')) {
        return {
          id: 'isolate-1',
          text: 'Measure across each component on the failing path, one at a time: in V mode, click a component. A healthy part drops almost no voltage. A faulty one drops a lot, or the whole supply if it is open.',
        };
      }
      return {
        id: 'isolate-2',
        text: `Narrow it down: the fault is ${i.scenario.hintRegion}. Check every component in that stretch.`,
      };
    }
    if (i.config.switches.CB1) {
      return {
        id: 'lockout',
        text: 'You have a suspect. Before replacing anything, select CB-1 and open it to lock out power. Replacing parts on a live panel is a safety violation.',
      };
    }
    return {
      id: 'replace',
      text: 'Select your suspect and choose Replace. Fit the part with the rated value shown in the inspector, not a guess.',
    };
  }

  if (!i.status.restored) {
    if (!i.config.switches.CB1) {
      return { id: 're-energize', text: 'Close CB-1 to re-energize the panel, then see whether the systems come back.' };
    }
    return {
      id: 'still-failing',
      text: 'The systems are still not nominal. Either the part you replaced was not the fault, or the new part has the wrong value. Measure across components again to see where the voltage is going.',
    };
  }

  if (!done('verify')) {
    return { id: 'verify', text: 'Prove the repair. Measure the habitat bus at TP7 against GND while the panel is live.' };
  }
  return { id: 'submit', text: 'Every check passes. Submit the work order from the panel header.' };
}
