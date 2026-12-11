import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getPart, partsOfKind } from '../missions/engine/parts';
import { LOAD_STATE_LABEL } from '../missions/engine/simulate';
import type { SlotId } from '../missions/types';
import type { NodeId } from '../simulation/circuit';
import { useApp } from '../state/appStore';
import { useMission } from '../state/missionStore';
import { nextStep } from '../ui/common/nextStep';
import { loadTone, panelLoads, scoreWorkOrder } from '../ui/panel/ElectricalPanel';
import { METER_HELP, METER_MODES, useMeterDisplay } from '../ui/panel/meterDisplay';
import { useObjectives } from '../ui/panel/MissionLog';
import { FLOW_MIN_AMPS, hitTest, VIEW, wireAmps, type SchematicHit } from '../ui/panel/schematicLayout';
import { paintSchematic } from './schematicCanvas';
import { useTour } from '../ui/walkthrough/tours';
import { buzz } from './haptics';
import { useTourTarget } from './tourTarget';
import { Button, C, Card, Label, Overline, Rect, useFacingPlacement } from './ui';
import { VRTourCard } from './VRTour';

/**
 * The power panel, rebuilt for VR. Same mission store, same actions and the
 * same words as the desktop panel, laid out like a cockpit: the diagram in
 * front, the meter and part details angled in on the right.
 */

const MAIN_W = 1.34;
const MAIN_H = 0.92;
const SIDE_W = 0.56;
const PAD = 0.04;
const SIDE_ANGLE = -0.44; // about 25 degrees, turned in toward the player

const TONE_COLOR = { ok: C.ok, caution: C.amber, alarm: C.red, muted: C.text2 } as const;

/** Ends the mission from VR. The score appears in the headset (see VRResults). */
function finishFromVR() {
  if (scoreWorkOrder()) useApp.getState().closeOverlay();
}

export function VRPowerPanel() {
  const { position, yaw } = useFacingPlacement(1.15, 0.22);
  useEffect(() => useMission.getState().markPanelVisited(), []);
  const hinge = MAIN_W / 2 + 0.02;
  const serviceTarget = useMission((s) => s.serviceTarget);
  const touring = useMission((s) => s.walkthroughStep !== null);
  return (
    <group position={position} rotation={[0, yaw, 0]}>
      <MainCard />
      <group position={[hinge, 0, 0]} rotation={[0, SIDE_ANGLE, 0]}>
        <SideCard />
      </group>
      {/* The walkthrough gets the left wing, mirroring the meter on the right. */}
      {touring && (
        <group position={[-hinge, 0, 0]} rotation={[0, -SIDE_ANGLE, 0]}>
          <VRTourCard w={SIDE_W} align="top" position={[-SIDE_W / 2, MAIN_H / 2, 0]} />
        </group>
      )}
      {serviceTarget && <SparesCard target={serviceTarget} />}
    </group>
  );
}

function MainCard() {
  const status = useMission((s) => s.snapshot.status);
  const station = useMission((s) => s.def.station);
  const cb1 = status.energized;
  const hintsUsed = useMission((s) => s.hintsUsed.length);
  const pillX = PAD + 0.15;
  return (
    <Card w={MAIN_W} h={MAIN_H} accent={C.amber}>
      <Overline x={PAD} y={0.035}>Power panel</Overline>
      {/* Is the power on, and does each piece of equipment work? */}
      <Rect x={pillX} y={0.024} w={0.205} h={0.046} color={cb1 ? '#1d2a20' : '#2d2414'} />
      <Label x={pillX + 0.012} y={0.047} size={0.019} font="bold" anchorY="middle" color={cb1 ? C.ok : C.amber}>{cb1 ? 'Power on' : 'Power off: safe to work'}</Label>
      {panelLoads(station).map(([id, name], i) => {
        const tone = loadTone(status.loads[id]!.state, cb1);
        const x = pillX + 0.215 + i * 0.14;
        return (
          <group key={id}>
            <Rect x={x} y={0.024} w={0.13} h={0.046} color={C.bg2} />
            <Rect x={x} y={0.024} w={0.006} h={0.046} color={TONE_COLOR[tone]} />
            <Label x={x + 0.014} y={0.029} size={0.017} font="bold">{name}</Label>
            <Label x={x + 0.014} y={0.05} size={0.014} color={TONE_COLOR[tone]} font="cond">{LOAD_STATE_LABEL[status.loads[id]!.state].toUpperCase()}</Label>
          </group>
        );
      })}
      <Button label={hintsUsed > 0 ? `Hint · ${hintsUsed}` : 'Hint'} x={0.84} y={0.022} w={0.11} h={0.05} size={0.02} onPress={() => useMission.getState().requestHint()} />
      <Button label="Finish mission" tour="finish" x={0.96} y={0.022} w={0.2} h={0.05} size={0.02} tone="primary" disabled={!status.restored} onPress={finishFromVR} />
      <Button label="Close" tour="panel-close" x={MAIN_W - PAD - 0.13} y={0.022} w={0.13} h={0.05} size={0.02} onPress={closePanel} />
      <NextStep />
      <VRSchematic x={PAD} y={0.235} w={MAIN_W - PAD * 2} />
      <Explanation />
    </Card>
  );
}

function closePanel() {
  const m = useMission.getState();
  if (m.serviceTarget) m.cancelService();
  useApp.getState().closeOverlay();
}

function NextStep() {
  const objectives = useObjectives();
  const breakerOn = useMission((s) => s.snapshot.status.energized);
  const meterOnVolts = useMission((s) => s.meter.mode === 'voltage');
  const fuseBlown = useMission((s) => s.snapshot.config.blownFuses.length > 0);
  const tourStep = useMission((s) => s.walkthroughStep);
  const TOUR = useTour();
  const panelHow = useMission((s) => s.def.panelHow);
  const step = nextStep(objectives, { how: panelHow, where: 'panel', navMode: 'click', breakerOn, meterOnVolts, fuseBlown, vr: true });
  const tour = tourStep !== null ? TOUR[tourStep] : undefined;
  if (tourStep !== null && tour) {
    // The walkthrough card on the left gives the instructions; this just names the step.
    return (
      <group>
        <Rect x={PAD} y={0.09} w={MAIN_W - PAD * 2} h={0.13} color={C.bg2} />
        <Rect x={PAD} y={0.09} w={0.006} h={0.13} color={C.amber} />
        <Overline x={PAD + 0.02} y={0.103} color={C.amber}>{`Walkthrough · step ${tourStep + 1} of ${TOUR.length}`}</Overline>
        <Label x={PAD + 0.02} y={0.128} size={0.03} font="bold">{tour.title}</Label>
        <Label x={PAD + 0.02} y={0.166} size={0.021} color={C.text1}>The walkthrough card on your left says what to do.</Label>
      </group>
    );
  }
  return (
    <group>
      <Rect x={PAD} y={0.09} w={MAIN_W - PAD * 2} h={0.13} color={C.bg2} />
      <Rect x={PAD} y={0.09} w={0.006} h={0.13} color={C.amber} />
      <Overline x={PAD + 0.02} y={0.103} color={C.amber}>{`Next step · ${step.number} of ${step.total}`}</Overline>
      <Label x={PAD + 0.02} y={0.128} size={0.03} font="bold">{step.what}</Label>
      <Label x={PAD + 0.02} y={0.166} size={0.021} color={C.text1} maxWidth={MAIN_W - PAD * 2 - 0.04}>{step.how}</Label>
    </group>
  );
}

/** The latest explanation, or the hint the player asked for. */
function Explanation() {
  const hint = useMission((s) => s.currentHint);
  const notes = useMission((s) => s.notes);
  const hideOhms = useMission((s) => s.walkthroughStep !== null && !s.checksPassed.includes('ohms'));
  const note = (hideOhms ? notes.filter((n) => !n.id.startsWith('ohms-law-')) : notes)[0];
  const y = 0.775;
  if (hint) {
    return (
      <group>
        <Rect x={PAD} y={y} w={MAIN_W - PAD * 2} h={0.11} color="#2d2414" />
        <Overline x={PAD + 0.02} y={y + 0.014} color={C.amber}>Hint · −2</Overline>
        <Label x={PAD + 0.02} y={y + 0.04} size={0.022} maxWidth={MAIN_W - PAD * 2 - 0.2}>{hint.text}</Label>
        <Button label="Dismiss" x={MAIN_W - PAD - 0.15} y={y + 0.03} w={0.13} h={0.05} size={0.019} onPress={() => useMission.getState().dismissHint()} />
      </group>
    );
  }
  return (
    <group>
      <Rect x={PAD} y={y} w={MAIN_W - PAD * 2} h={0.11} color={C.bg2} />
      <Overline x={PAD + 0.02} y={y + 0.014}>Explanation</Overline>
      {note ? (
        <>
          <Label x={PAD + 0.02} y={y + 0.036} size={0.022} font="bold" color={note.tone === 'caution' ? C.amber : note.tone === 'success' ? C.ok : C.text0}>{note.title}</Label>
          <Label x={PAD + 0.02} y={y + 0.064} size={0.018} color={C.text1} maxWidth={MAIN_W - PAD * 2 - 0.04}>{note.body}</Label>
        </>
      ) : (
        <Label x={PAD + 0.02} y={y + 0.04} size={0.02} color={C.text2}>Explanations show up here as you measure.</Label>
      )}
    </group>
  );
}

/**
 * The circuit diagram, painted onto a canvas texture. The controller ray's
 * hit point is turned back into diagram coordinates, then into the same
 * test point or part the desktop diagram would have registered.
 */
function VRSchematic({ x, y, w }: { x: number; y: number; w: number }) {
  const h = (w * VIEW.h) / VIEW.w;
  const scale = 1.6;
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(VIEW.w * scale);
    canvas.height = Math.round(VIEW.h * scale);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.generateMipmaps = true;
    return { canvas, texture };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  const [hover, setHover] = useState<SchematicHit>(null);
  const target = useTourTarget();
  const spotlight = target && /^(tp|part|controller)-/.test(target) ? target : null;
  const layout = useMission((s) => s.def.schematic);
  const station = useMission((s) => s.def.station);
  const flow = useRef<number[]>([]);
  if (flow.current.length !== layout.wires.length) flow.current = layout.wires.map(() => 0);
  const dirty = useRef(true);
  const sinceFlow = useRef(0);

  // Repaint whenever the circuit, meter or hover changes.
  useEffect(() => {
    dirty.current = true;
    return useMission.subscribe((s, p) => {
      if (s.snapshot !== p.snapshot || s.selected !== p.selected || s.meter !== p.meter) dirty.current = true;
    });
  }, [hover, spotlight, layout]);
  useEffect(() => {
    void document.fonts?.ready.then(() => (dirty.current = true));
  }, []);

  useFrame(({ clock }, dt) => {
    const m = useMission.getState();
    const currents = m.snapshot.solution.currents;
    // Advance the current-flow dots; repaint about 12 times a second while current flows.
    let flowing = false;
    layout.wires.forEach((_w, i) => {
      const amps = wireAmps(layout, i, currents);
      const mag = Math.abs(amps);
      if (mag < FLOW_MIN_AMPS) return;
      flowing = true;
      const speed = Math.min(380, 70 * mag + 6);
      flow.current[i] = (flow.current[i]! - Math.sign(amps) * speed * Math.min(dt, 0.1)) % 1000;
    });
    sinceFlow.current += dt;
    // The walkthrough outline pulses, so it needs the same steady repaint.
    if (!dirty.current && !((flowing || spotlight) && sinceFlow.current > 0.08)) return;
    sinceFlow.current = 0;
    dirty.current = false;
    const ctx = canvas.getContext('2d')!;
    paintSchematic(ctx, scale, {
      layout,
      station,
      config: m.snapshot.config,
      sensors: m.snapshot.status.sensors,
      selected: m.selected,
      meter: m.meter,
      currents,
      hover,
      flowOffsets: flow.current,
      spotlight,
      pulse: 0.5 + 0.5 * Math.sin(clock.elapsedTime * 5),
    });
    texture.needsUpdate = true;
  });

  const toDiagram = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.uv ? hitTest(layout, station, e.uv.x * VIEW.w, (1 - e.uv.y) * VIEW.h) : null);
  const same = (a: SchematicHit, b: SchematicHit) => a?.kind === b?.kind && a?.id === b?.id;

  const act = (hit: SchematicHit) => {
    if (!hit) return;
    buzz();
    const m = useMission.getState();
    if (hit.kind === 'part') m.selectSlot(hit.id);
    else {
      if (m.meter.mode === 'current' || m.meter.mode === 'off') m.setMeterMode('voltage');
      m.placeProbe(hit.id as NodeId);
    }
  };

  return (
    <mesh
      name="vr-schematic"
      position={[x + w / 2, -(y + h / 2), 0.003]}
      onPointerMove={(e) => {
        e.stopPropagation();
        const hit = toDiagram(e);
        if (!same(hit, hover)) setHover(hit);
      }}
      onPointerOver={(e) => e.stopPropagation()}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        e.stopPropagation();
        act(toDiagram(e));
      }}
    >
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function SideCard() {
  return (
    <Card w={SIDE_W} h={MAIN_H} position={[SIDE_W / 2, 0, 0]}>
      <Meter />
      <Rect x={PAD} y={0.43} w={SIDE_W - PAD * 2} h={0.003} color={C.line} />
      <PartDetails />
    </Card>
  );
}

function Meter() {
  const meter = useMission((s) => s.meter);
  const reading = useMission((s) => s.reading);
  const { digits, unit, flag, location, canResetBlack } = useMeterDisplay();
  const live = reading.kind === 'live';
  const off = reading.kind === 'off';
  const bw = (SIDE_W - PAD * 2 - 0.02) / 3;
  return (
    <group>
      <Overline x={PAD} y={0.035}>Digital multimeter</Overline>
      <Rect x={PAD} y={0.065} w={SIDE_W - PAD * 2} h={0.145} color={live ? '#3a1712' : '#111a14'} />
      {!off && (
        <>
          <Label x={SIDE_W - PAD - 0.075} y={0.08} size={0.075} font="mono" anchorX="right" color={live ? C.red : '#cfe8d2'}>{digits}</Label>
          <Label x={SIDE_W - PAD - 0.065} y={0.112} size={0.03} font="mono" color={live ? C.red : '#cfe8d2'}>{unit}</Label>
          <Label x={PAD + 0.016} y={0.178} size={0.017} font="mono" color={flag ? C.amber : C.text1} maxWidth={SIDE_W - PAD * 2 - 0.03}>{flag ?? location}</Label>
        </>
      )}
      {METER_MODES.map((m, i) => (
        <Button
          key={m.mode}
          label={`${m.label}  ${m.sub}`}
          id={`meter:${m.mode}`}
          tour={`dial-${m.mode}`}
          x={PAD + i * (bw + 0.01)}
          y={0.225}
          w={bw}
          h={0.065}
          size={0.022}
          tone={meter.mode === m.mode ? 'selected' : 'secondary'}
          onPress={() => useMission.getState().setMeterMode(m.mode)}
        />
      ))}
      {canResetBlack && (
        <Button label="Measure to Ground again" x={PAD} y={0.302} w={0.3} h={0.045} size={0.017} onPress={() => useMission.getState().resetBlackProbe()} />
      )}
      <Label x={PAD} y={0.358} size={0.0175} color={C.text2} maxWidth={SIDE_W - PAD * 2}>{METER_HELP[meter.mode]}</Label>
    </group>
  );
}

function PartDetails() {
  const selected = useMission((s) => s.selected);
  const station = useMission((s) => s.def.station);
  const config = useMission((s) => s.snapshot.config);
  const blockedPulse = useMission((s) => s.blockedPulse);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (blockedPulse === 0) return;
    setBlocked(true);
    const id = window.setTimeout(() => setBlocked(false), 2600);
    return () => window.clearTimeout(id);
  }, [blockedPulse]);

  const top = 0.455;
  if (!selected) {
    return (
      <group>
        <Overline x={PAD} y={top}>Part details</Overline>
        <Label x={PAD} y={top + 0.03} size={0.02} color={C.text2} maxWidth={SIDE_W - PAD * 2}>Point at a part on the diagram and pull the trigger to measure it, see what it does, or replace it.</Label>
      </group>
    );
  }
  const slot = station.slots[selected]!;
  const isSwitch = station.switchIds.includes(selected);
  const isConnector = station.connectorIds.includes(selected);
  const isMain = selected === station.mainBreaker;
  const part = config.installed[selected] ? getPart(config.installed[selected]!) : null;
  const rows: [string, string][] = [];
  if (part) rows.push(['Part', part.spec]);
  if (slot.load) rows.push(['Needs', `${slot.load.minVolts}–${slot.load.maxVolts} V`]);
  if (slot.harnessRatingAmps) rows.push(['Wire limit', `${slot.harnessRatingAmps} A`]);
  if (isSwitch) rows.push(['Switch', config.switches[selected] ? 'On (closed)' : 'Off (open)']);
  if (isConnector) rows.push(['Plug', config.connectors[selected] ? 'Plugged in' : 'Unplugged']);
  const rowsTop = top + 0.115;
  const actionsTop = rowsTop + rows.length * 0.034 + 0.012;
  const m = useMission.getState();

  return (
    <group>
      <Label x={PAD} y={top} size={0.034} font="cond">{slot.name}</Label>
      <Label x={PAD} y={top + 0.045} size={0.0175} color={C.text1} maxWidth={SIDE_W - PAD * 2}>{slot.role}</Label>
      {rows.map(([k, v], i) => (
        <group key={k}>
          <Overline x={PAD} y={rowsTop + i * 0.034 + 0.004}>{k}</Overline>
          <Label x={PAD + 0.13} y={rowsTop + i * 0.034} size={0.019} maxWidth={SIDE_W - PAD * 2 - 0.13}>{v}</Label>
        </group>
      ))}
      {isSwitch && (
        <Button
          label={isMain ? (config.switches[selected] ? 'Turn off power' : 'Turn power back on') : config.switches[selected] ? 'Turn off (open)' : 'Turn on (close)'}
          x={PAD}
          y={actionsTop}
          w={0.24}
          h={0.055}
          size={0.019}
          tone={isMain && config.switches[selected] ? 'danger' : 'secondary'}
          tour="inspector-toggle"
          onPress={() => m.toggleSwitch(selected)}
        />
      )}
      {isConnector && (
        <Button label={config.connectors[selected] ? 'Unplug' : 'Plug back in'} tour="inspector-plug" x={PAD} y={actionsTop} w={0.2} h={0.055} size={0.019} onPress={() => m.toggleConnector(selected)} />
      )}
      {slot.partKind ? (
        <Button label="Replace…" tour="inspector-replace" x={SIDE_W - PAD - 0.2} y={actionsTop} w={0.2} h={0.055} size={0.019} onPress={() => m.requestService(selected)} />
      ) : (
        !isMain && <Label x={PAD} y={actionsTop + 0.016} size={0.017} color={C.text2}>Can’t be replaced here</Label>
      )}
      {blocked && (
        <group>
          <Rect x={PAD} y={actionsTop + 0.068} w={SIDE_W - PAD * 2} h={0.07} color="#3a1712" />
          <Label x={PAD + 0.014} y={actionsTop + 0.078} size={0.018} color="#ffd9d2" maxWidth={SIDE_W - PAD * 2 - 0.028}>Not allowed: the power is on. Turn off the main breaker first. (−5 points)</Label>
        </group>
      )}
    </group>
  );
}

/** Choosing a replacement part, floating just in front of the panel. */
function SparesCard({ target }: { target: SlotId }) {
  const config = useMission((s) => s.snapshot.config);
  const station = useMission((s) => s.def.station);
  const slot = station.slots[target]!;
  const options = partsOfKind(slot.partKind!, station.locker);
  const installed = config.installed[target];
  const W = 0.8;
  const rowH = 0.075;
  const listTop = 0.15;
  const H = listTop + options.length * rowH + 0.04;
  const { installPart, cancelService } = useMission.getState();
  return (
    <Card w={W} h={H} position={[0, 0.02, 0.08]} accent={C.amber}>
      <Overline x={PAD} y={0.035} color={C.amber}>{`Replace ${slot.tag}`}</Overline>
      <Button label="Cancel" x={W - PAD - 0.14} y={0.022} w={0.14} h={0.05} size={0.019} onPress={cancelService} />
      <Label x={PAD} y={0.085} size={0.019} color={C.text1} maxWidth={W - PAD * 2}>
        {`Power is off, so it’s safe. This part should be: ${slot.nominalPartId ? getPart(slot.nominalPartId).spec : '--'}.`}
      </Label>
      {options.map((p, i) => {
        const y = listTop + i * rowH;
        return (
          <group key={p.id}>
            <Rect x={PAD} y={y} w={W - PAD * 2} h={rowH - 0.01} color={C.bg2} />
            <Label x={PAD + 0.016} y={y + 0.012} size={0.021} font="bold">{p.name}</Label>
            <Label x={PAD + 0.016} y={y + 0.04} size={0.016} font="mono" color={C.text1}>{p.spec}</Label>
            {installed === p.id && <Label x={W - PAD - 0.27} y={y + 0.024} size={0.015} font="cond" color={C.text2}>ORIGINAL</Label>}
            <Button label="Install" id={`Install ${p.id}`} tour={`install-${p.id}`} x={W - PAD - 0.15} y={y + 0.01} w={0.135} h={0.045} size={0.018} tone="primary" onPress={() => installPart(target, p.id)} />
          </group>
        );
      })}
    </Card>
  );
}
