import { DIAGRAM } from '../engine/diagram';
import type { SchematicLayout } from '../types';

const { top: TOP, ret: RETURN, batTop: BAT_TOP, batBottom: BAT_BOTTOM } = DIAGRAM;

/**
 * The cooling loop on the panel screen. The sensor divider hangs down from
 * the main bus on the left; the pump path runs along the top to the right.
 * The thermostat sits between them, joined by dashed signal lines: it
 * reads Point 7 and works the relay.
 */
export const SCHEMATIC: SchematicLayout = {
  parts: [
    { id: 'BAT', x: 70, y: 280, orient: 'v', len: 70, symbol: 'battery' },
    { id: 'CB1', x: 185, y: TOP, orient: 'h', len: 70, symbol: 'breaker' },
    { id: 'F1', x: 310, y: TOP, orient: 'h', len: 60, symbol: 'fuse' },
    { id: 'R_REF', x: 430, y: 160, orient: 'v', len: 70, symbol: 'resistor' },
    { id: 'J4', x: 430, y: 272, orient: 'v', len: 40, symbol: 'connector' },
    { id: 'TH1', x: 430, y: 382, orient: 'v', len: 70, symbol: 'thermistor' },
    { id: 'F3', x: 540, y: TOP, orient: 'h', len: 60, symbol: 'fuse' },
    { id: 'K1', x: 760, y: TOP, orient: 'h', len: 70, symbol: 'relay' },
    { id: 'J3', x: 1080, y: 175, orient: 'v', len: 40, symbol: 'connector' },
    { id: 'PUMP', x: 1080, y: 330, orient: 'v', len: 80, symbol: 'pump' },
  ],
  testPoints: [
    { id: 'tp1', x: 118, y: TOP },
    { id: 'tp2', x: 248, y: TOP },
    { id: 'tp3', x: 372, y: TOP, caption: 'Main bus' },
    { id: 'tp4', x: 640, y: TOP },
    { id: 'tp5', x: 900, y: TOP },
    { id: 'tp6', x: 1080, y: 235 },
    { id: 'tp7', x: 430, y: 222 },
    { id: 'tp8', x: 430, y: 318 },
    { id: 'gnd', x: 250, y: RETURN },
  ],
  wires: [
    { points: [[70, BAT_TOP], [70, TOP], [150, TOP]], current: [['BAT', -1]] },
    { points: [[220, TOP], [280, TOP]], current: [['CB1', 1]] },
    { points: [[340, TOP], [430, TOP]], current: [['F1', 1]] },
    { points: [[430, TOP], [510, TOP]], current: [['F3', 1]] },
    { points: [[570, TOP], [725, TOP]], current: [['F3', 1]] },
    { points: [[795, TOP], [1080, TOP], [1080, 155]], current: [['K1', 1]] },
    { points: [[1080, 195], [1080, 290]], current: [['J3', 1]] },
    { points: [[1080, 370], [1080, RETURN], [430, RETURN]], current: [['PUMP', 1]] },
    { points: [[430, TOP], [430, 125]], current: [['R_REF', 1]] },
    { points: [[430, 195], [430, 252]], current: [['R_REF', 1]] },
    { points: [[430, 292], [430, 347]], current: [['J4', 1]] },
    { points: [[430, 417], [430, RETURN]], current: [['TH1', 1]] },
    { points: [[430, RETURN], [70, RETURN], [70, BAT_BOTTOM]], current: [['BAT', -1]] },
  ],
  junctions: [
    [430, TOP],
    [430, RETURN],
  ],
  controllers: [
    {
      sensor: 'TEMP',
      label: 'Thermostat',
      x: 800,
      y: 300,
      w: 180,
      h: 84,
      links: [
        [[438, 222], [660, 222], [660, 300], [710, 300]],
        [[760, 258], [760, 146]],
      ],
    },
  ],
};
