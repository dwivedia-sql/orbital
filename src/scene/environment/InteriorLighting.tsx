import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { useMission } from '../../state/missionStore';
import { roomLoad } from '../../missions/engine/room';
import { ROOM } from '../layout';
import { indicatorMaterial, materials } from '../materials/materials';
import { motionReduced } from '../a11y';

RectAreaLightUniformsLib.init();

const ROWS = [-3.6, 0, 3.6];
const PANEL_INTENSITY = 20;

/**
 * Cabin lighting is a load on the simulated circuit. Brightness tracks the
 * power the solver says the lighting array receives (P = V²/R), so a
 * starved branch actually darkens the room. Emergency lighting runs on a
 * separate battery and comes on whenever primary lighting falls below
 * ~30% of rated power.
 */
export function InteriorLighting() {
  const m = materials();
  const panels = useRef<THREE.RectAreaLight[]>([]);
  const fixtureMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color('#fff1dc'), emissiveIntensity: 0, toneMapped: false }),
    [],
  );
  const emergencyMat = useMemo(() => indicatorMaterial('#ff3b24'), []);
  const emergencyLights = useRef<THREE.PointLight[]>([]);
  const level = useRef(0);
  const scene = useThree((s) => s.scene);

  useFrame(({ clock }, dt) => {
    const light = roomLoad(useMission.getState().snapshot.status, 'LIGHT');
    let target = THREE.MathUtils.clamp(light.powerRatio, 0, 1.3);
    // An undervolted array flickers as the drivers drop in and out.
    if (light.state === 'undervoltage' && target > 0.02 && !motionReduced()) {
      const t = clock.elapsedTime;
      target *= 0.6 + 0.4 * Math.max(0, Math.sin(t * 23) * Math.sin(t * 7.3) + 0.4);
    }
    level.current += (target - level.current) * Math.min(1, dt * 6);
    const l = level.current;

    for (const p of panels.current) if (p) p.intensity = PANEL_INTENSITY * l;
    fixtureMat.emissiveIntensity = 0.01 + 3.2 * l;
    // Reflections come from an environment map of the cabin lights, so they dim with them.
    scene.environmentIntensity = 0.12 + 0.5 * Math.min(1, l);

    const emergency = l < 0.3;
    const pulse = motionReduced() ? 0.85 : 0.65 + 0.35 * Math.sin(clock.elapsedTime * 2.2);
    emergencyMat.emissiveIntensity = emergency ? 2.6 * pulse : 0.05;
    for (const e of emergencyLights.current) if (e) e.intensity = emergency ? 9 * pulse : 0;
  });

  return (
    <group>
      {ROWS.map((x, i) => (
        <group key={x} position={[x, ROOM.height - 0.06, 0]}>
          <rectAreaLight
            ref={(el) => { if (el) panels.current[i] = el; }}
            width={0.4}
            height={9}
            color="#fff1dc"
            intensity={0}
            rotation={[-Math.PI / 2, 0, 0]}
          />
          <mesh material={m.steel}>
            <boxGeometry args={[0.5, 0.06, 9.2]} />
          </mesh>
          <mesh position={[0, -0.032, 0]} rotation={[Math.PI / 2, 0, 0]} material={fixtureMat}>
            <planeGeometry args={[0.36, 9]} />
          </mesh>
        </group>
      ))}

      {/* emergency strip lighting at floor level */}
      {[
        { p: [ROOM.minX + 0.1, 0.32, 0], s: [0.02, 0.04, 11.6] },
        { p: [ROOM.maxX - 0.1, 0.32, 0], s: [0.02, 0.04, 11.6] },
        { p: [0, 0.32, ROOM.maxZ - 0.1], s: [13.6, 0.04, 0.02] },
      ].map((e, i) => (
        <mesh key={i} position={e.p as [number, number, number]} material={emergencyMat}>
          <boxGeometry args={e.s as [number, number, number]} />
        </mesh>
      ))}
      {[[-5.4, -1.0, 2.9], [5.4, -1.5, 2.9], [0, 4.4, 2.9], [0, -3.8, 2.9]].map(([x, z, y], i) => (
        <group key={i} position={[x!, y!, z!]}>
          <pointLight
            ref={(el) => { if (el) emergencyLights.current[i] = el; }}
            color="#ff4a2e"
            intensity={0}
            distance={11}
            decay={1.4}
          />
          <mesh material={emergencyMat}>
            <boxGeometry args={[0.28, 0.06, 0.12]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
