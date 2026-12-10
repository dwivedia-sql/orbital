import type { MeterState } from '../missions/engine/meter';
import { testPointLabel } from '../missions/engine/station';
import type { SchematicLayout, SensorStatus, SlotId, StationConfig, StationDefinition } from '../missions/types';
import {
  controllerReading,
  FLOW_MIN_AMPS,
  LOAD_LIKE,
  partBox,
  pathOf,
  valueLabel,
  VIEW,
  wireAmps,
  type SchematicHit,
  type SchematicPart,
} from '../ui/panel/schematicLayout';

/**
 * Paints the power panel diagram onto a canvas for the VR panel.
 *
 * A headset cannot show the desktop's SVG diagram, so this draws the same
 * thing (same layout data, same symbols, same colors) onto a canvas that
 * becomes a texture. It mirrors Schematic.tsx line for line; if a symbol
 * changes there, change it here too.
 */

const COLOR = {
  bg: '#0b0d10',
  wire: '#6b7279',
  flow: '#e9c27c',
  symbol: '#c9ccd0',
  hover: '#ffffff',
  junction: '#9aa1a8',
  tag: '#eceae5',
  value: '#7d8187',
  text1: '#b3b5b8',
  dotFill: '#060709',
  dotHover: '#2a2f35',
  amber: '#e3a54a',
  red: '#e2563f',
  probeBlack: '#d3d6da',
};

const COND = (px: number) => `600 ${px}px "Barlow Condensed", sans-serif`;
const MONO = (px: number) => `500 ${px}px "IBM Plex Mono", monospace`;

export interface SchematicPaintState {
  layout: SchematicLayout;
  station: StationDefinition;
  config: StationConfig;
  sensors: Record<string, SensorStatus>;
  selected: SlotId | null;
  meter: Pick<MeterState, 'mode' | 'red' | 'black' | 'clampTarget'>;
  currents: ReadonlyMap<string, number>;
  hover: SchematicHit;
  /** Dash offset per wire, advanced by the caller to animate current flow. */
  flowOffsets: number[];
  /** The walkthrough's target (`tp-tp3`, `part-R_LIM`...), outlined in pulsing amber. */
  spotlight?: string | null;
  /** 0 to 1, how far through its pulse the outline is. */
  pulse?: number;
}


function stroke(ctx: CanvasRenderingContext2D, d: string, width = 2, color = COLOR.symbol) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke(new Path2D(d));
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | null, line: string | null, width = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (line) {
    ctx.lineWidth = width;
    ctx.strokeStyle = line;
    ctx.stroke();
  }
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', spacing = '0px') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing;
  ctx.fillText(s, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/** Two-terminal symbols drawn along +x, centred on the origin (Schematic.tsx: HorizontalSymbol). */
function horizontalSymbol(ctx: CanvasRenderingContext2D, part: SchematicPart, config: StationConfig, color: string) {
  const h = part.len / 2;
  const leads = (inner: number) => stroke(ctx, `M${-h} 0 H${-inner} M${inner} 0 H${h}`, 2, color);
  switch (part.symbol) {
    case 'breaker':
    case 'switch':
    case 'relay': {
      const closed = config.switches[part.id] === true;
      const t = h - 8;
      leads(t + 3.5);
      circle(ctx, -t, 0, 3.5, COLOR.bg, color, 1.5);
      circle(ctx, t, 0, 3.5, COLOR.bg, color, 1.5);
      ctx.save();
      if (!closed) {
        ctx.translate(-t + 3, 0);
        ctx.rotate((-28 * Math.PI) / 180);
        ctx.translate(t - 3, 0);
      }
      stroke(ctx, `M${-t + 3} 0 L${t - 3} 0`, 2.5, color);
      ctx.restore();
      if (part.symbol === 'breaker') stroke(ctx, 'M-10 -10 Q0 -22 10 -10', 1.4, color);
      if (part.symbol === 'relay') {
        ctx.setLineDash([3, 3]);
        stroke(ctx, `M0 ${closed ? 2 : -6} V22`, 1.4, color);
        ctx.setLineDash([]);
      }
      return;
    }
    case 'fuse': {
      const blown = config.blownFuses.includes(part.id);
      leads(18);
      ctx.fillStyle = COLOR.bg;
      ctx.fillRect(-18, -7, 36, 14);
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.strokeRect(-18, -7, 36, 14);
      if (blown) {
        stroke(ctx, 'M-18 0 H-5 M5 0 H18', 2, color);
        stroke(ctx, 'M-4 -5 L4 5 M-4 5 L4 -5', 2, COLOR.red);
      } else stroke(ctx, 'M-18 0 L18 0', 2, color);
      return;
    }
    case 'resistor':
    case 'thermistor': {
      const z = h - 12;
      const n = 6;
      const step = (2 * z) / n;
      let d = `M${-z} 0`;
      for (let i = 0; i < n; i++) d += ` L${-z + step * (i + 0.5)} ${i % 2 ? 9 : -9}`;
      d += ` L${z} 0`;
      leads(z);
      stroke(ctx, d, 2, color);
      if (part.symbol === 'thermistor') stroke(ctx, `M${-z - 2} 15 H${-z + 6} L${z - 2} -15`, 1.4, color);
      return;
    }
    case 'connector': {
      const mated = config.connectors[part.id] === true;
      const gap = mated ? 0 : 7;
      stroke(ctx, `M${-h} 0 H${-4 - gap}`, 2, color);
      circle(ctx, -4 - gap, 0, 3, COLOR.symbol, color, 2);
      stroke(ctx, `M${7 + gap} -7 A7 7 0 0 0 ${7 + gap} 7`, 2, color);
      stroke(ctx, `M${7 + gap} 0 H${h}`, 2, color);
      return;
    }
    default:
      return;
  }
}

/** Loads and the battery, drawn vertically (Schematic.tsx: LoadSymbol). */
function loadSymbol(ctx: CanvasRenderingContext2D, part: SchematicPart, color: string) {
  const h = part.len / 2;
  const r = 22;
  if (part.symbol === 'lamp' || part.symbol === 'motor' || part.symbol === 'pump') {
    stroke(ctx, `M0 ${-h} V${-r} M0 ${r} V${h}`, 2, color);
    circle(ctx, 0, 0, r, COLOR.bg, color);
    if (part.symbol === 'lamp') {
      const k = r * 0.7;
      stroke(ctx, `M${-k} ${-k} L${k} ${k} M${-k} ${k} L${k} ${-k}`, 2, color);
    } else if (part.symbol === 'pump') {
      stroke(ctx, `M0 ${-r} L${-r * 0.82} ${r * 0.55} M0 ${-r} L${r * 0.82} ${r * 0.55}`, 2, color);
    } else {
      ctx.font = COND(22);
      ctx.fillStyle = COLOR.symbol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('M', 0, 1);
    }
    return;
  }
  if (part.symbol === 'comms') {
    stroke(ctx, `M0 ${-h} V-26 M0 26 V${h}`, 2, color);
    ctx.fillStyle = COLOR.bg;
    ctx.fillRect(-24, -26, 48, 52);
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.strokeRect(-24, -26, 48, 52);
    stroke(ctx, 'M-8 -8 L0 6 L8 -8 M0 6 V14', 1.4, color);
    stroke(ctx, 'M-13 -14 A15 15 0 0 1 13 -14', 1.4, color);
    return;
  }
  // Battery: two cells, the long plate is positive.
  stroke(ctx, `M0 ${-h} V-22 M0 22 V${h}`, 2, color);
  [-22, -8, 6, 20].forEach((y, i) => {
    const half = i % 2 ? 10 : 22;
    stroke(ctx, `M${-half} ${y} L${half} ${y}`, i % 2 ? 5 : 3, color);
  });
  text(ctx, '+', -30, -24, MONO(13), COLOR.text1);
}

function partView(ctx: CanvasRenderingContext2D, part: SchematicPart, s: SchematicPaintState) {
  const horizontal = part.orient === 'h';
  const { w: bw, h: bh } = partBox(part);
  const hovered = s.hover?.kind === 'part' && s.hover.id === part.id;
  const color = hovered ? COLOR.hover : COLOR.symbol;
  const loadLike = LOAD_LIKE.has(part.symbol);

  ctx.save();
  ctx.translate(part.x, part.y);
  if (s.selected === part.id || hovered) {
    ctx.fillStyle = hovered ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    if (s.selected === part.id) {
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = COLOR.tag;
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      ctx.setLineDash([]);
    }
  }
  if (s.meter.mode === 'current' && s.meter.clampTarget === part.id) {
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, horizontal ? bw / 2 + 4 : 34, horizontal ? 30 : bh / 2 + 4, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLOR.amber;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (loadLike) loadSymbol(ctx, part, color);
  else if (horizontal) horizontalSymbol(ctx, part, s.config, color);
  else {
    ctx.save();
    ctx.rotate(Math.PI / 2);
    horizontalSymbol(ctx, part, s.config, color);
    ctx.restore();
  }
  const align: CanvasTextAlign = horizontal ? 'center' : 'left';
  const tag = horizontal ? { x: 0, y: -31 } : { x: 34, y: -5 };
  const value = horizontal ? { x: 0, y: 38 } : { x: 34, y: 13 };
  text(ctx, s.station.slots[part.id]!.tag, tag.x, tag.y, COND(17), COLOR.tag, align, '1px');
  text(ctx, valueLabel(s.station, part.id, s.config), value.x, value.y, MONO(13), COLOR.value, align);
  ctx.restore();
}

function probePin(ctx: CanvasRenderingContext2D, x: number, y: number, red: boolean, dx: number) {
  stroke(ctx, `M${x} ${y} L${x + dx} ${y - 22}`, 2, red ? COLOR.red : COLOR.probeBlack);
  circle(ctx, x + dx, y - 26, 6, red ? COLOR.red : '#1b1e22', red ? null : COLOR.probeBlack);
}

/** Draws the whole diagram. `scale` maps diagram units to canvas pixels. */
export function paintSchematic(ctx: CanvasRenderingContext2D, scale: number, s: SchematicPaintState): void {
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = COLOR.bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  const { layout, station } = s;
  layout.wires.forEach((w) => stroke(ctx, pathOf(w.points), 2, COLOR.wire));

  // Current flow: moving dots whose speed and brightness follow the current.
  ctx.lineCap = 'round';
  ctx.setLineDash([1.5, 16]);
  layout.wires.forEach((w, i) => {
    const mag = Math.abs(wireAmps(layout, i, s.currents));
    if (mag < FLOW_MIN_AMPS) return;
    ctx.globalAlpha = 0.35 + Math.min(0.6, mag / 3);
    ctx.lineDashOffset = s.flowOffsets[i] ?? 0;
    stroke(ctx, pathOf(w.points), 3, COLOR.flow);
  });
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';

  layout.junctions.forEach(([x, y]) => circle(ctx, x, y, 4, COLOR.junction, null));
  for (const c of layout.controllers ?? []) {
    ctx.setLineDash([5, 4]);
    ctx.globalAlpha = 0.8;
    c.links.forEach((points) => stroke(ctx, pathOf(points), 1.4, COLOR.amber));
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLOR.bg;
    ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLOR.amber;
    ctx.strokeRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
    text(ctx, c.label.toUpperCase(), c.x, c.y - c.h / 2 + 20, COND(12), COLOR.value, 'center', '2px');
    const value = s.sensors[c.sensor]?.value;
    const unit = station.sensors?.find((x) => x.id === c.sensor)?.unit ?? '';
    text(ctx, controllerReading(value, unit), c.x, c.y + 10, MONO(value === null ? 18 : 24), value === null ? COLOR.red : COLOR.tag, 'center');
    const ctl = station.controllers?.find((x) => x.sensor === c.sensor);
    if (ctl) text(ctx, `ON ≥ ${ctl.onAbove} · OFF ≤ ${ctl.offBelow}`, c.x, c.y + c.h / 2 - 10, MONO(13), COLOR.value, 'center');
  }
  layout.parts.forEach((p) => partView(ctx, p, s));

  if (!s.config.switches[station.mainBreaker]) {
    const cb1 = layout.parts.find((p) => p.id === station.mainBreaker)!;
    ctx.save();
    ctx.translate(cb1.x + 18, cb1.y + 16);
    stroke(ctx, 'M0 0 L0 14', 1.5, COLOR.amber);
    ctx.fillStyle = COLOR.amber;
    ctx.fillRect(-16, 14, 32, 20);
    text(ctx, 'LOCKED', 0, 28, MONO(10), COLOR.bg, 'center');
    ctx.restore();
  }

  const showProbes = s.meter.mode === 'voltage' || s.meter.mode === 'resistance';
  for (const tp of layout.testPoints) {
    const active = s.meter.red === tp.id || (showProbes && s.meter.black === tp.id);
    const hovered = s.hover?.kind === 'testPoint' && s.hover.id === tp.id;
    circle(ctx, tp.x, tp.y, 6, hovered ? COLOR.dotHover : COLOR.dotFill, (active && showProbes) || hovered ? '#ffffff' : COLOR.text1);
    text(ctx, testPointLabel(station, tp.id), tp.x + 9, tp.y + (tp.id === 'gnd' ? 22 : 20), MONO(12.5), hovered ? '#ffffff' : COLOR.text1);
    if (tp.caption) text(ctx, tp.caption.toUpperCase(), tp.x, tp.y - 56, COND(12), COLOR.value, 'center', '2px');
  }

  if (showProbes) {
    const at = (node: string | null) => layout.testPoints.find((t) => t.id === node);
    const red = at(s.meter.red);
    const black = at(s.meter.black);
    if (red) probePin(ctx, red.x, red.y, true, -12);
    if (black) probePin(ctx, black.x, black.y, false, 12);
  }

  // The walkthrough's "select this next" outline, like the desktop spotlight.
  if (s.spotlight) {
    const k = s.pulse ?? 1;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * k;
    ctx.strokeStyle = COLOR.amber;
    ctx.lineWidth = 3;
    const grow = 3 * k;
    const tp = s.spotlight.startsWith('tp-') ? layout.testPoints.find((t) => `tp-${t.id}` === s.spotlight) : undefined;
    const part = s.spotlight.startsWith('part-') ? layout.parts.find((p) => `part-${p.id}` === s.spotlight) : undefined;
    const ctl = s.spotlight.startsWith('controller-')
      ? layout.controllers?.find((c) => `controller-${c.sensor}` === s.spotlight)
      : undefined;
    if (ctl) {
      ctx.strokeRect(ctl.x - ctl.w / 2 - 6 - grow, ctl.y - ctl.h / 2 - 6 - grow, ctl.w + 12 + grow * 2, ctl.h + 12 + grow * 2);
    } else if (tp) {
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 15 + grow, 0, Math.PI * 2);
      ctx.stroke();
    } else if (part) {
      const box = partBox(part);
      ctx.strokeRect(part.x - box.w / 2 - 4 - grow, part.y - box.h / 2 - 4 - grow, box.w + 8 + grow * 2, box.h + 8 + grow * 2);
    }
    ctx.restore();
  }
  ctx.restore();
}
