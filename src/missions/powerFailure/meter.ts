import {
  GROUND,
  measureCurrent,
  measureResistance,
  measureVoltage,
  type Netlist,
  type NodeId,
  type Solution,
} from '../../simulation/circuit';

export type MeterMode = 'off' | 'voltage' | 'current' | 'resistance';

export interface MeterState {
  mode: MeterMode;
  red: NodeId | null;
  black: NodeId;
  /** Element inside the clamp jaws in current mode. */
  clampTarget: string | null;
  activeProbe: 'red' | 'black';
  /**
   * True only when the student deliberately placed the black probe. Until
   * then, placing the red probe on a test point measures node voltage
   * against GND, which is what a technician means by "check TP7".
   */
  blackPinned: boolean;
}

export const INITIAL_METER: MeterState = {
  mode: 'voltage',
  red: null,
  black: GROUND,
  clampTarget: null,
  activeProbe: 'red',
  blackPinned: false,
};

export type MeterReading =
  | { kind: 'off' }
  | { kind: 'idle'; prompt: string }
  | { kind: 'voltage'; volts: number }
  | { kind: 'current'; amps: number }
  | { kind: 'resistance'; ohms: number | null }
  | { kind: 'live' }
  | { kind: 'floating' };

/** Any probe seeing more than this is treated as energized by the ohmmeter guard. */
const LIVE_THRESHOLD_VOLTS = 0.5;

export function readMeter(meter: MeterState, netlist: Netlist, solution: Solution): MeterReading {
  switch (meter.mode) {
    case 'off':
      return { kind: 'off' };

    case 'voltage': {
      if (!meter.red) return { kind: 'idle', prompt: 'Place the red probe on a test point' };
      const r = measureVoltage(solution, meter.red, meter.black);
      return r.kind === 'value' ? { kind: 'voltage', volts: r.volts } : { kind: 'floating' };
    }

    case 'current': {
      if (!meter.clampTarget) return { kind: 'idle', prompt: 'Select a component to clamp' };
      // Shown as a magnitude, as if the clamp were oriented with the current.
      return { kind: 'current', amps: Math.abs(measureCurrent(solution, meter.clampTarget)) };
    }

    case 'resistance': {
      if (!meter.red) return { kind: 'idle', prompt: 'Place the red probe on a test point' };
      const v = (n: NodeId) => Math.abs(solution.voltages.get(n) ?? 0);
      if (v(meter.red) > LIVE_THRESHOLD_VOLTS || v(meter.black) > LIVE_THRESHOLD_VOLTS) {
        return { kind: 'live' };
      }
      const r = measureResistance(netlist, meter.red, meter.black);
      return { kind: 'resistance', ohms: r.kind === 'value' ? r.ohms : null };
    }
  }
}

/** Identifies what is being measured, so repeated identical readings are logged once. */
export function meterConfigKey(meter: MeterState): string | null {
  if (meter.mode === 'current') return meter.clampTarget ? `A:${meter.clampTarget}` : null;
  if (meter.mode === 'voltage' || meter.mode === 'resistance') {
    return meter.red ? `${meter.mode === 'voltage' ? 'V' : 'R'}:${meter.red}:${meter.black}` : null;
  }
  return null;
}
