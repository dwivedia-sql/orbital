import type { ProtectionEvent } from '../../simulation/circuit';
import { formatAmps, formatOhms, formatVolts, formatWatts } from '../../lib/format';
import type { StationSnapshot, StationStatus } from './evaluate';
import { BATTERY_INTERNAL_OHMS, ratedOhms, SLOTS, SLOT_ORDER, type ConnectorId, type SlotId, type SwitchId } from './station';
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
          title: 'Voltage is a difference',
          body: 'A voltmeter compares the electric potential at its two probes. With the black probe on GND, the reading is how far the red probe’s node sits above the 0 V return bus.',
          formula: 'V = φ(red) − φ(black)',
        });

        const total = snap.status.totalAmps;
        if ((m.red === 'tp1' || m.red === 'tp3') && m.black === 'gnd' && total > 0.5) {
          out.push({
            id: 'battery-internal',
            tone: 'concept',
            title: 'Why not exactly 28.0 V?',
            body: `The battery has ${formatOhms(BATTERY_INTERNAL_OHMS)} of internal resistance. At ${formatAmps(total)}, about ${formatVolts(total * BATTERY_INTERNAL_OHMS)} is lost inside the battery before power ever reaches the panel.`,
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
              title: 'Almost zero volts across a conductor',
              body: `${SLOTS[slot].tag} is carrying current yet drops almost no voltage. By Ohm’s law, near-zero voltage at real current means near-zero resistance: this ${kind} is conducting normally.`,
              formula: 'R = V ÷ I ≈ 0',
            });
          }
          if (volts > 0.5 * snap.status.busVolts && amps < 0.01 && snap.status.busVolts > 5) {
            out.push({
              id: 'open-full-voltage',
              tone: 'concept',
              title: 'An open shows the full supply',
              body: 'No current flows through this point, so nothing else in the loop drops any voltage and nearly the entire supply appears across the gap. This is the classic signature technicians use to find an open circuit.',
            });
          }
          if (volts > 5 && amps > 0.05 && !SLOTS[slot].load) {
            out.push({
              id: 'large-drop',
              tone: 'concept',
              title: 'Where did the voltage go?',
              body: `${SLOTS[slot].tag} is dropping ${formatVolts(volts)} while current flows through it. Every volt dropped here is a volt the loads never receive. Clamp the current through the same part and Ohm’s law gives you its resistance.`,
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
            title: 'Kirchhoff’s voltage law',
            body: `Around any closed loop, the voltage drops add up to the supply. Main bus ${formatVolts(v('tp3'))} = SW-HAB ${formatVolts(v('tp3') - v('tp5'))} + F2 ${formatVolts(v('tp5') - v('tp6'))} + R-LIM ${formatVolts(v('tp6') - v('tp7'))} + habitat bus ${formatVolts(v('tp7'))}.`,
            formula: 'Σ V_drops = V_supply',
          });
        }
      }

      if (m.mode === 'current') {
        out.push({
          id: 'clamp',
          tone: 'concept',
          title: 'Measuring current without cutting wires',
          body: 'A DC clamp meter senses the magnetic field around a conductor (the Hall effect), so current can be read without breaking the circuit. In a series path, every component carries the same current.',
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
              title: 'In-circuit readings include parallel paths',
              body: 'The ohmmeter reports the resistance of every path between its probes, not just the component between them. To read a part on its own, isolate it: open a switch or disconnect a connector on one side.',
              formula: '1/R_total = 1/R₁ + 1/R₂',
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
          title: `Ohm’s law on ${SLOTS[slot].tag}`,
          body: `You measured ${formatVolts(Math.abs(v.value))} across ${SLOTS[slot].tag} while it carried ${formatAmps(Math.abs(i.value))}.${rated !== null ? ` Its rated resistance is ${formatOhms(rated)}.` : ''}`,
          formula: `R = V ÷ I = ${formatVolts(Math.abs(v.value))} ÷ ${formatAmps(Math.abs(i.value))} = ${formatOhms(r)}`,
        });
      }
      break;
    }

    case 'ohms-live':
      out.push({
        id: 'ohms-live',
        tone: 'caution',
        title: 'Ohmmeters need a dead circuit',
        body: 'An ohmmeter pushes its own tiny test current and reads the voltage it produces. On a live circuit, the circuit’s own voltage swamps that signal, and can damage the meter. Open CB-1 first.',
      });
      break;

    case 'switch':
      if (event.slot === 'CB1' && !event.closed) {
        out.push({
          id: 'lockout',
          tone: 'concept',
          title: 'Lockout / tagout',
          body: 'CB-1 is open: every conductor downstream is isolated from the battery. On a real station you would also lock the breaker and tag it so nobody re-energizes the panel mid-repair. Components can now be serviced, and the ohmmeter can be used.',
        });
      } else if (event.slot !== 'CB1' && !event.closed && snap.status.energized) {
        out.push({
          id: 'switch-interrupt',
          tone: 'concept',
          title: 'An open switch breaks continuity',
          body: 'Current needs a complete loop. With this switch open, current in its branch falls to zero, while the other parallel branches keep running.',
        });
      }
      break;

    case 'connector':
      if (!event.connected) {
        out.push({
          id: 'continuity',
          tone: 'concept',
          title: 'Parallel branches share voltage, not current',
          body: `Unplugging ${SLOTS[event.slot].tag} removes its branch from the circuit, so that load sees 0 V. The other branch barely notices, because each parallel branch sits across the same bus voltage.`,
        });
      }
      break;

    case 'service-blocked':
      out.push({
        id: 'loto-violation',
        tone: 'caution',
        title: 'Service blocked: circuit energized',
        body: 'Swapping a component on a live 28 V bus risks arcing, burns and damaged parts. Open the main breaker CB-1 first. This attempt was logged as a safety violation.',
      });
      break;

    case 'replaced':
      if (SLOTS[event.slot].partKind === 'resistor') {
        out.push({
          id: 'color-code',
          tone: 'concept',
          title: 'Reading resistor color bands',
          body: 'Bands 1 and 2 are digits, band 3 is the multiplier and band 4 the tolerance. Brown, black, gold, gold reads 1, 0, ×0.1, ±5%: a 1.0 Ω resistor.',
          formula: 'R = (d₁d₂) × multiplier',
        });
      }
      if (snap.status.violations.length > 0) {
        const v = snap.status.violations[0]!;
        out.push({
          id: 'protection-violation',
          tone: 'caution',
          title: 'Fuse oversized for its wiring',
          body: `${SLOTS[v.slot].tag} protects wiring rated for ${v.harnessAmps} A. A ${v.fuseAmps} A fuse would let that wire overheat before it ever blows. The station will not certify the repair until protection matches the harness.`,
        });
      }
      break;

    case 'fuse-blown': {
      const { fuseId, amps, ratingAmps } = event.event;
      out.push({
        id: `fuse-blown-${fuseId}`,
        tone: 'caution',
        title: `${SLOTS[fuseId as SlotId].tag} blew at ${formatAmps(amps)}`,
        body: `The current exceeded the ${ratingAmps} A rating, so the fuse element melted and opened the circuit, protecting the wiring. Work out why the current was so high before fitting a new fuse.`,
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
          title: 'Habitat systems nominal',
          body: `Habitat bus at ${formatVolts(next.habBusVolts)}. Lighting draws ${formatAmps(light.amps)} (${formatWatts(light.watts)}), the scrubber fan ${formatAmps(fan.amps)} (${formatWatts(fan.watts)}). Confirm with a measurement, then submit the work order.`,
          formula: 'P = V × I',
        });
      }
      const overNow = Object.values(next.loads).some((l) => l.state === 'overvoltage');
      const overBefore = Object.values(prev.loads).some((l) => l.state === 'overvoltage');
      if (overNow && !overBefore) {
        out.push({
          id: 'overvoltage',
          tone: 'caution',
          title: 'Overvoltage: too little series resistance',
          body: 'With less resistance ahead of the loads, less voltage is dropped before them, and they now see more than their 26 V maximum. The rated part restores the designed voltage divider.',
          formula: 'V_load = V_bus × R_load ÷ (R_series + R_load)',
        });
      }
      break;
    }
  }

  return out;
}
