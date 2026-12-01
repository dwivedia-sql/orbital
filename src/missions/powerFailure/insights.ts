import type { ProtectionEvent } from '../../simulation/circuit';
import { formatAmps, formatOhms, formatVolts, formatWatts } from '../../lib/format';
import type { StationSnapshot, StationStatus } from './evaluate';
import { BATTERY_INTERNAL_OHMS, ratedOhms, SLOTS, SLOT_ORDER, thePart, type ConnectorId, type SlotId, type SwitchId } from './station';
import type { InterventionKind, MeasurementRecord } from './scoring';

/**
 * Field notes: short explanations delivered at the moment they are
 * relevant. Each note fires once per mission. Notes describe what the
 * student just observed; none of them name the faulty component.
 */
export interface Insight {
  id: string;
  tone: 'concept' | 'caution' | 'success';
  title: string;
  body: string;
  formula?: string;
}

export type MissionEvent =
  | { type: 'measurement'; record: MeasurementRecord; history: MeasurementRecord[] }
  | { type: 'ohms-live' }
  | { type: 'switch'; slot: SwitchId; closed: boolean }
  | { type: 'connector'; slot: ConnectorId; connected: boolean }
  | { type: 'service-blocked'; slot: SlotId }
  | { type: 'replaced'; slot: SlotId; kind: InterventionKind }
  | { type: 'fuse-blown'; event: ProtectionEvent }
  | { type: 'fuse-blew-again'; slot: SlotId }
  | { type: 'status'; prev: StationStatus; next: StationStatus };

/** The slot whose two terminals match the probe pair, if any. */
function slotAcross(red?: string, black?: string): SlotId | null {
  if (!red || !black) return null;
  return (
    SLOT_ORDER.find((id) => {
      const [a, b] = SLOTS[id].terminals;
      return (red === a && black === b) || (red === b && black === a);
    }) ?? null
  );
}

function conductorKind(slot: SlotId): 'switch' | 'fuse' | 'connector' | null {
  if (slot === 'CB1' || slot === 'SW_COM' || slot === 'SW_HAB') return 'switch';
  if (slot === 'F1' || slot === 'F2') return 'fuse';
  if (slot === 'J1' || slot === 'J2') return 'connector';
  return null;
}

export function insightsFor(event: MissionEvent, snap: StationSnapshot): Insight[] {
  const out: Insight[] = [];
  const current = (id: string) => snap.solution.currents.get(id) ?? 0;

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
        if ((m.red === 'tp1' || m.red === 'tp3') && m.black === 'gnd' && total > 0.5) {
          out.push({
            id: 'battery-internal',
            tone: 'concept',
            title: 'Why not exactly 28 V?',
            body: `Every battery has some internal resistance (${formatOhms(BATTERY_INTERNAL_OHMS)} here). With ${formatAmps(total)} flowing, about ${formatVolts(total * BATTERY_INTERNAL_OHMS)} is lost inside the battery itself.`,
            formula: 'V_terminal = EMF − I·r_internal',
          });
        }

        const slot = slotAcross(m.red, m.black);
        if (slot) {
          const amps = Math.abs(current(slot));
          const volts = Math.abs(m.value);
          const kind = conductorKind(slot);
          if (kind && volts < 0.1 && amps > 0.05) {
            out.push({
              id: 'healthy-conductor',
              tone: 'concept',
              title: 'Almost 0 V across this part',
              body: `Current is flowing through ${thePart(slot)}, but it uses up almost no voltage. That means almost no resistance: this ${kind} is working.`,
              formula: 'R = V ÷ I ≈ 0',
            });
          }
          if (volts > 0.5 * snap.status.busVolts && amps < 0.01 && snap.status.busVolts > 5) {
            out.push({
              id: 'open-full-voltage',
              tone: 'concept',
              title: 'Full voltage across a break',
              body: 'No current is flowing, so the whole supply voltage shows up across the gap. This is how technicians find a break in a circuit.',
            });
          }
          if (volts > 5 && amps > 0.05 && !SLOTS[slot].load) {
            out.push({
              id: 'large-drop',
              tone: 'concept',
              title: 'This part uses up a lot of voltage',
              body: `${thePart(slot, true)} uses up ${formatVolts(volts)}, so that voltage never reaches the equipment. Measure the current through it (A setting) to work out its resistance.`,
              formula: 'R = V ÷ I',
            });
          }
        }

        const feederAcross = event.history.some(
          (h) => h.mode === 'voltage' && ['SW_HAB', 'F2', 'R_LIM'].includes(slotAcross(h.red, h.black) ?? ''),
        );
        const habBus = event.history.some((h) => h.mode === 'voltage' && h.red === 'tp7' && h.black === 'gnd');
        if (feederAcross && habBus && snap.status.busVolts > 5) {
          const v = (n: string) => snap.solution.voltages.get(n) ?? 0;
          out.push({
            id: 'kvl',
            tone: 'concept',
            title: 'The voltages add up (Kirchhoff’s voltage law)',
            body: `Around a loop, the voltage drops add up to the supply. Main bus ${formatVolts(v('tp3'))} = habitat switch ${formatVolts(v('tp3') - v('tp5'))} + habitat fuse ${formatVolts(v('tp5') - v('tp6'))} + resistor ${formatVolts(v('tp6') - v('tp7'))} + habitat bus ${formatVolts(v('tp7'))}.`,
            formula: 'Σ V_drops = V_supply',
          });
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
        const slot = slotAcross(m.red, m.black);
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
          const rated = ratedOhms(slot);
          if (
            own !== null && rated !== null && SLOTS[slot].load &&
            m.value < rated * 0.1 && Math.abs(m.value - own) / own < 0.5
          ) {
            out.push({
              id: `short-${slot}`,
              tone: 'caution',
              title: 'Almost no resistance: a short',
              body: `${thePart(slot, true)} should be about ${formatOhms(rated)}, but it reads ${formatOhms(m.value)}. With almost no resistance, far too much current flows, and that blows the fuse protecting it. Replace it before you replace the fuse.`,
              formula: 'I = V ÷ R: tiny R, huge I',
            });
          }
        }
      }

      // Ohm's law closes the loop once the student has both V across and I through one part.
      for (const slot of SLOT_ORDER) {
        const v = [...event.history].reverse().find((h) => h.mode === 'voltage' && slotAcross(h.red, h.black) === slot);
        const i = [...event.history].reverse().find((h) => h.mode === 'current' && h.target === slot);
        if (!v || !i || v.value === null || i.value === null || Math.abs(i.value) < 0.01) continue;
        const r = Math.abs(v.value / i.value);
        const rated = ratedOhms(slot);
        out.push({
          id: `ohms-law-${slot}`,
          tone: 'concept',
          title: `Ohm’s law: ${SLOTS[slot].name}`,
          body: `${formatVolts(Math.abs(v.value))} across ${thePart(slot)}, with ${formatAmps(Math.abs(i.value))} flowing.${rated !== null ? ` It should be ${formatOhms(rated)}.` : ''}`,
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
      if (event.slot === 'CB1' && !event.closed) {
        out.push({
          id: 'lockout',
          tone: 'concept',
          title: 'Power is off (lockout)',
          body: 'The main breaker is off, so nothing after it has power. It is now safe to replace parts, and the Ω setting works. Real technicians also lock the breaker so nobody turns it back on.',
        });
      } else if (event.slot !== 'CB1' && !event.closed && snap.status.energized) {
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
          body: `${thePart(event.slot, true)} is unplugged, so its equipment gets 0 V. The other branch keeps working, because each parallel branch gets the same bus voltage.`,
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
      if (SLOTS[event.slot].partKind === 'resistor') {
        out.push({
          id: 'color-code',
          tone: 'concept',
          title: 'Reading resistor color bands',
          body: 'Bands 1 and 2 are digits, band 3 multiplies, band 4 is the tolerance. Brown, black, gold, gold = 1, 0, ×0.1, ±5% = 1.0 Ω.',
          formula: 'R = (d₁d₂) × multiplier',
        });
      }
      if (snap.status.violations.length > 0) {
        const v = snap.status.violations[0]!;
        out.push({
          id: 'protection-violation',
          tone: 'caution',
          title: 'That fuse is too big',
          body: `${thePart(v.slot, true)} protects wire rated for ${v.harnessAmps} A. A ${v.fuseAmps} A fuse would let the wire overheat before it blows. Use the original rating.`,
        });
      }
      break;

    case 'fuse-blew-again':
      out.push({
        id: 'fuse-blew-again',
        tone: 'caution',
        title: 'The new fuse blew too',
        body: `Something after ${thePart(event.slot)} still lets far too much current through. Replacing a fuse before finding out why it blew is a safety mistake, because the fault is still there. This cost 5 points. Turn off the power and look for the cause.`,
      });
      break;

    case 'fuse-blown': {
      const { fuseId, amps, ratingAmps } = event.event;
      out.push({
        id: `fuse-blown-${fuseId}`,
        tone: 'caution',
        title: `${thePart(fuseId as SlotId, true)} blew at ${formatAmps(amps)}`,
        body: `The current went over the ${ratingAmps} A rating, so the fuse melted to protect the wiring. Find out why before you replace it.`,
        formula: `${formatAmps(amps)} > ${ratingAmps} A`,
      });
      break;
    }

    case 'status': {
      const { prev, next } = event;
      if (!prev.restored && next.restored) {
        const light = next.loads.LIGHT;
        const fan = next.loads.FAN;
        out.push({
          id: 'restored',
          tone: 'success',
          title: 'Power restored',
          body: `Habitat bus: ${formatVolts(next.habBusVolts)}. Lights: ${formatAmps(light.amps)} (${formatWatts(light.watts)}). Fan: ${formatAmps(fan.amps)} (${formatWatts(fan.watts)}). Measure Point 7 to confirm, then click Finish mission.`,
          formula: 'P = V × I',
        });
      }
      const overNow = Object.values(next.loads).some((l) => l.state === 'overvoltage');
      const overBefore = Object.values(prev.loads).some((l) => l.state === 'overvoltage');
      if (overNow && !overBefore) {
        out.push({
          id: 'overvoltage',
          tone: 'caution',
          title: 'Too much voltage',
          body: 'With less resistance in line, the equipment gets more than its 26 V limit. Use the part with the rated value.',
          formula: 'V_load = V_bus × R_load ÷ (R_series + R_load)',
        });
      }
      break;
    }
  }

  return out;
}
