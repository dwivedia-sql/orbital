/**
 * Every spare part on the station. Each mission's station lists the ones
 * in its own locker (StationDefinition.locker).
 *
 * Resistor color bands follow the standard 4-band code:
 * digit, digit, multiplier, tolerance. Gold multiplier is ×0.1 and silver
 * is ×0.01, which is how sub-10 Ω values are marked.
 */

export type PartKind =
  | 'resistor'
  | 'fuse'
  | 'switch'
  | 'connector'
  | 'lighting-module'
  | 'fan-motor'
  | 'comms-unit'
  | 'thermistor'
  | 'relay'
  | 'pump-motor';

export type BandColor =
  | 'black' | 'brown' | 'red' | 'orange' | 'yellow' | 'green'
  | 'blue' | 'violet' | 'grey' | 'white' | 'gold' | 'silver';

export interface Part {
  id: string;
  kind: PartKind;
  name: string;
  spec: string;
  ohms?: number;
  ratingAmps?: number;
  bands?: [BandColor, BandColor, BandColor, BandColor];
}

export const PARTS: Record<string, Part> = {
  'res-0r10': {
    id: 'res-0r10',
    kind: 'resistor',
    name: 'Wirewound resistor 0.10 Ω',
    spec: '0.10 Ω ±5% · 50 W',
    ohms: 0.1,
    bands: ['brown', 'black', 'silver', 'gold'],
  },
  'res-1r0': {
    id: 'res-1r0',
    kind: 'resistor',
    name: 'Wirewound resistor 1.0 Ω',
    spec: '1.0 Ω ±5% · 50 W',
    ohms: 1.0,
    bands: ['brown', 'black', 'gold', 'gold'],
  },
  'res-4r7': {
    id: 'res-4r7',
    kind: 'resistor',
    name: 'Wirewound resistor 4.7 Ω',
    spec: '4.7 Ω ±5% · 50 W',
    ohms: 4.7,
    bands: ['yellow', 'violet', 'gold', 'gold'],
  },
  'res-10r': {
    id: 'res-10r',
    kind: 'resistor',
    name: 'Wirewound resistor 10 Ω',
    spec: '10 Ω ±5% · 50 W',
    ohms: 10,
    bands: ['brown', 'black', 'black', 'gold'],
  },
  'res-4k7': {
    id: 'res-4k7',
    kind: 'resistor',
    name: 'Precision resistor 4.7 kΩ',
    spec: '4.7 kΩ ±1% · 0.25 W',
    ohms: 4700,
    bands: ['yellow', 'violet', 'red', 'brown'],
  },
  'res-10k': {
    id: 'res-10k',
    kind: 'resistor',
    name: 'Precision resistor 10 kΩ',
    spec: '10 kΩ ±1% · 0.25 W',
    ohms: 10000,
    bands: ['brown', 'black', 'orange', 'brown'],
  },
  'res-22k': {
    id: 'res-22k',
    kind: 'resistor',
    name: 'Precision resistor 22 kΩ',
    spec: '22 kΩ ±1% · 0.25 W',
    ohms: 22000,
    bands: ['red', 'red', 'orange', 'brown'],
  },
  'fuse-2a': {
    id: 'fuse-2a',
    kind: 'fuse',
    name: 'Cartridge fuse 2 A',
    spec: '2 A fast-acting · 32 V',
    ratingAmps: 2,
  },
  'fuse-5a': {
    id: 'fuse-5a',
    kind: 'fuse',
    name: 'Cartridge fuse 5 A',
    spec: '5 A fast-acting · 32 V',
    ratingAmps: 5,
  },
  'fuse-10a': {
    id: 'fuse-10a',
    kind: 'fuse',
    name: 'Cartridge fuse 10 A',
    spec: '10 A fast-acting · 32 V',
    ratingAmps: 10,
  },
  'fuse-15a': {
    id: 'fuse-15a',
    kind: 'fuse',
    name: 'Cartridge fuse 15 A',
    spec: '15 A fast-acting · 32 V',
    ratingAmps: 15,
  },
  'sw-spst': {
    id: 'sw-spst',
    kind: 'switch',
    name: 'Toggle switch',
    spec: '15 A · 28 V · sealed',
  },
  'conn-circ': {
    id: 'conn-circ',
    kind: 'connector',
    name: 'Circular connector, 8-pin',
    spec: 'Gold-plated contacts · 13 A per pin',
  },
  'mod-light': {
    id: 'mod-light',
    kind: 'lighting-module',
    name: 'Cabin lighting array',
    spec: '24 V · 48 W · 12 Ω equivalent',
    ohms: 12,
  },
  'mod-fan': {
    id: 'mod-fan',
    kind: 'fan-motor',
    name: 'CO₂ scrubber fan motor',
    spec: '24 V · 36 W · 16 Ω equivalent',
    ohms: 16,
  },
  'ntc-10k': {
    id: 'ntc-10k',
    kind: 'thermistor',
    name: 'NTC thermistor 10 kΩ',
    spec: '10 kΩ at 25 °C · B 3950 · less resistance when warmer',
    ohms: 10000,
  },
  'relay-10a': {
    id: 'relay-10a',
    kind: 'relay',
    name: 'Power relay',
    spec: '28 V coil · 10 A contacts · normally open',
  },
  'mod-pump': {
    id: 'mod-pump',
    kind: 'pump-motor',
    name: 'Coolant pump motor',
    spec: '28 V · 56 W · 14 Ω equivalent',
    ohms: 14,
  },
  'mod-comms': {
    id: 'mod-comms',
    kind: 'comms-unit',
    name: 'Comms relay unit',
    spec: '28 V · 11 W · 70 Ω equivalent',
    ohms: 70,
  },
};

/** Parts of one family, limited to a station's locker when one is given. */
export function partsOfKind(kind: PartKind, locker?: readonly string[]): Part[] {
  return Object.values(PARTS).filter((p) => p.kind === kind && (!locker || locker.includes(p.id)));
}

export function getPart(id: string): Part {
  const part = PARTS[id];
  if (!part) throw new Error(`Unknown part: ${id}`);
  return part;
}

const BAND_DIGIT: Partial<Record<BandColor, number>> = {
  black: 0, brown: 1, red: 2, orange: 3, yellow: 4, green: 5, blue: 6, violet: 7, grey: 8, white: 9,
};
const BAND_TOLERANCE: Partial<Record<BandColor, string>> = { brown: '±1%', red: '±2%', gold: '±5%', silver: '±10%' };

/** How a resistor's bands spell its value: "Brown, black, orange, gold = 1, 0, ×1000, ±5%". */
export function readBands(part: Part): string | null {
  if (!part.bands) return null;
  const [d1, d2, m, t] = part.bands;
  const mult = m === 'gold' ? '0.1' : m === 'silver' ? '0.01' : String(10 ** (BAND_DIGIT[m] ?? 0));
  const names = part.bands.map((b, i) => (i === 0 ? b[0]!.toUpperCase() + b.slice(1) : b)).join(', ');
  return `${names} = ${BAND_DIGIT[d1]}, ${BAND_DIGIT[d2]}, ×${mult}, ${BAND_TOLERANCE[t] ?? ''}`.trim();
}
