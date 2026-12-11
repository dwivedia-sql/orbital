import { useEffect, useRef, type ReactNode } from 'react';
import type { NodeId } from '../../simulation/circuit';
import { testPointLabel } from '../../missions/engine/station';
import type { SchematicController, SchematicLayout, SlotId, StationConfig, StationDefinition } from '../../missions/types';
import { useMission } from '../../state/missionStore';
import {
  controllerReading,
  FLOW_MIN_AMPS,
  labelBox,
  LOAD_LIKE,
  pathOf,
  partBox,
  valueLabel,
  VIEW,
  wireAmps,
  type SchematicPart,
} from './schematicLayout';

const FLOW_PX_PER_AMP = 70;
const FLOW_MAX = 380;

/**
 * Animated current flow. Runs its own requestAnimationFrame loop and writes
 * dash offsets directly to the DOM, so the 60 fps animation never triggers
 * a React render.
 */
function CurrentFlow({ layout }: { layout: SchematicLayout }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  const offsets = useRef<number[]>(layout.wires.map(() => 0));

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const currents = useMission.getState().snapshot.solution.currents;
      layout.wires.forEach((_w, i) => {
        const el = refs.current[i];
        if (!el) return;
        const amps = wireAmps(layout, i, currents);
        const mag = Math.abs(amps);
        if (mag < FLOW_MIN_AMPS) {
          el.style.opacity = '0';
          return;
        }
        const speed = Math.min(FLOW_MAX, FLOW_PX_PER_AMP * mag + 6);
        offsets.current[i] = (offsets.current[i]! - Math.sign(amps) * speed * dt) % 1000;
        el.style.strokeDashoffset = String(offsets.current[i]);
        el.style.opacity = String(0.35 + Math.min(0.6, mag / 3));
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [layout]);

  return (
    <g className="sch-flow" pointerEvents="none">
      {layout.wires.map((w, i) => (
        <path
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          d={pathOf(w.points)}
        />
      ))}
    </g>
  );
}

/** Draws a two-terminal symbol along +x, centred at the origin. */
function HorizontalSymbol({ part, config }: { part: SchematicPart; config: StationConfig }) {
  const h = part.len / 2;
  const leads = (inner: number) => <path d={`M${-h} 0 H${-inner} M${inner} 0 H${h}`} />;

  switch (part.symbol) {
    case 'breaker':
    case 'switch':
    case 'relay': {
      const closed = config.switches[part.id] === true;
      const t = h - 8;
      return (
        <g>
          {leads(t + 3.5)}
          <circle cx={-t} cy={0} r={3.5} className="sch-terminal" />
          <circle cx={t} cy={0} r={3.5} className="sch-terminal" />
          <line x1={-t + 3} y1={0} x2={t - 3} y2={0} className="sch-blade"
            transform={closed ? undefined : `rotate(-28 ${-t + 3} 0)`} />
          {part.symbol === 'breaker' && <path d={`M${-10} -10 Q0 -22 10 -10`} className="sch-thin" />}
          {/* The relay's coil pulls the blade: the dashed stub meets the thermostat's signal line. */}
          {part.symbol === 'relay' && <path d={`M0 ${closed ? 2 : -6} V22`} className="sch-thin sch-dash" />}
        </g>
      );
    }
    case 'fuse': {
      const blown = config.blownFuses.includes(part.id);
      return (
        <g>
          {leads(18)}
          <rect x={-18} y={-7} width={36} height={14} className="sch-body" />
          {blown ? <path d="M-18 0 H-5 M5 0 H18" /> : <line x1={-18} y1={0} x2={18} y2={0} />}
          {blown && <path d="M-4 -5 L4 5 M-4 5 L4 -5" className="sch-alarm" />}
        </g>
      );
    }
    case 'resistor':
    case 'thermistor': {
      const z = h - 12;
      const n = 6;
      const step = (2 * z) / n;
      let d = `M${-z} 0`;
      for (let i = 0; i < n; i++) d += ` L${-z + step * (i + 0.5)} ${i % 2 ? 9 : -9}`;
      d += ` L${z} 0`;
      return (
        <g>
          {leads(z)}
          <path d={d} />
          {/* A thermistor: the slash with a foot means "this resistance changes with temperature". */}
          {part.symbol === 'thermistor' && <path d={`M${-z - 2} 15 H${-z + 6} L${z - 2} -15`} className="sch-thin" />}
        </g>
      );
    }
    case 'connector': {
      const mated = config.connectors[part.id] === true;
      const gap = mated ? 0 : 7;
      return (
        <g>
          <path d={`M${-h} 0 H${-4 - gap}`} />
          <circle cx={-4 - gap} cy={0} r={3} className="sch-fill" />
          <path d={`M${7 + gap} -7 A7 7 0 0 0 ${7 + gap} 7`} />
          <path d={`M${7 + gap} 0 H${h}`} />
        </g>
      );
    }
    default:
      return null;
  }
}

function LoadSymbol({ part }: { part: SchematicPart }) {
  const h = part.len / 2;
  const r = 22;
  const leads = <path d={`M0 ${-h} V${-r} M0 ${r} V${h}`} />;
  if (part.symbol === 'lamp') {
    const k = r * 0.7;
    return (
      <g>
        {leads}
        <circle r={r} className="sch-body" />
        <path d={`M${-k} ${-k} L${k} ${k} M${-k} ${k} L${k} ${-k}`} />
      </g>
    );
  }
  if (part.symbol === 'motor') {
    return (
      <g>
        {leads}
        <circle r={r} className="sch-body" />
        <text className="sch-glyph" y={1}>M</text>
      </g>
    );
  }
  if (part.symbol === 'pump') {
    // A pump: a circle with a triangle pointing the way the coolant flows.
    return (
      <g>
        {leads}
        <circle r={r} className="sch-body" />
        <path d={`M0 ${-r} L${-r * 0.82} ${r * 0.55} M0 ${-r} L${r * 0.82} ${r * 0.55}`} />
      </g>
    );
  }
  if (part.symbol === 'comms') {
    return (
      <g>
        <path d={`M0 ${-h} V-26 M0 26 V${h}`} />
        <rect x={-24} y={-26} width={48} height={52} className="sch-body" />
        <path d="M-8 -8 L0 6 L8 -8 M0 6 V14" className="sch-thin" />
        <path d="M-13 -14 A15 15 0 0 1 13 -14" className="sch-thin" />
      </g>
    );
  }
  // battery: two cells, long plate positive
  return (
    <g>
      <path d={`M0 ${-h} V-22 M0 22 V${h}`} />
      {[-22, -8, 6, 20].map((y, i) => (
        <line key={y} x1={i % 2 ? -10 : -22} x2={i % 2 ? 10 : 22} y1={y} y2={y} className={i % 2 ? 'sch-plate-thin' : 'sch-plate'} />
      ))}
      <text className="sch-small" x={-30} y={-24}>+</text>
    </g>
  );
}

function PartView({ part, station, config, selected, clamped, onSelect }: {
  part: SchematicPart;
  station: StationDefinition;
  config: StationConfig;
  selected: boolean;
  clamped: boolean;
  onSelect: (id: SlotId) => void;
}) {
  const slot = station.slots[part.id]!;
  const horizontal = part.orient === 'h';
  const { w: bw, h: bh } = partBox(part);
  const isLoadLike = LOAD_LIKE.has(part.symbol);

  let symbol: ReactNode;
  if (isLoadLike) symbol = <LoadSymbol part={part} />;
  else if (horizontal) symbol = <HorizontalSymbol part={part} config={config} />;
  else symbol = <g transform="rotate(90)"><HorizontalSymbol part={part} config={config} /></g>;

  const anchor: 'middle' | 'start' = horizontal ? 'middle' : 'start';
  const labelPos = horizontal
    ? { tag: { x: 0, y: -31 }, value: { x: 0, y: 38 } }
    : { tag: { x: 34, y: -5 }, value: { x: 34, y: 13 } };

  return (
    <g
      transform={`translate(${part.x} ${part.y})`}
      className={`sch-part ${selected ? 'selected' : ''}`}
      data-tour={`part-${part.id}`}
      onClick={() => onSelect(part.id)}
      role="button"
      tabIndex={0}
      aria-label={slot.name}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(part.id)}
    >
      <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} className="sch-hit" />
      {selected && <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} className="sch-select" />}
      {clamped && <ellipse rx={horizontal ? bw / 2 + 4 : 34} ry={horizontal ? 30 : bh / 2 + 4} className="sch-clamp" />}
      <g className="sch-symbol">{symbol}</g>
      <text className="sch-tag" x={labelPos.tag.x} y={labelPos.tag.y} textAnchor={anchor}>{slot.tag}</text>
      <text className="sch-value" x={labelPos.value.x} y={labelPos.value.y} textAnchor={anchor}>{valueLabel(station, part.id, config)}</text>
    </g>
  );
}

/** A controller and its signal lines: what it believes is what the player has to question. */
function ControllerBox({ c }: { c: SchematicController }) {
  const sensor = useMission((s) => s.snapshot.status.sensors[c.sensor]);
  const unit = useMission((s) => s.def.station.sensors?.find((x) => x.id === c.sensor)?.unit ?? '');
  const controller = useMission((s) => s.def.station.controllers?.find((x) => x.sensor === c.sensor));
  const fault = sensor?.value === null;
  return (
    <g className="sch-controller" pointerEvents="none">
      {c.links.map((points, i) => <path key={i} d={pathOf(points)} className="sch-signal" />)}
      {/* The tour outlines the box alone, not the signal lines around it. */}
      <rect
        x={c.x - c.w / 2}
        y={c.y - c.h / 2}
        width={c.w}
        height={c.h}
        rx={6}
        className="sch-controller-box"
        data-tour={`controller-${c.sensor}`}
      />
      <text x={c.x} y={c.y - c.h / 2 + 20} textAnchor="middle" className="sch-caption">{c.label.toUpperCase()}</text>
      <text x={c.x} y={c.y + 10} textAnchor="middle" className={`sch-reading ${fault ? 'fault' : ''}`}>
        {controllerReading(sensor?.value, unit)}
      </text>
      {controller && (
        <text x={c.x} y={c.y + c.h / 2 - 10} textAnchor="middle" className="sch-value">
          ON ≥ {controller.onAbove} · OFF ≤ {controller.offBelow}
        </text>
      )}
    </g>
  );
}

function ProbePin({ x, y, color, dx }: { x: number; y: number; color: 'red' | 'black'; dx: number }) {
  return (
    <g className={`sch-probe ${color}`} pointerEvents="none">
      <line x1={x} y1={y} x2={x + dx} y2={y - 22} />
      <circle cx={x + dx} cy={y - 26} r={6} />
    </g>
  );
}

export function Schematic() {
  const layout = useMission((s) => s.def.schematic);
  const station = useMission((s) => s.def.station);
  const config = useMission((s) => s.snapshot.config);
  const selected = useMission((s) => s.selected);
  const meter = useMission((s) => s.meter);
  const selectSlot = useMission((s) => s.selectSlot);
  const placeProbe = useMission((s) => s.placeProbe);
  const setMeterMode = useMission((s) => s.setMeterMode);

  const onTestPoint = (node: NodeId) => {
    if (meter.mode === 'current' || meter.mode === 'off') setMeterMode('voltage');
    placeProbe(node);
  };

  const probeAt = (node: NodeId | null) => layout.testPoints.find((t) => t.id === node);
  const showProbes = meter.mode === 'voltage' || meter.mode === 'resistance';
  const red = showProbes ? probeAt(meter.red) : undefined;
  const black = showProbes ? probeAt(meter.black) : undefined;
  const main = layout.parts.find((p) => p.id === station.mainBreaker)!;

  return (
    <svg className="schematic" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMid meet">
      <g className="sch-wires">
        {layout.wires.map((w, i) => <path key={i} d={pathOf(w.points)} />)}
      </g>
      <CurrentFlow key={layout.wires.length + station.slotOrder.join()} layout={layout} />
      {layout.junctions.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={4} className="sch-junction" />)}
      {layout.controllers?.map((c) => <ControllerBox key={c.sensor} c={c} />)}

      {layout.parts.map((p) => (
        <PartView
          key={p.id}
          part={p}
          station={station}
          config={config}
          selected={selected === p.id}
          clamped={meter.mode === 'current' && meter.clampTarget === p.id}
          onSelect={selectSlot}
        />
      ))}

      {!config.switches[station.mainBreaker] && (
        // Hangs below the breaker's OPEN label so both stay readable.
        <g transform={`translate(${main.x + 24} ${main.y + 16})`} className="sch-loto" pointerEvents="none">
          <line x1={0} y1={0} x2={0} y2={30} />
          <rect x={-28} y={30} width={56} height={22} />
          <text x={0} y={45}>LOCKED</text>
        </g>
      )}

      {layout.testPoints.map((tp) => {
        const active = meter.red === tp.id || (showProbes && meter.black === tp.id);
        return (
          <g
            key={tp.id}
            className={`sch-tp ${active && showProbes ? 'active' : ''}`}
            data-tour={`tp-${tp.id}`}
            transform={`translate(${tp.x} ${tp.y})`}
            onClick={() => onTestPoint(tp.id)}
            role="button"
            tabIndex={0}
            aria-label={testPointLabel(station, tp.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onTestPoint(tp.id)}
          >
            {/* Two tight hit areas, the dot and its label, so the label is clickable without
                overlapping the neighbouring parts on the wire. */}
            <circle r={13} className="sch-hit" />
            <rect x={4} y={4} width={labelBox(station, tp.id).w} height={labelBox(station, tp.id).h} className="sch-hit" />
            <circle r={6} className="sch-tp-dot" />
            <text x={9} y={tp.id === 'gnd' ? 22 : 20} className="sch-tp-label">{testPointLabel(station, tp.id)}</text>
          </g>
        );
      })}

      {/* Captions sit outside the clickable test-point groups so they don't stretch the click area. */}
      <g pointerEvents="none">
        {layout.testPoints.filter((tp) => tp.caption).map((tp) => (
          <text key={tp.id} x={tp.x} y={tp.y - 56} className="sch-caption" textAnchor="middle">{tp.caption}</text>
        ))}
      </g>

      {red && <ProbePin x={red.x} y={red.y} color="red" dx={-12} />}
      {black && <ProbePin x={black.x} y={black.y} color="black" dx={12} />}
    </svg>
  );
}
