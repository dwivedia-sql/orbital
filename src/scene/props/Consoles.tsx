import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { useApp } from '../../state/appStore';
import { SAFE_CABIN_C } from '../../missions/engine/cabin';
import { roomLoad } from '../../missions/engine/room';
import { LOAD_STATE_LABEL } from '../../missions/engine/simulate';
import { CO2, useMission } from '../../state/missionStore';
import type { LoadStatus } from '../../missions/types';
import { Interactable } from '../interaction/Interactable';
import { PROPS, ROOM } from '../layout';
import { indicatorMaterial, materials } from '../materials/materials';
import { motionReduced } from '../a11y';
import { paintScreenFrame, screenStyle, useLiveCanvas, type CanvasPainter } from './useLiveCanvas';

const inspect = (id: string) => () => useApp.getState().openOverlay('inspect', id);

function Screen({ texture, position, rotation, size, on = true }: {
  texture: THREE.Texture;
  position: [number, number, number];
  rotation?: [number, number, number];
  size: [number, number];
  on?: boolean;
}) {
  const m = materials();
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), [texture]);
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, -0.025]} material={m.graphiteDeep}>
        <boxGeometry args={[size[0] + 0.05, size[1] + 0.05, 0.04]} />
      </mesh>
      <mesh material={on ? mat : m.screenOff}>
        <planeGeometry args={size} />
      </mesh>
    </group>
  );
}

const co2History: number[] = [];

const paintAlarms: CanvasPainter = (ctx, w, h) => {
  const { snapshot, co2ppm } = useMission.getState();
  const s = snapshot.status;
  const [light, fan, comms] = (['LIGHT', 'FAN', 'COMMS'] as const).map((id) => roomLoad(s, id)) as [LoadStatus, LoadStatus, LoadStatus];
  co2History.push(co2ppm);
  if (co2History.length > 120) co2History.shift();

  const alarms: [string, string][] = [];
  if (light.state !== 'nominal') alarms.push(['CAUTION', `LIGHTS: ${LOAD_STATE_LABEL[light.state].toUpperCase()}`]);
  if (fan.state !== 'nominal') alarms.push(['WARNING', `CO2 FAN: ${fan.state === 'overvoltage' ? 'TOO MUCH VOLTAGE' : 'STOPPED'}`]);
  if (comms.state !== 'nominal') alarms.push(['CAUTION', 'COMMS: NO POWER']);
  if (co2ppm >= CO2.alarm) alarms.push(['WARNING', 'CO2 LEVEL TOO HIGH']);
  const { cabinTempC } = useMission.getState();
  if (cabinTempC > SAFE_CABIN_C.max) alarms.push(['WARNING', `CABIN TOO HOT: ${cabinTempC.toFixed(1)} C`]);
  if (cabinTempC < SAFE_CABIN_C.min) alarms.push(['WARNING', `CABIN TOO COLD: ${cabinTempC.toFixed(1)} C`]);
  const pump = s.loads.PUMP;
  if (pump && (pump.state === 'undervoltage' || pump.state === 'overvoltage')) alarms.push(['CAUTION', `COOLANT PUMP: ${LOAD_STATE_LABEL[pump.state].toUpperCase()}`]);
  for (const sensor of Object.values(s.sensors)) if (sensor.value === null && s.energized) alarms.push(['CAUTION', 'THERMOSTAT: SENSOR FAULT']);
  if (!s.energized) alarms.push(['ADVISORY', 'MAIN BREAKER OFF']);
  for (const v of s.violations) alarms.push(['CAUTION', `${v.slot}: FUSE TOO BIG`]);

  paintScreenFrame(ctx, w, h, 'STATION ALARMS', alarms.length ? { text: `${alarms.length} ACTIVE`, color: screenStyle.red } : { text: 'CLEAR', color: screenStyle.ok });
  alarms.slice(0, 5).forEach(([level, text], i) => {
    const y = 78 + i * 34;
    ctx.fillStyle = level === 'WARNING' ? screenStyle.red : level === 'CAUTION' ? screenStyle.amber : screenStyle.dim;
    ctx.fillRect(18, y - 12, 6, 24);
    ctx.font = screenStyle.mono(14, 500);
    ctx.fillText(level, 34, y);
    ctx.fillStyle = screenStyle.text;
    ctx.font = screenStyle.mono(15);
    ctx.fillText(text, 130, y);
  });
  if (alarms.length === 0) {
    ctx.fillStyle = screenStyle.dim;
    ctx.font = screenStyle.mono(16);
    ctx.fillText('All monitored systems nominal.', 22, 90);
  }

  // CO2 trend
  const gx = 18, gy = h - 96, gw = w - 36, gh = 76;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.strokeRect(gx, gy, gw, gh);
  const yOf = (ppm: number) => gy + gh - ((ppm - 2000) / 5500) * gh;
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(226,86,63,0.6)';
  ctx.beginPath();
  ctx.moveTo(gx, yOf(CO2.alarm));
  ctx.lineTo(gx + gw, yOf(CO2.alarm));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = screenStyle.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  co2History.forEach((v, i) => {
    const x = gx + (i / 119) * gw;
    if (i === 0) ctx.moveTo(x, yOf(v));
    else ctx.lineTo(x, yOf(v));
  });
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = screenStyle.dim;
  ctx.font = screenStyle.mono(13);
  ctx.fillText(`CO2 ${Math.round(co2ppm)} ppm`, gx + 8, gy + 16);
};

const paintPower: CanvasPainter = (ctx, w, h) => {
  const { snapshot, def } = useMission.getState();
  const s = snapshot.status;
  const branch = def.station.branch;
  paintScreenFrame(ctx, w, h, 'POWER · HAB B', s.restored ? { text: 'OK', color: screenStyle.ok } : { text: 'FAULT', color: screenStyle.amber });
  const bars: [string, number, number, number, number][] = [
    ['MAIN BUS', s.busVolts, 0, 32, 26],
    [branch.screenName, s.branchVolts, 0, 32, branch.okVolts[0]],
  ];
  bars.forEach(([label, v, , max, min], i) => {
    const y = 84 + i * 70;
    ctx.fillStyle = screenStyle.dim;
    ctx.font = screenStyle.mono(15);
    ctx.fillText(label, 20, y);
    ctx.fillStyle = v < min ? screenStyle.amber : screenStyle.text;
    ctx.font = screenStyle.mono(24, 500);
    ctx.fillText(`${v.toFixed(2)} V`, w - 150, y);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(20, y + 16, w - 40, 10);
    ctx.fillStyle = v < min ? screenStyle.amber : '#b9bcc0';
    ctx.fillRect(20, y + 16, Math.max(0, Math.min(1, v / max)) * (w - 40), 10);
    ctx.fillStyle = screenStyle.red;
    ctx.fillRect(20 + (min / max) * (w - 40), y + 12, 2, 18);
  });
  ctx.fillStyle = screenStyle.dim;
  ctx.font = screenStyle.mono(15);
  ctx.fillText('TOTAL LOAD', 20, 240);
  ctx.fillStyle = screenStyle.text;
  ctx.font = screenStyle.mono(24, 500);
  ctx.fillText(`${s.totalAmps.toFixed(2)} A`, w - 150, 240);
};

const paintComms: CanvasPainter = (ctx, w, h, t) => {
  const on = roomLoad(useMission.getState().snapshot.status, 'COMMS').state === 'nominal';
  paintScreenFrame(ctx, w, h, 'EARTH LINK', on ? { text: 'LOCKED', color: screenStyle.ok } : { text: 'NO CARRIER', color: screenStyle.red });
  ctx.strokeStyle = on ? screenStyle.text : 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < w - 40; x += 3) {
    const y = h * 0.55 + (on ? Math.sin(x * 0.05 + t * 4) * 24 * Math.sin(x * 0.011 + t) : 0);
    if (x === 0) ctx.moveTo(20 + x, y);
    else ctx.lineTo(20 + x, y);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = screenStyle.dim;
  ctx.font = screenStyle.mono(15);
  ctx.fillText(on ? 'SIGNAL DELAY 1.28 s' : 'RADIO HAS NO POWER', 20, h - 28);
};

export function CentralConsole() {
  const m = materials();
  const alarms = useLiveCanvas(512, 320, paintAlarms, 500);
  const power = useLiveCanvas(512, 320, paintPower, 300);
  const comms = useLiveCanvas(512, 320, paintComms, 120);
  const commsOn = useMission((s) => roomLoad(s.snapshot.status, 'COMMS').state === 'nominal');
  const { x, z } = PROPS.console;
  return (
    <Interactable id="telemetry" label="Status screens" verb="Look closer" onInteract={inspect('telemetry')}>
      <group position={[x, 0, z]}>
        <RoundedBox args={[2.6, 0.82, 0.9]} radius={0.03} smoothness={3} position={[0, 0.41, 0]} material={m.graphite} castShadow receiveShadow />
        <mesh position={[0, 0.83, 0.12]} rotation={[-0.18, 0, 0]} material={m.graphiteDeep}>
          <boxGeometry args={[2.5, 0.03, 0.6]} />
        </mesh>
        <Screen texture={power} position={[-0.88, 1.2, -0.18]} rotation={[-0.12, 0.28, 0]} size={[0.78, 0.49]} />
        <Screen texture={alarms} position={[0, 1.22, -0.26]} rotation={[-0.12, 0, 0]} size={[0.86, 0.54]} />
        <Screen texture={comms} position={[0.88, 1.2, -0.18]} rotation={[-0.12, -0.28, 0]} size={[0.78, 0.49]} on={commsOn} />
        {[-0.86, 0, 0.86].map((dx) => (
          <group key={dx} position={[dx, 0.46, 0.452]}>
            <mesh material={m.paintedGrey}>
              <boxGeometry args={[0.78, 0.5, 0.01]} />
            </mesh>
            {Array.from({ length: 5 }, (_, i) => (
              <mesh key={i} position={[0, -0.14 + i * 0.07, 0.007]} material={m.graphiteDeep}>
                <boxGeometry args={[0.5, 0.022, 0.006]} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 0.06, 0.455]} material={m.rubber}>
          <boxGeometry args={[2.56, 0.12, 0.02]} />
        </mesh>
      </group>
    </Interactable>
  );
}

export function CommsStation() {
  const m = materials();
  const tex = useLiveCanvas(512, 320, paintComms, 120);
  const on = useMission((s) => roomLoad(s.snapshot.status, 'COMMS').state === 'nominal');
  const { x, z, width, depth } = PROPS.comms;
  return (
    <Interactable id="comms" label="Comms relay" verb="Look closer" onInteract={inspect('comms')}>
      <group position={[x, 0, z]} rotation={[0, Math.PI, 0]}>
        <RoundedBox args={[width, 0.78, depth]} radius={0.02} smoothness={3} position={[0, 0.39, 0]} material={m.graphite} castShadow receiveShadow />
        <Screen texture={tex} position={[-0.5, 1.28, 0.1]} rotation={[-0.1, 0, 0]} size={[0.9, 0.56]} on={on} />
        <Screen texture={tex} position={[0.5, 1.28, 0.1]} rotation={[-0.1, 0, 0]} size={[0.9, 0.56]} on={on} />
        <mesh position={[0, 1.85, 0.35]} material={m.steel}>
          <boxGeometry args={[2.2, 0.04, 0.3]} />
        </mesh>
      </group>
    </Interactable>
  );
}

/** Server racks with status LEDs that go dark when the comms branch loses power. */
export function ServerRacks() {
  const m = materials();
  const led = useMemo(() => indicatorMaterial('#9fd4ff'), []);
  const amber = useMemo(() => indicatorMaterial('#e3a54a'), []);
  useFrame(({ clock }) => {
    const on = roomLoad(useMission.getState().snapshot.status, 'COMMS').state === 'nominal';
    const still = motionReduced();
    led.emissiveIntensity = on ? (still ? 1.6 : 1.6 + Math.sin(clock.elapsedTime * 13) * 0.8) : 0;
    amber.emissiveIntensity = on ? (still || Math.sin(clock.elapsedTime * 2.3) > 0.6 ? 2 : 0.3) : 0;
  });
  const { x, z } = PROPS.racks;
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI, 0]}>
      {[-0.72, 0, 0.72].map((dx) => (
        <group key={dx} position={[dx, 0, 0]}>
          <RoundedBox args={[0.68, 2.1, 0.85]} radius={0.015} smoothness={2} position={[0, 1.05, 0]} material={m.graphiteDeep} castShadow />
          {Array.from({ length: 9 }, (_, i) => (
            <group key={i} position={[0, 0.3 + i * 0.2, 0.43]}>
              <mesh material={m.graphite}>
                <boxGeometry args={[0.6, 0.16, 0.01]} />
              </mesh>
              <mesh position={[-0.22, 0, 0.008]} material={i % 3 === 0 ? amber : led}>
                <boxGeometry args={[0.02, 0.02, 0.005]} />
              </mesh>
              <mesh position={[-0.17, 0, 0.008]} material={led}>
                <boxGeometry args={[0.02, 0.02, 0.005]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Low cabinet and handrail beneath the observation window. */
export function ObservationBench() {
  const m = materials();
  const { width, depth } = PROPS.bench;
  return (
    <Interactable id="window" label="Window" verb="Look outside" onInteract={inspect('window')}>
      <group position={[0, 0, ROOM.minZ + depth / 2]}>
        <RoundedBox args={[width, 0.8, depth]} radius={0.02} smoothness={2} position={[0, 0.4, 0]} material={m.graphite} castShadow receiveShadow />
        <mesh position={[0, 0.81, 0]} material={m.paintedGrey}>
          <boxGeometry args={[width, 0.02, depth]} />
        </mesh>
        <mesh position={[0, 0.98, depth / 2 - 0.04]} rotation={[0, 0, Math.PI / 2]} material={m.aluminium}>
          <cylinderGeometry args={[0.022, 0.022, width - 0.2, 12]} />
        </mesh>
        {[-3.6, -1.2, 1.2, 3.6].map((dx) => (
          <mesh key={dx} position={[dx, 0.9, depth / 2 - 0.04]} material={m.aluminium}>
            <cylinderGeometry args={[0.015, 0.015, 0.16, 8]} />
          </mesh>
        ))}
      </group>
    </Interactable>
  );
}
