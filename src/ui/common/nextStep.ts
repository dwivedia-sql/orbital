import type { Objective } from '../../missions/powerFailure/objectives';
import type { NavMode } from '../../state/appStore';

/**
 * The single "what do I do now?" instruction shown in the room and in the
 * power panel. It explains the controls (what to click, where to go), never
 * which part is broken, so Practice mode still tests real troubleshooting.
 */
export interface NextStep {
  /** What to do, in a few words. */
  what: string;
  /** Exactly where to go or what to click. */
  how: string;
  /** This step's number (1-based) out of `total`. */
  number: number;
  total: number;
  /** True when the step is done in the power panel, not in the room. */
  needsPanel: boolean;
}

export interface NextStepContext {
  where: 'room' | 'panel';
  navMode: NavMode;
  breakerOn: boolean;
  /** True when the meter is already set to volts, so "click V" can be skipped. */
  meterOnVolts?: boolean;
  /** True when a fuse has blown (it shows on the diagram and in the readings). */
  fuseBlown?: boolean;
  /** True in VR, where the player walks with a thumbstick and points a controller. */
  vr?: boolean;
}

/**
 * How to do each step once the power panel is open. These explain the
 * controls and the method, never the answer: the tracing step names no
 * location and no "look for the biggest reading" shortcut (a short circuit
 * reads 0 V across the broken part), and the replace step does not say which
 * value to pick. Narrowing the search is what a paid hint is for.
 */
function panelHow(id: string, breakerOn: boolean, meterOnVolts: boolean, fuseBlown: boolean): string {
  const volts = meterOnVolts ? 'Click' : 'Click V on the meter, then click';
  switch (id) {
    case 'supply':
      return `${volts} Point 3 on the diagram. About 28 V means the battery is fine.`;
    case 'trace':
      return `${meterOnVolts ? 'Click' : 'With the meter on V, click'} the parts on the path from the battery to the lights and fan, one at a time, and compare each reading with what a working part should show. The Explanations box says what each reading means.`;
    case 'lockout':
      return 'Think you know what is wrong, or need the Ω setting? Turn off the power first: click the main breaker (top left of the diagram), then click Turn off power.';
    case 'service':
      return 'Click the part you think is broken, then click Replace… and choose its replacement.';
    case 'verify':
      if (breakerOn && fuseBlown) {
        return 'Something is still wrong: a protective part has blown again. Turn off the power and find out what made it blow before you replace anything else.';
      }
      return breakerOn
        ? `${volts} Point 7. About 24 V means the habitat has power.`
        : 'Click the main breaker, then click Turn power back on. Then measure Point 7.';
    default:
      return '';
  }
}

/** How to get to the power panel from the room. */
function roomHow(firstVisit: boolean, navMode: NavMode, vr = false): string {
  const where = firstVisit ? 'on the left wall, under the glowing arrow' : 'on the left wall';
  if (vr) return `Walk to the power panel ${where} with the left thumbstick, or select Take me there. Point at the panel and pull the trigger.`;
  return navMode === 'click'
    ? `Click the power panel ${where}, or press Take me there.`
    : `Walk to the power panel ${where} and press E.`;
}

export function nextStep(objectives: Objective[], ctx: NextStepContext): NextStep {
  const total = objectives.length;
  const index = objectives.findIndex((o) => !o.done);

  if (index === -1) {
    return {
      what: 'Finish the mission',
      how: ctx.where === 'panel'
        ? 'Everything works. Click Finish mission at the top right.'
        : `Everything works. Open the power panel and click Finish mission. ${roomHow(false, ctx.navMode, ctx.vr)}`,
      number: total,
      total,
      needsPanel: true,
    };
  }

  const objective = objectives[index]!;
  const firstVisit = objective.id === 'access';
  let how: string;
  if (ctx.where === 'panel') how = panelHow(objective.id, ctx.breakerOn, ctx.meterOnVolts ?? false, ctx.fuseBlown ?? false);
  else if (firstVisit) how = roomHow(true, ctx.navMode, ctx.vr);
  else how = `This step is done in the power panel. ${roomHow(false, ctx.navMode, ctx.vr)}`;

  return { what: objective.text, how, number: index + 1, total, needsPanel: true };
}
