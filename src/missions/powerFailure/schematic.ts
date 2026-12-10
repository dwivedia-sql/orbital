import { DIAGRAM } from '../engine/diagram';
import type { SchematicLayout } from '../types';

const { top: TOP, ret: RETURN, batTop: BAT_TOP, batBottom: BAT_BOTTOM } = DIAGRAM;

/** Habitat Module B's power panel, as drawn on the panel screen. */
export const SCHEMATIC: SchematicLayout = {
  parts: [
    { id: 'BAT', x: 70, y: 280, orient: 'v', len: 70, symbol: 'battery' },
    { id: 'CB1', x: 185, y: TOP, orient: 'h', len: 70, symbol: 'breaker' },
    { id: 'F1', x: 310, y: TOP, orient: 'h', len: 60, symbol: 'fuse' },
    { id: 'SW_COM', x: 430, y: 190, orient: 'v', len: 60, symbol: 'switch' },
    { id: 'COMMS', x: 430, y: 340, orient: 'v', len: 80, symbol: 'comms' },
    { id: 'SW_HAB', x: 535, y: TOP, orient: 'h', len: 70, symbol: 'switch' },
    { id: 'F2', x: 660, y: TOP, orient: 'h', len: 60, symbol: 'fuse' },
    { id: 'R_LIM', x: 795, y: TOP, orient: 'h', len: 90, symbol: 'resistor' },
    { id: 'J1', x: 940, y: 180, orient: 'v', len: 40, symbol: 'connector' },
    { id: 'LIGHT', x: 940, y: 330, orient: 'v', len: 80, symbol: 'lamp' },
    { id: 'J2', x: 1080, y: 180, orient: 'v', len: 40, symbol: 'connector' },
    { id: 'FAN', x: 1080, y: 330, orient: 'v', len: 80, symbol: 'motor' },
  ],
  testPoints: [
    { id: 'tp1', x: 118, y: TOP },
    { id: 'tp2', x: 248, y: TOP },
    { id: 'tp3', x: 372, y: TOP, caption: 'Main bus' },
    { id: 'tp4', x: 430, y: 252 },
    { id: 'tp5', x: 598, y: TOP },
    { id: 'tp6', x: 722, y: TOP },
    { id: 'tp7', x: 878, y: TOP, caption: 'Habitat bus' },
    { id: 'tp8', x: 940, y: 240 },
    { id: 'tp9', x: 1080, y: 240 },
    { id: 'gnd', x: 250, y: RETURN },
  ],
  wires: [
    { points: [[70, BAT_TOP], [70, TOP], [150, TOP]], current: [['BAT', -1]] },
    { points: [[220, TOP], [280, TOP]], current: [['CB1', 1]] },
    { points: [[340, TOP], [430, TOP]], current: [['F1', 1]] },
    { points: [[430, TOP], [500, TOP]], current: [['SW_HAB', 1]] },
    { points: [[570, TOP], [630, TOP]], current: [['F2', 1]] },
    { points: [[690, TOP], [750, TOP]], current: [['R_LIM', 1]] },
    { points: [[840, TOP], [940, TOP]], current: [['R_LIM', 1]] },
    { points: [[940, TOP], [1080, TOP]], current: [['J2', 1]] },
    { points: [[430, TOP], [430, 160]], current: [['SW_COM', 1]] },
    { points: [[430, 220], [430, 300]], current: [['COMMS', 1]] },
    { points: [[430, 380], [430, RETURN]], current: [['COMMS', 1]] },
    { points: [[940, TOP], [940, 160]], current: [['J1', 1]] },
    { points: [[940, 200], [940, 290]], current: [['LIGHT', 1]] },
    { points: [[940, 370], [940, RETURN]], current: [['LIGHT', 1]] },
    { points: [[1080, TOP], [1080, 160]], current: [['J2', 1]] },
    { points: [[1080, 200], [1080, 290]], current: [['FAN', 1]] },
    { points: [[1080, 370], [1080, RETURN]], current: [['FAN', 1]] },
    { points: [[1080, RETURN], [940, RETURN]], current: [['FAN', 1]] },
    { points: [[940, RETURN], [430, RETURN]], current: [['LIGHT', 1], ['FAN', 1]] },
    { points: [[430, RETURN], [70, RETURN], [70, BAT_BOTTOM]], current: [['BAT', -1]] },
  ],
  junctions: [
    [430, TOP],
    [940, TOP],
    [430, RETURN],
    [940, RETURN],
  ],
};
