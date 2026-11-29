import { useMemo } from 'react';
import * as THREE from 'three';
import { ROOM, WINDOW, PROPS } from '../layout';
import { materials } from '../materials/materials';
import { deckPlateMaps, hazardStripeTexture, signTexture, wallPanelMaps } from '../materials/textures';

const H = ROOM.height;
const T = 0.3; // wall thickness

/** Wall cladding material with UV repeat matched to the wall's size. */
function useWallMaterial(width: number) {
  return useMemo(() => {
    const { map, roughnessMap } = wallPanelMaps();
    const m = map.clone();
    const r = roughnessMap.clone();
    for (const t of [m, r]) {
      t.repeat.set(Math.max(1, Math.round(width / 1.25)), 1);
      t.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({ map: m, roughnessMap: r, metalness: 0.35, roughness: 1, color: '#a4aab2' });
  }, [width]);
}

function Wall({ position, size }: { position: [number, number, number]; size: [number, number, number] }) {
  const along = Math.max(size[0], size[2]);
  const material = useWallMaterial(along);
  return (
    <mesh position={position} material={material} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  );
}

function Floor() {
  const { map, roughnessMap } = useMemo(() => deckPlateMaps(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[ROOM.maxX - ROOM.minX, ROOM.maxZ - ROOM.minZ]} />
      <meshStandardMaterial map={map} roughnessMap={roughnessMap} metalness={0.3} roughness={1} color="#d2d6dc" />
    </mesh>
  );
}

function Ceiling() {
  const m = materials();
  const beams = [-4.5, -1.5, 1.5, 4.5];
  return (
    <group>
      <mesh position={[0, H + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.graphiteDeep} receiveShadow>
        <planeGeometry args={[ROOM.maxX - ROOM.minX, ROOM.maxZ - ROOM.minZ]} />
      </mesh>
      {beams.map((z) => (
        <mesh key={z} position={[0, H - 0.14, z]} material={m.graphite} castShadow>
          <boxGeometry args={[14, 0.28, 0.24]} />
        </mesh>
      ))}
      {/* air handling duct along the east side */}
      <mesh position={[5.3, H - 0.42, 0]} material={m.paintedGrey} castShadow>
        <boxGeometry args={[0.9, 0.5, 12]} />
      </mesh>
      {[-4, -1, 2, 5].map((z) => (
        <mesh key={z} position={[5.3, H - 0.42, z]} material={m.steel}>
          <boxGeometry args={[0.96, 0.56, 0.08]} />
        </mesh>
      ))}
      {/* cable tray over the power wall */}
      <group position={[-6.2, H - 0.5, 0]}>
        <mesh material={m.steel}>
          <boxGeometry args={[0.6, 0.04, 12]} />
        </mesh>
        {[-0.22, 0.22].map((x) => (
          <mesh key={x} position={[x, 0.07, 0]} material={m.steel}>
            <boxGeometry args={[0.03, 0.14, 12]} />
          </mesh>
        ))}
        {[-0.14, -0.05, 0.04, 0.13].map((x, i) => (
          <mesh key={x} position={[x, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={i === 1 ? m.cableAmber : m.cableBlack}>
            <cylinderGeometry args={[0.03, 0.03, 12, 20]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Repeating structural frames give the walls depth and rhythm. */
function Ribs() {
  const m = materials();
  const ribs: { p: [number, number, number]; s: [number, number, number] }[] = [];
  for (const z of [-4.5, -1.5, 1.5, 4.5]) {
    ribs.push({ p: [ROOM.minX + 0.08, H / 2, z], s: [0.16, H, 0.22] });
    ribs.push({ p: [ROOM.maxX - 0.08, H / 2, z], s: [0.16, H, 0.22] });
  }
  for (const x of [-5.5, -1.6, 1.6, 5.5]) ribs.push({ p: [x, H / 2, ROOM.maxZ - 0.08], s: [0.22, H, 0.16] });
  return (
    <group>
      {ribs.map((r, i) => (
        <mesh key={i} position={r.p} material={m.graphite} castShadow receiveShadow>
          <boxGeometry args={r.s} />
        </mesh>
      ))}
      {/* skirting */}
      {[
        { p: [ROOM.minX + 0.04, 0.09, 0] as [number, number, number], s: [0.08, 0.18, 12] as [number, number, number] },
        { p: [ROOM.maxX - 0.04, 0.09, 0] as [number, number, number], s: [0.08, 0.18, 12] as [number, number, number] },
        { p: [0, 0.09, ROOM.maxZ - 0.04] as [number, number, number], s: [14, 0.18, 0.08] as [number, number, number] },
      ].map((k, i) => (
        <mesh key={i} position={k.p} material={m.rubber}>
          <boxGeometry args={k.s} />
        </mesh>
      ))}
    </group>
  );
}

function ObservationWindow() {
  const m = materials();
  const z = ROOM.minZ;
  const w = WINDOW.x1 - WINDOW.x0;
  const h = WINDOW.y1 - WINDOW.y0;
  const cy = (WINDOW.y0 + WINDOW.y1) / 2;
  const mullions = [-1.4, 1.4];
  return (
    <group>
      {/* frame */}
      {[
        { p: [0, WINDOW.y0 - 0.06, z + 0.02], s: [w + 0.24, 0.12, 0.4] },
        { p: [0, WINDOW.y1 + 0.06, z + 0.02], s: [w + 0.24, 0.12, 0.4] },
        { p: [WINDOW.x0 - 0.06, cy, z + 0.02], s: [0.12, h + 0.24, 0.4] },
        { p: [WINDOW.x1 + 0.06, cy, z + 0.02], s: [0.12, h + 0.24, 0.4] },
        ...mullions.map((x) => ({ p: [x, cy, z + 0.02], s: [0.1, h, 0.32] })),
      ].map((f, i) => (
        <mesh key={i} position={f.p as [number, number, number]} material={m.steel} castShadow>
          <boxGeometry args={f.s as [number, number, number]} />
        </mesh>
      ))}
      {/* triple-pane glazing */}
      {[-0.06, 0.06].map((dz) => (
        <mesh key={dz} position={[0, cy, z + dz]} material={m.glass}>
          <planeGeometry args={[w, h]} />
        </mesh>
      ))}
    </group>
  );
}

function Hatch() {
  const m = materials();
  const z = ROOM.maxZ - 0.02;
  return (
    <group position={[0, 0, z]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 1.15, 0.02]} material={m.steel} castShadow>
        <boxGeometry args={[1.9, 2.3, 0.12]} />
      </mesh>
      <mesh position={[0, 1.1, 0.09]} material={m.paintedWhite}>
        <boxGeometry args={[1.4, 1.95, 0.06]} />
      </mesh>
      <mesh position={[0, 1.1, 0.13]} rotation={[Math.PI / 2, 0, 0]} material={m.steel}>
        <torusGeometry args={[0.24, 0.035, 10, 32]} />
      </mesh>
      <mesh position={[0, 1.62, 0.13]} material={m.graphiteDeep}>
        <boxGeometry args={[0.36, 0.22, 0.02]} />
      </mesh>
    </group>
  );
}

function Signage() {
  const signs = useMemo(
    () => ({
      pdu: signTexture('pdu', ['PDU-1  ·  28 VDC', 'HABITAT B POWER DISTRIBUTION'], 2.4 / 0.32),
      co2: signTexture('co2', ['CO₂ REMOVAL', 'ASSEMBLY  ·  CDRA-2'], 1.4 / 0.32),
      hatch: signTexture('hatch', ['AIRLOCK  ·  HAB A', 'PRESSURIZED  ·  KEEP SEALED'], 1.6 / 0.3, '#7d8187'),
      control: signTexture('control', ['SHACKLETON-1', 'MODULE B  ·  CONTROL'], 1.8 / 0.36, '#7d8187'),
    }),
    [],
  );
  const plate = (tex: THREE.Texture) => <meshStandardMaterial map={tex} roughness={0.6} metalness={0.2} />;
  return (
    <group>
      <mesh position={[ROOM.minX + 0.03, 2.72, PROPS.pdu.z]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 0.32]} />
        {plate(signs.pdu)}
      </mesh>
      <mesh position={[ROOM.maxX - 0.03, 2.82, PROPS.scrubber.z]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[1.4, 0.32]} />
        {plate(signs.co2)}
      </mesh>
      <mesh position={[0, 2.62, ROOM.maxZ - 0.04]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.6, 0.3]} />
        {plate(signs.hatch)}
      </mesh>
      <mesh position={[-1.2, 3.12, ROOM.minZ + 0.03]}>
        <planeGeometry args={[1.8, 0.36]} />
        {plate(signs.control)}
      </mesh>
    </group>
  );
}

function FloorMarkings() {
  const hazard = useMemo(() => hazardStripeTexture(), []);
  return (
    <group>
      {/* keep-clear zone in front of the power panel */}
      <mesh position={[ROOM.minX + 0.95, 0.004, PROPS.pdu.z]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[3.2, 0.14]} />
        <meshStandardMaterial map={hazard} roughness={0.7} metalness={0.2} />
      </mesh>
      <mesh position={[ROOM.minX + 1.1, 0.003, PROPS.pdu.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.02, 3.2]} />
        <meshStandardMaterial color="#c8902f" roughness={0.7} />
      </mesh>
    </group>
  );
}

function ConduitRuns() {
  const m = materials();
  // Conduits rising from the power panel into the cable tray.
  return (
    <group>
      <group position={[ROOM.minX + 0.18, 0, PROPS.pdu.z]}>
        {[-1.42, -1.3, 1.3, 1.42].map((dz, i) => (
          <mesh key={dz} position={[0, 2.95, dz]} material={i % 2 ? m.steel : m.aluminium}>
            <cylinderGeometry args={[0.04, 0.04, 1.3, 20]} />
          </mesh>
        ))}
      </group>
      {/* pipe run along the south wall */}
      {[2.95, 3.12].map((y, i) => (
        <mesh key={y} position={[0, y, ROOM.maxZ - 0.3]} rotation={[0, 0, Math.PI / 2]} material={i ? m.copper : m.steel}>
          <cylinderGeometry args={[0.05, 0.05, 13.6, 20]} />
        </mesh>
      ))}
    </group>
  );
}

export function ControlRoom() {
  const wx0 = WINDOW.x0;
  const wx1 = WINDOW.x1;
  const leftW = wx0 - ROOM.minX;
  const rightW = ROOM.maxX - wx1;
  return (
    <group>
      <Floor />
      <Ceiling />
      {/* north wall, built around the window opening */}
      <Wall position={[ROOM.minX + leftW / 2, H / 2, ROOM.minZ - T / 2]} size={[leftW, H, T]} />
      <Wall position={[ROOM.maxX - rightW / 2, H / 2, ROOM.minZ - T / 2]} size={[rightW, H, T]} />
      <Wall position={[0, WINDOW.y0 / 2, ROOM.minZ - T / 2]} size={[wx1 - wx0, WINDOW.y0, T]} />
      <Wall position={[0, (WINDOW.y1 + H) / 2, ROOM.minZ - T / 2]} size={[wx1 - wx0, H - WINDOW.y1, T]} />
      {/* remaining walls */}
      <Wall position={[ROOM.minX - T / 2, H / 2, 0]} size={[T, H, 12 + 2 * T]} />
      <Wall position={[ROOM.maxX + T / 2, H / 2, 0]} size={[T, H, 12 + 2 * T]} />
      <Wall position={[0, H / 2, ROOM.maxZ + T / 2]} size={[14 + 2 * T, H, T]} />
      {/* roof slab so low sunlight cannot leak in over the walls */}
      <mesh position={[0, H + 0.2, 0]} castShadow>
        <boxGeometry args={[14.6, 0.4, 12.6]} />
        <meshStandardMaterial color="#1a1c1f" />
      </mesh>
      <Ribs />
      <ObservationWindow />
      <Hatch />
      <Signage />
      <FloorMarkings />
      <ConduitRuns />
    </group>
  );
}
