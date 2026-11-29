import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { EARTH_DIRECTION, ExteriorLights, LunarExterior } from './environment/LunarExterior';

const look = EARTH_DIRECTION.clone()
  .applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.2)
  .multiplyScalar(400)
  .add(new THREE.Vector3(0, -18, 0));

/** A slow, cinematic drift across the lunar surface for the menu screens. */
function CameraDrift() {
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime;
    camera.position.set(6 + Math.sin(t * 0.04) * 4, 1.4 + Math.sin(t * 0.06) * 0.25, 4 - Math.sin(t * 0.03) * 3);
    camera.lookAt(look);
  });
  return null;
}

export default function Backdrop() {
  return (
    <Canvas
      className="backdrop-canvas"
      dpr={[1, 1.5]}
      camera={{ fov: 46, near: 0.1, far: 4000, position: [6, 1.4, 4] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#000000']} />
      <ExteriorLights />
      <LunarExterior />
      <CameraDrift />
    </Canvas>
  );
}
