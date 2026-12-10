import { formatAmps, formatOhms, formatVolts } from '../../lib/format';
import type { Insight, MissionEvent, NodeId, SlotId, StationDefinition, StationSnapshot, StationStatus } from '../types';
import { getPart, readBands } from './parts';
import { ratedOhms, slotAcross, thePart } from './station';

/**
 * A loop the player can check Kirchhoff's voltage law on: from a start
 * node, through these parts in order, to an end node.
 */
export interface KvlLoop {
  start: NodeId;
  startName: string;
  parts: SlotId[];
  end: NodeId;
  endName: string;
}

export interface InsightOptions {
  kvl?: KvlLoop;
  /** The note shown the moment the station is fixed. */
  restoredNote?: (next: StationStatus) => Insight;
}

function conductorKind(snap: StationSnapshot, slot: SlotId): 'switch' | 'fuse' | 'connector' | null {
  const kind = snap.netlist.elements.find((e) => e.id === slot)?.kind;
  return kind === 'switch' || kind === 'fuse' || kind === 'connector' ? kind : null;
}

/**
 * The field notes every mission shares. They teach the troubleshooting
 * method from what the player just did; none of them names the faulty part.
 */
export function sharedInsights(
  station: StationDefinition,
  event: MissionEvent,
  snap: StationSnapshot,
  options: InsightOptions = {},
): Insight[] {
  const out: Insight[] = [];
  const current = (id: string) => snap.solution.currents.get(id) ?? 0;
  const across = (red?: NodeId, black?: NodeId) => slotAcross(station, red, black);
  const the = (slot: SlotId, capital = false) => thePart(station, slot, capital);

  switch (event.type) {
    case 'measurement': {
      const m = event.record;
      if (m.mode === 'voltage' && m.value !== null) {
        out.push({
          id: 'voltage-difference',
          tone: 'concept',
          title: 'Voltage is measured between two points',
          body: 'The meter shows how much higher the red probe is than the black probe. With the black probe on Ground (0 V), you are reading that point’s voltage.',
          formula: 'V = φ(red) − φ(black)',
        });

        const total = snap.status.totalAmps;
        const { battery, bus } = station.nodes;
        if ((m.red === battery || m.red === bus) && m.black === 'gnd' && total > 0.5) {
          out.push({
            id: 'battery-internal',
            tone: 'concept',
            title: `Why not exactly ${station.supplyVolts} V?`,
            body: `Every battery has some internal resistance (${formatOhms(station.batteryInternalOhms)} here). With ${formatAmps(total)} flowing, about ${formatVolts(total * station.batteryInternalOhms)} is lost inside the battery itself.`,
            formula: 'V_terminal = EMF − I·r_internal',
          });
        }

        const slot = across(m.red, m.black);
        if (slot) {
          const amps = Math.abs(current(slot));
          const volts = Math.abs(m.value);
          const kind = conductorKind(snap, slot);
          if (kind && volts < 0.1 && amps > 0.05) {
            out.push({
              id: 'healthy-conductor',
              tone: 'concept',
              title: 'Almost 0 V across this part',
              body: `Current is flowing through ${the(slot)}, but it uses up almost no voltage. That means almost no resistance: this ${kind} is working.`,
              formula: 'R = V ÷ I ≈ 0',
            });
          }
          // A real break passes no current at all. Sensor circuits carry about a milliamp, so the bar sits far below that.
          if (volts > 0.5 * snap.status.busVolts && amps < 1e-5 && snap.status.busVolts > 5) {
            out.push({
              id: 'open-full-voltage',
              tone: 'concept',
              title: 'Full voltage across a break',
              body: 'No current is flowing, so the whole supply voltage shows up across the gap. This is how technicians find a break in a circuit.',
            });
          }
          if (volts > 5 && amps > 0.05 && !station.slots[slot]!.load) {
            out.push({
              id: 'large-drop',
              tone: 'concept',
              title: 'This part uses up a lot of voltage',
              body: `${the(slot, true)} uses up ${formatVolts(volts)}, so that voltage never reaches the equipment. Measure the current through it (A setting) to work out its resistance.`,
              formula: 'R = V ÷ I',
            });
          }
        }

        const loop = options.kvl;
        if (loop) {
          const loopAcross = event.history.some(
            (h) => h.mode === 'voltage' && loop.parts.includes(across(h.red, h.black) ?? ''),
          );
          const endMeasured = event.history.some((h) => h.mode === 'voltage' && h.red === loop.end && h.black === 'gnd');
          if (loopAcross && endMeasured && snap.status.busVolts > 5) {
            const v = (n: string) => snap.solution.voltages.get(n) ?? 0;
            const drops = loop.parts.map((p) => {
              const [a, b] = station.slots[p]!.terminals;
              return `${station.slots[p]!.tag.toLowerCase()} ${formatVolts(v(a) - v(b))}`;
            });
            out.push({
              id: 'kvl',
              tone: 'concept',
              title: 'The voltages add up (Kirchhoff’s voltage law)',
              body: `Around a loop, the voltage drops add up to the supply. ${loop.startName} ${formatVolts(v(loop.start))} = ${[...drops, `${loop.endName} ${formatVolts(v(loop.end))}`].join(' + ')}.`,
              formula: 'Σ V_drops = V_supply',
            });
          }
        }
      }

      if (m.mode === 'current') {
        out.push({
          id: 'clamp',
          tone: 'concept',
          title: 'Measuring current',
          body: 'The clamp measures current from the magnetic field around a wire, so you don’t have to cut it. In a single path, the current is the same through every part.',
          formula: 'I_series = I₁ = I₂ = I₃',
        });
      }

      if (m.mode === 'resistance' && m.value !== null) {
        const slot = across(m.red, m.black);
        if (slot) {
          const el = snap.netlist.elements.find((e) => e.id === slot);
          const own = el && (el.kind === 'resistor' || el.kind === 'load') ? el.ohms : null;
          if (own !== null && Math.abs(m.value - own) / own > 0.05) {
            out.push({
              id: 'parallel-paths',
              tone: 'concept',
              title: 'This reading includes other paths',
              body: 'The ohmmeter measures every path between its probes, not just this part. To measure the part alone, open a switch or unplug a connector next to it.',
              formula: '1/R_total = 1/R₁ + 1/R₂',
            });
          }
          // A piece of equipment that reads almost no resistance (and the reading really is that part) is a short.
          const rated = ratedOhms(station, slot);
          if (
            own !== null && rated !== null && station.slots[slot]!.load &&
            m.value < rated * 0.1 && Math.abs(m.value - own) / own < 0.5
          ) {
            out.push({
              id: `short-${slot}`,
              tone: 'caution',
              title: 'Almost no resistance: a short',
              body: `${the(slot, true)} should be about ${formatOhms(rated)}, but it reads ${formatOhms(m.value)}. With almost no resistance, far too much current flows, and that blows the fuse protecting it. Replace it before you replace the fuse.`,
              formula: 'I = V ÷ R: tiny R, huge I',
            });
          }
        }
      }

      // Ohm's law closes the loop once the student has both V across and I through one part.
      // Sensor circuits carry about a milliamp, so the floor only screens out an open path.
      for (const slot of station.slotOrder) {
        const v = [...event.history].reverse().find((h) => h.mode === 'voltage' && across(h.red, h.black) === slot);
        const i = [...event.history].reverse().find((h) => h.mode === 'current' && h.target === slot);
        if (!v || !i || v.value === null || i.value === null || Math.abs(i.value) < 1e-5) continue;
        const r = Math.abs(v.value / i.value);
        const rated = ratedOhms(station, slot);
        out.push({
          id: `ohms-law-${slot}`,
          tone: 'concept',
          title: `Ohm’s law: ${station.slots[slot]!.name}`,
          body: `${formatVolts(Math.abs(v.value))} across ${the(slot)}, with ${formatAmps(Math.abs(i.value))} flowing.${rated !== null ? ` It should be ${formatOhms(rated)}.` : ''}`,
          formula: `R = V ÷ I = ${formatVolts(Math.abs(v.value))} ÷ ${formatAmps(Math.abs(i.value))} = ${formatOhms(r)}`,
        });
      }
      break;
    }

    case 'ohms-live':
      out.push({
        id: 'ohms-live',
        tone: 'caution',
        title: 'Turn off power first',
        body: 'The Ω setting only works with the power off. Turn off the main breaker, then measure again.',
      });
      break;

    case 'switch':
      if (event.slot === station.mainBreaker && !event.closed) {
        out.push({
          id: 'lockout',
          tone: 'concept',
          title: 'Power is off (lockout)',
          body: 'The main breaker is off, so nothing after it has power. It is now safe to replace parts, and the Ω setting works. Real technicians also lock the breaker so nobody turns it back on.',
        });
      } else if (event.slot !== station.mainBreaker && !event.closed && snap.status.energized) {
        out.push({
          id: 'switch-interrupt',
          tone: 'concept',
          title: 'Switch open, branch off',
          body: 'Current needs a complete loop. Opening this switch breaks the loop, so its branch stops. The other branches keep running.',
        });
      }
      break;

    case 'connector':
      if (!event.connected) {
        out.push({
          id: 'continuity',
          tone: 'concept',
          title: 'Unplugged',
          body: `${the(event.slot, true)} is unplugged, so its equipment gets 0 V. The other branch keeps working, because each parallel branch gets the same bus voltage.`,
        });
      }
      break;

    case 'service-blocked':
      out.push({
        id: 'loto-violation',
        tone: 'caution',
        title: 'Not allowed: the power is on',
        body: 'Replacing parts with the power on can cause sparks and burns. Turn off the main breaker first. This cost 5 points.',
      });
      break;

    case 'replaced':
      if (station.slots[event.slot]!.partKind === 'resistor') {
        const part = getPart(snap.config.installed[event.slot]!);
        const bands = readBands(part);
        out.push({
          id: 'color-code',
          tone: 'concept',
          title: 'Reading resistor color bands',
          body: `Bands 1 and 2 are digits, band 3 multiplies, band 4 is the tolerance.${bands ? ` ${bands} = ${formatOhms(part.ohms!)}.` : ''}`,
          formula: 'R = (d₁d₂) × multiplier',
        });
      }
      if (snap.status.violations.length > 0) {
        const v = snap.status.violations[0]!;
        out.push({
          id: 'protection-violation',
          tone: 'caution',
          title: 'That fuse is too big',
          body: `${the(v.slot, true)} protects wire rated for ${v.harnessAmps} A. A ${v.fuseAmps} A fuse would let the wire overheat before it blows. Use the original rating.`,
        });
      }
      break;

    case 'fuse-blew-again':
      out.push({
        id: 'fuse-blew-again',
        tone: 'caution',
        title: 'The new fuse blew too',
        body: `Something after ${the(event.slot)} still lets far too much current through. Replacing a fuse before finding out why it blew is a safety mistake, because the fault is still there. This cost 5 points. Turn off the power and look for the cause.`,
      });
      break;

    case 'fuse-blown': {
      const { fuseId, amps, ratingAmps } = event.event;
      out.push({
        id: `fuse-blown-${fuseId}`,
        tone: 'caution',
        title: `${the(fuseId, true)} blew at ${formatAmps(amps)}`,
        body: `The current went over the ${ratingAmps} A rating, so the fuse melted to protect the wiring. Find out why before you replace it.`,
        formula: `${formatAmps(amps)} > ${ratingAmps} A`,
      });
      break;
    }

    case 'status': {
      const { prev, next } = event;
      if (!prev.restored && next.restored && options.restoredNote) out.push(options.restoredNote(next));
      const over = Object.values(next.loads).find((l) => l.state === 'overvoltage');
      const overBefore = Object.values(prev.loads).some((l) => l.state === 'overvoltage');
      if (over && !overBefore) {
        out.push({
          id: 'overvoltage',
          tone: 'caution',
          title: 'Too much voltage',
          body: `With less resistance in line, the equipment gets more than its ${station.slots[over.id]!.load!.maxVolts} V limit. Use the part with the rated value.`,
          formula: 'V_load = V_bus × R_load ÷ (R_series + R_load)',
        });
      }
      break;
    }
  }

  return out;
}
