import { formatAmps, formatOhms, formatVolts } from '../../lib/format';
import { solveCircuit } from '../../simulation/circuit';
import type { FaultScenario, LoadChange, RepairExplanation, StationSnapshot } from '../types';
import { buildNetlist, LOAD_IDS, ratedOhms, SLOTS, thePart } from './station';

/**
 * Explains the repair using the student's own circuit: the faulted
 * solution the mission started from, against the solution they restored.
 */
export function explainRepair(initial: StationSnapshot, final: StationSnapshot, scenario: FaultScenario): RepairExplanation {
  const slot = SLOTS[scenario.slot as keyof typeof SLOTS];
  const [a, b] = slot.terminals;
  const drop = (s: StationSnapshot) => (s.solution.voltages.get(a) ?? 0) - (s.solution.voltages.get(b) ?? 0);
  const amps = (s: StationSnapshot) => Math.abs(s.solution.currents.get(scenario.slot) ?? 0);

  const dropBefore = Math.abs(drop(initial));
  const dropAfter = Math.abs(drop(final));
  const ampsBefore = amps(initial);
  const ampsAfter = amps(final);
  const ohmsBefore = ampsBefore > 1e-4 ? dropBefore / ampsBefore : Infinity;
  const ohmsAfter = ampsAfter > 1e-4 ? dropAfter / ampsAfter : (ratedOhms(scenario.slot) ?? 0);

  const loads: LoadChange[] = LOAD_IDS
    .filter((id) => initial.status.loads[id]!.state !== 'nominal')
    .map((id) => ({
      id,
      tag: SLOTS[id].tag,
      voltsBefore: initial.status.loads[id]!.volts,
      voltsAfter: final.status.loads[id]!.volts,
      wattsBefore: initial.status.loads[id]!.watts,
      wattsAfter: final.status.loads[id]!.watts,
    }));

  const tag = thePart(scenario.slot);
  const supply = initial.status.busVolts;
  const paragraphs: string[] = [];
  const Tag = `${tag.charAt(0).toUpperCase()}${tag.slice(1)}`;

  if (scenario.kind === 'short') {
    // What the short tried to draw: solve the faulted circuit as if its fuse had not blown yet.
    const fuseSlot = initial.config.blownFuses[0];
    const unprotected = solveCircuit(buildNetlist({ ...initial.config, blownFuses: [] }));
    const shortAmps = fuseSlot ? Math.abs(unprotected.currents.get(fuseSlot) ?? 0) : 0;
    const fuseAmps = fuseSlot ? Math.abs(final.solution.currents.get(fuseSlot) ?? 0) : 0;
    const rating = fuseSlot ? (initial.netlist.elements.find((e) => e.id === fuseSlot) as { ratingAmps?: number }).ratingAmps ?? 0 : 0;
    const fuseName = fuseSlot ? thePart(fuseSlot) : 'its fuse';
    const shortedOhms = scenario.override.ohms ?? 0;
    const rated = ratedOhms(scenario.slot) ?? ohmsAfter;
    paragraphs.push(
      `${Tag} had shorted: its resistance fell from ${formatOhms(rated)} to ${formatOhms(shortedOhms)}. With almost nothing to limit it, about ${formatAmps(shortAmps)} tried to flow, far over ${fuseName}’s ${rating} A rating, so the fuse blew to protect the wiring.`,
      `A new fuse on its own blows again, because the short is still there. That is why you find out why a fuse blew before you replace it.`,
      `With a new ${tag.replace(/^the /, '')} (${formatOhms(rated)}), only ${formatAmps(fuseAmps)} flows through ${fuseName}, well under ${rating} A, so it holds and the equipment works again.`,
    );
    return {
      faultTag: tag, ohmsBefore: shortedOhms, ohmsAfter: rated, ampsBefore: shortAmps, ampsAfter, dropBefore, dropAfter, loads, paragraphs,
      beforeNote: `${formatAmps(shortAmps)} tried to flow`,
    };
  }

  if (Number.isFinite(ohmsBefore)) {
    paragraphs.push(
      `${tag.charAt(0).toUpperCase()}${tag.slice(1)} is in series with ${loads.length > 1 ? 'the habitat equipment' : 'its equipment'}, so its resistance adds to theirs. At ${formatOhms(ohmsBefore)}, it let only ${formatAmps(ampsBefore)} through and used up ${formatVolts(dropBefore)} of the ${formatVolts(supply)} supply. The equipment did not get enough.`,
    );
  } else {
    paragraphs.push(
      `${tag.charAt(0).toUpperCase()}${tag.slice(1)} had broken open. With no path, no current could flow (I = V ÷ R, and R was infinite), so the full ${formatVolts(dropBefore)} showed up across the break instead of reaching the equipment.`,
    );
  }
  paragraphs.push(
    `The new part uses only ${formatVolts(dropAfter)} with ${formatAmps(ampsAfter)} flowing${Number.isFinite(ohmsAfter) && ohmsAfter > 0.05 ? ` (${formatVolts(dropAfter)} ÷ ${formatAmps(ampsAfter)} = ${formatOhms(ohmsAfter)})` : ''}. The rest of the voltage reaches the equipment, so it works again.`,
  );
  paragraphs.push(
    'The fix worked because the resistance went back to its design value. A part with the wrong value would have failed, and the simulation would have shown it.',
  );

  return { faultTag: tag, ohmsBefore, ohmsAfter, ampsBefore, ampsAfter, dropBefore, dropAfter, loads, paragraphs };
}
