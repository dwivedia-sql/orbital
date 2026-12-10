import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import { useApp } from '../../state/appStore';
import { useMission } from '../../state/missionStore';
import { Interactable } from '../interaction/Interactable';
import { PROPS, ROOM } from '../layout';
import { indicatorMaterial, materials } from '../materials/materials';
import { motionReduced } from '../a11y';
import { paintScreenFrame, screenStyle, useLiveCanvas, type CanvasPainter } from './useLiveCanvas';

const inspect = (id: string) => () => useApp.getState().openOverlay('inspect', id);

export function BatteryBank() {
  const m = materials();
  const charge = useMemo(() => indicatorMaterial('#8fe3a8'), []);
  useFrame(({ clock }) => {
    const amps = useMission.getState().snapshot.status.totalAmps;
    const breathe = motionReduced() ? 0.5 : 0.5 + 0.5 * Math.sin(clock.elapsedTime * 2);
    charge.emissiveIntensity = 1.2 + Math.min(1.5, amps / 3) * breathe;
  });
  const { z, width, depth } = PROPS.battery;
  return (
    <Interactable id="battery" label="Battery" verb="Look closer" onInteract={inspect('battery')}>
      <group position={[ROOM.minX + depth / 2 + 0.02, 0, z]} rotation={[0, Math.PI / 2, 0]}>
        <RoundedBox args={[width, 1.5, depth]} radius={0.02} smoothness={2} position={[0, 0.75, 0]} material={m.graphite} castShadow receiveShadow />
        {Array.from({ length: 3 }, (_, row) =>
          Array.from({ length: 4 }, (_, col) => (
            <group key={`${row}-${col}`} position={[-0.66 + col * 0.44, 0.3 + row * 0.42, depth / 2 + 0.01]}>
              <mesh material={m.paintedGrey}>
                <boxGeometry args={[0.38, 0.34, 0.02]} />
              </mesh>
              <mesh position={[0.13, 0.12, 0.012]} material={charge}>
                <boxGeometry args={[0.05, 0.016, 0.004]} />
              </mesh>
            </group>
          )),
        )}
        <mesh position={[0, 1.52, 0]} material={m.steel}>
          <boxGeometry args={[width + 0.04, 0.04, depth + 0.04]} />
        </mesh>
      </group>
    </Interactable>
  );
}

export function SparesLocker() {
  const m = materials();
  const { z, width, depth } = PROPS.spares;
  return (
    <Interactable id="spares" label="Spare parts" verb="Look closer" onInteract={inspect('spares')}>
      <group position={[ROOM.minX + depth / 2 + 0.02, 0, z]} rotation={[0, Math.PI / 2, 0]}>
        <RoundedBox args={[width, 2.1, depth]} radius={0.02} smoothness={2} position={[0, 1.05, 0]} material={m.paintedGrey} castShadow receiveShadow />
        <mesh position={[0, 1.05, depth / 2 + 0.003]} material={m.graphiteDeep}>
          <boxGeometry args={[width - 0.1, 1.95, 0.005]} />
        </mesh>
        {[0.4, 0.85, 1.3, 1.75].map((y, i) => (
          <group key={y} position={[0, y, depth / 2 - 0.15]}>
            <mesh material={m.steel}>
              <boxGeometry args={[width - 0.14, 0.02, 0.3]} />
            </mesh>
            {Array.from({ length: 3 }, (_, k) => (
              <mesh key={k} position={[-0.26 + k * 0.26, 0.09, 0]} material={(i + k) % 3 === 0 ? m.amberPaint : m.paintedWhite}>
                <boxGeometry args={[0.18, 0.16, 0.22]} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[width / 2 - 0.08, 1.1, depth / 2 + 0.03]} material={m.aluminium}>
          <boxGeometry args={[0.02, 0.3, 0.03]} />
        </mesh>
      </group>
    </Interactable>
  );
}

const paintOffline = (title: string, mission: string): CanvasPainter => (ctx, w, h) => {
  paintScreenFrame(ctx, w, h, title, { text: 'NOT SIMULATED', color: screenStyle.dim });
  ctx.fillStyle = screenStyle.dim;
  ctx.font = screenStyle.mono(16);
  ctx.fillText(mission, 20, 90);
  ctx.fillText('IN DEVELOPMENT', 20, 120);
};

/** The thermostat's own screen: what it reads, and what it is doing about it. It never shows the room thermometer. */
const paintThermal: CanvasPainter = (ctx, w, h, t) => {
  const { snapshot, def } = useMission.getState();
  const sensor = snapshot.status.sensors.TEMP;
  const pump = snapshot.status.loads.PUMP;
  const controller = def.station.controllers?.find((c) => c.sensor === 'TEMP');
  if (!sensor || !pump || !controller) {
    // Another mission is running: the loop works normally in the background.
    paintScreenFrame(ctx, w, h, 'THERMOSTAT', { text: 'AUTO', color: screenStyle.ok });
    ctx.fillStyle = screenStyle.dim;
    ctx.font = screenStyle.mono(16);
    ctx.fillText('LOOP NOMINAL', 20, 100);
    return;
  }
  const fault = sensor.value === null;
  const running = pump.state === 'nominal' || pump.state === 'undervoltage' || pump.state === 'overvoltage';
  paintScreenFrame(ctx, w, h, 'THERMOSTAT', fault ? { text: 'SENSOR FAULT', color: screenStyle.red } : { text: 'AUTO', color: screenStyle.ok });
  ctx.fillStyle = fault ? screenStyle.red : screenStyle.text;
  ctx.font = screenStyle.mono(fault ? 30 : 50, 500);
  ctx.fillText(fault ? '-- . - °C' : `${sensor.value!.toFixed(1)} °C`, 20, 112);
  ctx.font = screenStyle.mono(15, 500);
  ctx.fillStyle = running ? screenStyle.ok : screenStyle.dim;
  const blink = running && !motionReduced() && Math.sin(t * 4) < 0 ? ' ' : '●';
  ctx.fillText(`${running ? blink : '○'} PUMP ${running ? 'RUNNING' : 'STANDBY'}`, 20, 148);
  ctx.fillStyle = screenStyle.dim;
  ctx.fillText(`ON ${controller.onAbove}  OFF ${controller.offBelow}`, 190, 148);
};
const paintWater = paintOffline('WATER RECOVERY', 'MISSION 03');

/** The cooling loop's rack: the coolant pump, its pipes and the thermostat's screen. Mission 02 is about it. */
export function ThermalRack() {
  const m = materials();
  const tex = useLiveCanvas(320, 180, paintThermal, 500);
  const { z, width, depth } = PROPS.thermal;
  return (
    <Interactable id="thermal" label="Cooling system" verb="Look closer" onInteract={inspect('thermal')}>
      <group position={[ROOM.maxX - depth / 2 - 0.02, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
        <RoundedBox args={[width, 2.2, depth]} radius={0.02} smoothness={2} position={[0, 1.1, 0]} material={m.graphite} castShadow receiveShadow />
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i} position={[-0.65 + i * 0.1, 0.9, depth / 2 + 0.02]} material={m.aluminium}>
            <boxGeometry args={[0.02, 1.1, 0.04]} />
          </mesh>
        ))}
        {[0.25, 1.55].map((y, i) => (
          <mesh key={y} position={[0, y, depth / 2 + 0.06]} rotation={[0, 0, Math.PI / 2]} material={i ? m.copper : m.steel}>
            <cylinderGeometry args={[0.04, 0.04, width - 0.1, 10]} />
          </mesh>
        ))}
        <mesh position={[0, 1.88, depth / 2 + 0.012]}>
          <planeGeometry args={[0.6, 0.34]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
    </Interactable>
  );
}

/** Mission 03 hardware: tanks and filter train, not yet simulated. */
export function WaterRecovery() {
  const m = materials();
  const tex = useLiveCanvas(320, 180, paintWater, 5000);
  const { z, width, depth } = PROPS.water;
  return (
    <Interactable id="water" label="Water recycler (Mission 03)" verb="Look closer" onInteract={inspect('water')}>
      <group position={[ROOM.maxX - depth / 2 - 0.02, 0, z]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0.06, 0]} material={m.graphiteDeep}>
          <boxGeometry args={[width, 0.12, depth]} />
        </mesh>
        {[-0.55, 0.05].map((dx) => (
          <group key={dx} position={[dx, 0, -0.05]}>
            <mesh position={[0, 1.05, 0]} material={m.paintedWhite} castShadow>
              <cylinderGeometry args={[0.32, 0.32, 1.8, 28]} />
            </mesh>
            {[0.3, 1.8].map((y) => (
              <mesh key={y} position={[0, y, 0]} material={m.steel}>
                <cylinderGeometry args={[0.335, 0.335, 0.05, 28]} />
              </mesh>
            ))}
          </group>
        ))}
        {[0.55, 0.8].map((dx) => (
          <mesh key={dx} position={[dx, 0.75, 0.2]} material={m.steel} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 1.2, 16]} />
          </mesh>
        ))}
        <mesh position={[0.25, 1.72, 0.0]} rotation={[0, 0, Math.PI / 2]} material={m.steel}>
          <cylinderGeometry args={[0.035, 0.035, 1.4, 10]} />
        </mesh>
        <mesh position={[0.68, 1.55, 0.36]}>
          <planeGeometry args={[0.5, 0.28]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
    </Interactable>
  );
}
