import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useCallback, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { roomLoad } from '../../missions/engine/room';
import { LOAD_STATE_LABEL } from '../../missions/engine/simulate';
import type { LoadState } from '../../missions/types';
import { Interactable } from '../interaction/Interactable';
import { PROPS, ROOM } from '../layout';
import { indicatorMaterial, materials } from '../materials/materials';
import { alarmColor, cautionColor, motionReduced, okColor } from '../a11y';
import { signTexture } from '../materials/textures';
import { paintScreenFrame, screenStyle, useLiveCanvas, type CanvasPainter } from './useLiveCanvas';

const LED_COLORS: Record<LoadState, string> = {
  nominal: '#8fe3a8',
  undervoltage: '#e3a54a',
  overvoltage: '#e2563f',
  offline: '#000000',
  standby: '#000000',
};

function Led({ position, state }: { position: [number, number, number]; state: LoadState }) {
  const material = useMemo(() => indicatorMaterial('#ffffff'), []);
  useFrame(({ clock }) => {
    material.emissive.set(state === 'nominal' ? okColor() : state === 'overvoltage' ? alarmColor() : state === 'undervoltage' ? cautionColor() : LED_COLORS.offline);
    const blinking = (state === 'overvoltage' || state === 'undervoltage') && !motionReduced();
    const blink = blinking ? (Math.sin(clock.elapsedTime * 6) > 0 ? 1 : 0.25) : 1;
    material.emissiveIntensity = state === 'offline' || state === 'standby' ? 0 : 2.4 * blink;
  });
  return (
    <mesh position={position} rotation={[Math.PI / 2, 0, 0]} material={material}>
      <cylinderGeometry args={[0.022, 0.022, 0.02, 16]} />
    </mesh>
  );
}

/** A breaker or toggle lever that swings with the switch state. */
function Lever({ position, closed, big = false }: { position: [number, number, number]; closed: boolean; big?: boolean }) {
  const m = materials();
  const pivot = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!pivot.current) return;
    const target = closed ? -0.55 : 0.55;
    pivot.current.rotation.x += (target - pivot.current.rotation.x) * Math.min(1, dt * 14);
  });
  const s = big ? 1.6 : 1;
  return (
    <group position={position}>
      <mesh material={m.graphiteDeep}>
        <boxGeometry args={[0.09 * s, 0.14 * s, 0.03]} />
      </mesh>
      <group ref={pivot} position={[0, 0, 0.02]}>
        <mesh position={[0, 0.05 * s, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={big ? m.amberPaint : m.aluminium}>
          <cylinderGeometry args={[0.012 * s, 0.016 * s, 0.11 * s, 10]} />
        </mesh>
      </group>
    </group>
  );
}

/** Engraved label plate, like the lamacoid tags on real switchgear. */
function LabelPlate({ text, position, width = 0.3 }: { text: string; position: [number, number, number]; width?: number }) {
  const height = 0.06;
  const texture = useMemo(() => signTexture(`pdu-${text}`, [text], width / height, '#7d8187'), [text, width]);
  return (
    <mesh position={position}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={texture} roughness={0.6} metalness={0.1} />
    </mesh>
  );
}

function FuseHolder({ position, blown }: { position: [number, number, number]; blown: boolean }) {
  const m = materials();
  return (
    <group position={position}>
      <mesh material={m.graphiteDeep}>
        <boxGeometry args={[0.07, 0.16, 0.03]} />
      </mesh>
      <mesh position={[0, 0, 0.02]} rotation={[0, 0, 0]} material={blown ? m.graphiteDeep : m.paintedWhite}>
        <cylinderGeometry args={[0.016, 0.016, 0.12, 12]} />
      </mesh>
    </group>
  );
}

const paintPduScreen: CanvasPainter = (ctx, w, h, t) => {
  const { snapshot } = useMission.getState();
  const { status } = snapshot;
  const alarm = !status.restored;
  paintScreenFrame(ctx, w, h, 'POWER PANEL', alarm ? { text: 'FAULT', color: screenStyle.amber } : { text: 'ALL OK', color: screenStyle.ok });

  const rows: [string, string, string][] = [
    ['MAIN BUS', `${status.busVolts.toFixed(2)} V`, status.busVolts > 26 ? screenStyle.text : screenStyle.amber],
    ['TOTAL CURRENT', `${status.totalAmps.toFixed(2)} A`, screenStyle.text],
    ['MAIN BREAKER', status.energized ? 'ON' : 'OFF', status.energized ? screenStyle.text : screenStyle.amber],
  ];
  rows.forEach(([k, v, c], i) => {
    const y = 84 + i * 40;
    ctx.fillStyle = screenStyle.dim;
    ctx.font = screenStyle.mono(17);
    ctx.fillText(k, 22, y);
    ctx.fillStyle = c;
    ctx.font = screenStyle.mono(22, 500);
    ctx.fillText(v, 250, y);
  });

  const loads: [string, LoadState][] = [
    ['LIGHTS', roomLoad(status, 'LIGHT').state],
    ['CO2 FAN', roomLoad(status, 'FAN').state],
    ['COMMS', roomLoad(status, 'COMMS').state],
  ];
  loads.forEach(([name, state], i) => {
    const x = 22 + i * 160;
    const y = 220;
    const c = state === 'nominal' ? screenStyle.ok : state === 'offline' || state === 'standby' ? screenStyle.dim : state === 'overvoltage' ? screenStyle.red : screenStyle.amber;
    ctx.strokeStyle = c;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 146, 60);
    if ((state === 'undervoltage' || state === 'overvoltage') && !motionReduced() && Math.sin(t * 6) > 0) {
      ctx.fillStyle = 'rgba(227,165,74,0.14)';
      ctx.fillRect(x, y, 146, 60);
    }
    ctx.fillStyle = screenStyle.text;
    ctx.font = screenStyle.cond(20);
    ctx.fillText(name, x + 10, y + 20);
    ctx.fillStyle = c;
    ctx.font = screenStyle.mono(14, 500);
    ctx.fillText(LOAD_STATE_LABEL[state].toUpperCase(), x + 10, y + 44);
  });
};

export function PowerPanel() {
  const m = materials();
  const config = useMission((s) => s.snapshot.config);
  const stationStatus = useMission((s) => s.snapshot.status);
  const restored = useMission((s) => s.snapshot.status.restored);
  const screen = useLiveCanvas(512, 300, paintPduScreen);
  const caution = useMemo(() => indicatorMaterial('#e3a54a'), []);
  const screenMat = useMemo(() => new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }), [screen]);

  useFrame(({ clock }) => {
    caution.emissiveIntensity = restored ? 0.05 : motionReduced() || Math.sin(clock.elapsedTime * 4) > 0 ? 3.2 : 0.4;
  });

  const open = useCallback(() => useApp.getState().openOverlay('panel'), []);

  const { z, width: W, depth: D, height: Hc } = PROPS.pdu;
  const front = D / 2 + 0.001;
  const blown = (slot: 'F1' | 'F2') => config.blownFuses.includes(slot);

  return (
    <Interactable id="pdu" label="Power panel" verb="Open power panel" onInteract={open}>
      <group position={[ROOM.minX + D / 2 + 0.02, 0, z]} rotation={[0, Math.PI / 2, 0]}>
        {/* plinth and body */}
        <mesh position={[0, 0.05, 0]} material={m.rubber}>
          <boxGeometry args={[W, 0.1, D - 0.04]} />
        </mesh>
        <RoundedBox args={[W, Hc, D]} radius={0.02} smoothness={3} position={[0, 0.1 + Hc / 2, 0]} material={m.graphite} castShadow receiveShadow />

        {/* three door bays */}
        {[-W / 3, 0, W / 3].map((bx) => (
          <mesh key={bx} position={[bx, 0.1 + Hc / 2, front]} material={m.paintedGrey}>
            <boxGeometry args={[W / 3 - 0.04, Hc - 0.08, 0.012]} />
          </mesh>
        ))}

        <group position={[0, 0, front + 0.01]}>
          {/* Bay 1: main breaker and supply */}
          <group position={[-W / 3, 0, 0]}>
            <mesh position={[0, 1.78, 0]} material={m.graphiteDeep}>
              <boxGeometry args={[0.7, 0.36, 0.01]} />
            </mesh>
            <Lever position={[0, 1.78, 0.01]} closed={config.switches.CB1 === true} big />
            <mesh position={[0, 1.42, 0]} material={m.graphiteDeep}>
              <boxGeometry args={[0.6, 0.16, 0.01]} />
            </mesh>
            <FuseHolder position={[0, 1.15, 0.01]} blown={blown('F1')} />
            <mesh position={[0, 0.55, 0.005]} rotation={[Math.PI / 2, 0, 0]} material={caution}>
              <cylinderGeometry args={[0.05, 0.05, 0.03, 20]} />
            </mesh>
            <LabelPlate text="MAIN BREAKER" position={[0, 2.02, 0.012]} width={0.5} />
            <LabelPlate text="MAIN FUSE" position={[0, 0.98, 0.012]} width={0.24} />
            <LabelPlate text="MASTER CAUTION" position={[0, 0.41, 0.012]} width={0.36} />
          </group>

          {/* Bay 2: branch switches, feeder fuse, load indicators */}
          <group position={[0, 0, 0]}>
            {/* Habitat B's branch switches. In a mission whose circuit lacks them, that branch is running normally. */}
            <Lever position={[-0.2, 1.8, 0.01]} closed={config.switches.SW_COM ?? true} />
            <Lever position={[0.2, 1.8, 0.01]} closed={config.switches.SW_HAB ?? true} />
            <FuseHolder position={[0.2, 1.45, 0.01]} blown={blown('F2')} />
            {/* dropping resistor heatsink, visible behind a vented cover */}
            <group position={[0.2, 1.05, 0.01]}>
              <mesh material={m.graphiteDeep}>
                <boxGeometry args={[0.36, 0.26, 0.02]} />
              </mesh>
              {Array.from({ length: 7 }, (_, i) => (
                <mesh key={i} position={[-0.15 + i * 0.05, 0, 0.02]} material={m.aluminium}>
                  <boxGeometry args={[0.012, 0.22, 0.04]} />
                </mesh>
              ))}
            </group>
            <Led position={[-0.25, 0.62, 0.01]} state={roomLoad(stationStatus, 'LIGHT').state} />
            <Led position={[0, 0.62, 0.01]} state={roomLoad(stationStatus, 'FAN').state} />
            <Led position={[0.25, 0.62, 0.01]} state={roomLoad(stationStatus, 'COMMS').state} />
            <LabelPlate text="RADIO" position={[-0.2, 1.62, 0.012]} width={0.18} />
            <LabelPlate text="HABITAT" position={[0.2, 1.62, 0.012]} width={0.18} />
            <LabelPlate text="FUSE" position={[-0.14, 1.45, 0.012]} width={0.2} />
            <LabelPlate text="RESISTOR" position={[0.2, 0.86, 0.012]} width={0.3} />
            <LabelPlate text="LIGHT" position={[-0.25, 0.52, 0.012]} width={0.14} />
            <LabelPlate text="FAN" position={[0, 0.52, 0.012]} width={0.12} />
            <LabelPlate text="COMMS" position={[0.25, 0.52, 0.012]} width={0.15} />
          </group>

          {/* Bay 3: status display and harness connectors */}
          <group position={[W / 3, 0, 0]}>
            <mesh position={[0, 1.62, 0.004]} material={m.graphiteDeep}>
              <boxGeometry args={[0.82, 0.52, 0.02]} />
            </mesh>
            <mesh position={[0, 1.62, 0.016]} material={screenMat}>
              <planeGeometry args={[0.76, 0.445]} />
            </mesh>
            <LabelPlate text="LIGHTS PLUG" position={[-0.17, 1.02, 0.012]} width={0.3} />
            <LabelPlate text="FAN PLUG" position={[0.17, 1.02, 0.012]} width={0.3} />
            {(['J1', 'J2'] as const).map((j, i) => (
              <group key={j} position={[-0.17 + i * 0.34, 0.85, 0.01]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={m.aluminium}>
                  <cylinderGeometry args={[0.07, 0.07, 0.05, 24]} />
                </mesh>
                {config.connectors[j] && (
                  <>
                    <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={m.steel}>
                      <cylinderGeometry args={[0.062, 0.062, 0.08, 24]} />
                    </mesh>
                    <mesh position={[0, -0.3, 0.12]} material={m.cableBlack}>
                      <cylinderGeometry args={[0.022, 0.022, 0.62, 8]} />
                    </mesh>
                  </>
                )}
              </group>
            ))}
          </group>
        </group>
      </group>
    </Interactable>
  );
}
