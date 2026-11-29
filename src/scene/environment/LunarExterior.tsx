import { useMemo } from 'react';
import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise';
import { earthTexture, regolithTexture } from '../materials/textures';

/**
 * Sun direction for the lunar south pole: the Sun never climbs more than
 * about 1.5° above the horizon at Shackleton's rim. We exaggerate to ~14°
 * so a shaft of sunlight crosses the control room floor, while keeping
 * the long, raking shadows that make polar terrain read so clearly.
 */
export const SUN_DIRECTION = new THREE.Vector3(-0.72, 0.26, -0.62).normalize();
export const EARTH_DIRECTION = new THREE.Vector3(0.18, 0.1, -1).normalize();

/** Floor level of the station is y = 0; regolith sits below the raised deck. */
const PAD_HEIGHT = -0.7;

interface Crater {
  x: number;
  z: number;
  r: number;
  depth: number;
}

const CRATERS: Crater[] = [
  { x: 35, z: -95, r: 26, depth: 6 },
  { x: -70, z: -160, r: 42, depth: 9 },
  { x: 110, z: -60, r: 18, depth: 4 },
  { x: -30, z: -48, r: 9, depth: 2 },
  { x: 160, z: -210, r: 60, depth: 12 },
  { x: -150, z: -70, r: 22, depth: 5 },
  { x: 12, z: -260, r: 34, depth: 7 },
  { x: 60, z: -30, r: 6, depth: 1.2 },
  { x: -95, z: -25, r: 11, depth: 2.5 },
];

function terrainHeight(x: number, z: number, fbm: (x: number, y: number, o?: number) => number): number {
  const d = Math.hypot(x, z);
  // flat construction pad around the station, blending into rough terrain
  const roughness = THREE.MathUtils.smoothstep(d, 18, 70);
  let h = PAD_HEIGHT + roughness * (fbm(x * 0.012, z * 0.012, 5) * 9 + fbm(x * 0.06, z * 0.06, 3) * 1.2);

  for (const c of CRATERS) {
    const cd = Math.hypot(x - c.x, z - c.z) / c.r;
    if (cd < 1) h -= c.depth * (1 - cd * cd);
    h += c.depth * 0.35 * Math.exp(-((cd - 1) ** 2) / 0.04);
  }

  // distant massifs on the horizon (think Malapert, seen from Shackleton)
  const ridge = THREE.MathUtils.smoothstep(d, 260, 520);
  h += ridge * (Math.max(0, fbm(x * 0.004 + 3, z * 0.004 - 2, 4)) * 160 + 25);
  return h;
}

function Terrain() {
  const geometry = useMemo(() => {
    const { fbm } = createNoise2D(1972);
    const geo = new THREE.PlaneGeometry(1400, 1400, 260, 260);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i), fbm));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  const map = useMemo(() => regolithTexture(), []);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial map={map} color="#a9a6a0" roughness={0.97} metalness={0} />
    </mesh>
  );
}

function Starfield({ count = 2600, radius = 1800 }: { count?: number; radius?: number }) {
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand() * 0.92 + 0.08; // keep stars above the horizon
      const theta = u * Math.PI * 2;
      const y = v;
      const r = Math.sqrt(1 - y * y);
      positions.set([Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius], i * 3);
      const warm = rand();
      const b = 0.55 + rand() * 0.45;
      colors.set([b * (0.9 + warm * 0.1), b * 0.95, b * (1.05 - warm * 0.15)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [count, radius]);

  return (
    <points geometry={geometry}>
      <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors transparent opacity={0.9} depthWrite={false} />
    </points>
  );
}

function Earth() {
  const map = useMemo(() => earthTexture(), []);
  const position = EARTH_DIRECTION.clone().multiplyScalar(1300);
  return (
    <group position={position}>
      <mesh rotation={[0.35, -1.2, 0.2]}>
        <sphereGeometry args={[46, 64, 64]} />
        <meshStandardMaterial map={map} roughness={0.8} metalness={0} emissive="#0a1a33" emissiveIntensity={0.12} />
      </mesh>
      {/* thin atmospheric limb */}
      <mesh scale={1.035}>
        <sphereGeometry args={[46, 48, 48]} />
        <meshBasicMaterial color="#6fa6ff" transparent opacity={0.12} side={THREE.BackSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Sun() {
  const position = SUN_DIRECTION.clone().multiplyScalar(1600);
  return (
    <mesh position={position}>
      <sphereGeometry args={[14, 24, 24]} />
      <meshBasicMaterial color={[6, 5.6, 5]} toneMapped={false} />
    </mesh>
  );
}

/** Vertical solar array masts: tall, sun-tracking panels suited to polar light. */
function SolarArrays() {
  const masts = [
    { x: -38, z: -62, h: 16 },
    { x: -14, z: -84, h: 19 },
    { x: 22, z: -72, h: 17 },
    { x: 52, z: -110, h: 20 },
    { x: -66, z: -118, h: 18 },
  ];
  const yaw = Math.atan2(SUN_DIRECTION.x, SUN_DIRECTION.z);
  return (
    <group>
      {masts.map((m, i) => (
        <group key={i} position={[m.x, PAD_HEIGHT - 0.4, m.z]}>
          <mesh position={[0, m.h / 2, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.28, m.h, 10]} />
            <meshStandardMaterial color="#b8b6b0" metalness={0.7} roughness={0.35} />
          </mesh>
          <group position={[0, m.h * 0.62, 0]} rotation={[0, yaw, 0]}>
            <mesh>
              <boxGeometry args={[3.6, m.h * 0.7, 0.08]} />
              <meshStandardMaterial color="#121a2a" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <boxGeometry args={[3.7, m.h * 0.71, 0.02]} />
              <meshStandardMaterial color="#8d8b86" metalness={0.8} roughness={0.4} wireframe />
            </mesh>
          </group>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[1.2, 1.4, 0.3, 16]} />
            <meshStandardMaterial color="#6d6b67" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Lander() {
  return (
    <group position={[85, PAD_HEIGHT - 0.2, -150]} rotation={[0, 0.6, 0]}>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <cylinderGeometry args={[14, 14, 0.2, 40]} />
        <meshStandardMaterial color="#8f8c86" roughness={0.95} />
      </mesh>
      <mesh position={[0, 6, 0]}>
        <cylinderGeometry args={[2.6, 3.2, 8, 20]} />
        <meshStandardMaterial color="#d8d4cc" metalness={0.4} roughness={0.5} />
      </mesh>
      <mesh position={[0, 11.5, 0]}>
        <coneGeometry args={[2.6, 3.4, 20]} />
        <meshStandardMaterial color="#cfcac0" metalness={0.4} roughness={0.5} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 4, 1.6, Math.sin(a) * 4]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
            <cylinderGeometry args={[0.12, 0.12, 4.4, 6]} />
            <meshStandardMaterial color="#9a958c" metalness={0.6} roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Lights that belong to the outdoors: the Sun and a faint earthshine fill. */
export function ExteriorLights({ shadows = false }: { shadows?: boolean }) {
  const pos = SUN_DIRECTION.clone().multiplyScalar(40);
  return (
    <>
      <directionalLight
        position={pos}
        // Without shadows the sun would light the whole room through the walls, so it is dimmed.
        intensity={shadows ? 6.5 : 1.4}
        color="#fff6ec"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={5}
        shadow-camera-far={90}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <hemisphereLight args={['#56637d', '#1d1c1a', 0.35]} />
    </>
  );
}

export function LunarExterior() {
  return (
    <group>
      <Terrain />
      <Starfield />
      <Earth />
      <Sun />
      <SolarArrays />
      <Lander />
    </group>
  );
}
