import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { motionReduced } from '../a11y';

/** Where the walkthrough marker hovers for each object: [x, y, z] above it, and the floor spot in front. */
const BEACONS: Record<string, { above: [number, number, number]; floor: [number, number, number] }> = {
  pdu: { above: [-6.25, 2.75, -1.0], floor: [-5.55, 0.012, -1.0] },
};

/**
 * A bobbing amber arrow over the object the walkthrough points at, plus a
 * pulsing ring on the floor in front of it. It glows (bloom picks it up),
 * so a judge can spot it from anywhere in the room. Without the walkthrough
 * it still marks the power panel until the player opens it for the first time.
 */
export function TourBeacon() {
  const tourId = useApp((s) => s.tourBeacon);
  const findPanel = useMission((s) => s.phase === 'active' && !s.panelVisited);
  const id = tourId ?? (findPanel ? 'pdu' : null);
  const arrow = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.45), toneMapped: false, transparent: true }),
    [],
  );

  useFrame(({ clock }) => {
    // With reduced motion the marker stays still; it still glows.
    const t = motionReduced() ? 0.6 : clock.elapsedTime;
    if (arrow.current) {
      arrow.current.position.y = Math.sin(t * 3) * 0.08;
      arrow.current.rotation.y = t * 1.5;
    }
    if (ring.current) {
      const s = 1 + ((t * 0.8) % 1) * 0.6;
      ring.current.scale.set(s, s, s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 0.8) % 1);
    }
  });

  const spot = id ? BEACONS[id] : undefined;
  if (!spot) return null;

  return (
    <group>
      <group position={spot.above}>
        <group ref={arrow}>
          <mesh rotation={[Math.PI, 0, 0]} material={material}>
            <coneGeometry args={[0.16, 0.34, 4]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} material={material}>
            <boxGeometry args={[0.07, 0.3, 0.07]} />
          </mesh>
        </group>
      </group>
      <mesh ref={ring} position={spot.floor} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.5, 48]} />
        <meshBasicMaterial color={new THREE.Color(2.4, 1.5, 0.45)} toneMapped={false} transparent />
      </mesh>
    </group>
  );
}
