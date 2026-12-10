import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../../state/appStore';
import { CO2, useMission } from '../../state/missionStore';
import { roomLoad } from '../../missions/engine/room';
import { Interactable } from '../interaction/Interactable';
import { PROPS, ROOM } from '../layout';
import { materials } from '../materials/materials';
import { motionReduced } from '../a11y';
import { paintScreenFrame, screenStyle, useLiveCanvas, type CanvasPainter } from './useLiveCanvas';

/** Blade speed at rated voltage, rad/s. */
const RATED_SPIN = 24;

const paintScrubberScreen: CanvasPainter = (ctx, w, h) => {
  const { snapshot, co2ppm } = useMission.getState();
  const fan = roomLoad(snapshot.status, 'FAN');
  const running = fan.state === 'nominal';
  paintScreenFrame(ctx, w, h, 'CO2 SCRUBBER', running ? { text: 'RUNNING', color: screenStyle.ok } : { text: 'FAN STOPPED', color: screenStyle.red });
  ctx.fillStyle = screenStyle.dim;
  ctx.font = screenStyle.mono(16);
  ctx.fillText('CABIN CO2', 20, 80);
  ctx.fillText('FAN SUPPLY', 20, 160);
  ctx.fillStyle = co2ppm >= CO2.alarm ? screenStyle.red : co2ppm > 4000 ? screenStyle.amber : screenStyle.text;
  ctx.font = screenStyle.mono(40, 500);
  ctx.fillText(`${Math.round(co2ppm)} ppm`, 20, 120);
  ctx.fillStyle = running ? screenStyle.text : screenStyle.amber;
  ctx.font = screenStyle.mono(30, 500);
  ctx.fillText(`${fan.volts.toFixed(1)} V`, 20, 196);
};

export function Scrubber() {
  const m = materials();
  const blades = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const screen = useLiveCanvas(384, 240, paintScrubberScreen, 300);
  const screenMat = useMemo(() => new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }), [screen]);

  useFrame(({ clock }, dt) => {
    const fan = roomLoad(useMission.getState().snapshot.status, 'FAN');
    // Spin follows supply voltage; below 60% of minimum the motor cannot overcome stall torque.
    const target = fan.volts > 0.6 * 21 ? RATED_SPIN * Math.min(1.2, fan.volts / 24) : 0;
    spin.current += (target - spin.current) * Math.min(1, dt * 1.5);
    if (blades.current) {
      blades.current.rotation.z += spin.current * dt;
      // a stalled motor with some current twitches against its load
      if (target === 0 && fan.volts > 1 && !motionReduced()) blades.current.rotation.z += Math.sin(clock.elapsedTime * 31) * 0.004;
    }
  });

  const { z, width: W, depth: D } = PROPS.scrubber;
  const Hh = 2.4;
  return (
    <Interactable id="scrubber" label="CO₂ scrubber" verb="Look closer" onInteract={() => useApp.getState().openOverlay('inspect', 'scrubber')}>
      <group position={[ROOM.maxX - D / 2 - 0.02, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
        <RoundedBox args={[W, Hh, D]} radius={0.03} smoothness={3} position={[0, Hh / 2, 0]} material={m.paintedWhite} castShadow receiveShadow />
        <mesh position={[0, Hh / 2, D / 2 + 0.005]} material={m.graphite}>
          <boxGeometry args={[W - 0.12, Hh - 0.3, 0.01]} />
        </mesh>
        {/* fan shroud */}
        <group position={[-0.2, 1.3, D / 2 + 0.02]}>
          <mesh material={m.steel}>
            <torusGeometry args={[0.5, 0.05, 12, 48]} />
          </mesh>
          <mesh position={[0, 0, -0.08]} material={m.graphiteDeep}>
            <circleGeometry args={[0.5, 48]} />
          </mesh>
          <group ref={blades} position={[0, 0, -0.04]}>
            {Array.from({ length: 7 }, (_, i) => (
              <mesh key={i} rotation={[0.35, 0, (i / 7) * Math.PI * 2]} position={[0, 0, 0]} material={m.aluminium}>
                <boxGeometry args={[0.1, 0.44, 0.01]} />
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]} material={m.steel}>
              <cylinderGeometry args={[0.08, 0.08, 0.06, 20]} />
            </mesh>
          </group>
          {/* guard grille */}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[0, -0.4 + i * 0.1, 0.02]} material={m.steel}>
              <boxGeometry args={[Math.sqrt(Math.max(0, 0.25 - (-0.4 + i * 0.1) ** 2)) * 2, 0.008, 0.008]} />
            </mesh>
          ))}
        </group>
        {/* status display */}
        <mesh position={[0.55, 1.75, D / 2 + 0.012]} material={screenMat}>
          <planeGeometry args={[0.48, 0.3]} />
        </mesh>
        {/* sorbent bed access panels */}
        {[0.35, 0.75].map((y) => (
          <mesh key={y} position={[0.55, y, D / 2 + 0.012]} material={m.paintedGrey}>
            <boxGeometry args={[0.5, 0.3, 0.01]} />
          </mesh>
        ))}
        {/* ducts into the ceiling */}
        <mesh position={[-0.2, Hh + 0.55, 0]} material={m.steel}>
          <cylinderGeometry args={[0.2, 0.2, 1.1, 20]} />
        </mesh>
      </group>
    </Interactable>
  );
}
