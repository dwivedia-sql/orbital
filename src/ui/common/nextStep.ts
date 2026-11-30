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
}

/**
 * How to do each step once the power panel is open. The tracing step names
 * no location: the faults are in different places, and narrowing the search
 * is what a paid hint is for.
 */
function panelHow(id: string, breakerOn: boolean, meterOnVolts: boolean): string {
  const volts = meterOnVolts ? 'Click' : 'Click V on the meter, then click';
  switch (id) {
    case 'supply':
      return `${volts} Point 3 on the diagram. About 28 V means the battery is fine.`;
    case 'trace':
      return `${meterOnVolts ? 'Click' : 'With the meter on V, click'} the parts on the path from the battery to the lights and fan, one at a time, to measure the voltage across each. A working part shows almost 0 V. The broken one shows a lot.`;
    case 'lockout':
      return 'Found the part that uses up most of the voltage? Click the main breaker (top left of the diagram), then click Turn off power.';
    case 'service':
      return 'Click the broken part, then click Replace…. Pick the part with the value printed under its name on the diagram.';
    case 'verify':
      return breakerOn
        ? `${volts} Point 7. About 24 V means the habitat has power.`
        : 'Click the main breaker, then click Turn power back on. Then measure Point 7.';
    default:
      return '';
  }
}

/** How to get to the power panel from the room. */
function roomHow(firstVisit: boolean, navMode: NavMode): string {
  const where = firstVisit ? 'on the left wall, under the glowing arrow' : 'on the left wall';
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
        : `Everything works. Open the power panel and click Finish mission. ${roomHow(false, ctx.navMode)}`,
      number: total,
      total,
      needsPanel: true,
    };
  }

  const objective = objectives[index]!;
  const firstVisit = objective.id === 'access';
  let how: string;
  if (ctx.where === 'panel') how = panelHow(objective.id, ctx.breakerOn, ctx.meterOnVolts ?? false);
  else if (firstVisit) how = roomHow(true, ctx.navMode);
  else how = `This step is done in the power panel. ${roomHow(false, ctx.navMode)}`;

  return { what: objective.text, how, number: index + 1, total, needsPanel: true };
}
