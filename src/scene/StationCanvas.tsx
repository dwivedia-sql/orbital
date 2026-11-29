import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Suspense } from 'react';
import * as THREE from 'three';
import { DesktopControls } from '../controls/DesktopControls';
import { requestPointerLock } from '../controls/pointerLock';
import { useApp, type Quality } from '../state/appStore';
import { ControlRoom } from './environment/ControlRoom';
import { InteriorLighting } from './environment/InteriorLighting';
import { ExteriorLights, LunarExterior } from './environment/LunarExterior';
import { InteractionSystem } from './interaction/Interactable';
import { EYE_HEIGHT, SPAWNS } from './layout';
import { CentralConsole, CommsStation, ObservationBench, ServerRacks } from './props/Consoles';
import { BatteryBank, SparesLocker, ThermalRack, WaterRecovery } from './props/Equipment';
import { PowerPanel } from './props/PowerPanel';
import { Scrubber } from './props/Scrubber';

const QUALITY: Record<Quality, { dpr: [number, number]; shadows: boolean; post: boolean }> = {
  high: { dpr: [1, 2], shadows: true, post: true },
  balanced: { dpr: [1, 1.25], shadows: true, post: true },
  performance: { dpr: [0.75, 1], shadows: false, post: false },
};

/**
 * Reflections come from a tiny studio of emissive cards rendered into a
 * cube map at startup. It is generated locally, so no HDR download is
 * needed and the station works offline.
 */
function StationReflections() {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={0.55}>
      <Lightformer form="rect" intensity={2.2} color="#fff1dc" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 1, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#d8e2ff" position={[0, 1.8, -8]} scale={[9, 2.2, 1]} />
      <Lightformer form="rect" intensity={0.4} color="#ff6a3d" position={[-8, 1, 0]} rotation-y={Math.PI / 2} scale={[6, 1, 1]} />
    </Environment>
  );
}

export function StationCanvas() {
  const quality = useApp((s) => s.quality);
  const q = QUALITY[quality];

  return (
    <div className="station-canvas" onClick={() => useApp.getState().overlay === null && requestPointerLock()}>
      <Canvas
        key={quality}
        shadows={q.shadows}
        dpr={q.dpr}
        camera={{ fov: 72, near: 0.05, far: 4000, position: [SPAWNS.start.x, EYE_HEIGHT, SPAWNS.start.z] }}
        gl={{ antialias: !q.post, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color attach="background" args={['#000000']} />
        <Suspense fallback={null}>
          <ExteriorLights shadows={q.shadows} />
          <LunarExterior />
          <ControlRoom />
          <InteriorLighting />
          <PowerPanel />
          <Scrubber />
          <CentralConsole />
          <CommsStation />
          <ServerRacks />
          <ObservationBench />
          <BatteryBank />
          <SparesLocker />
          <ThermalRack />
          <WaterRecovery />
          <StationReflections />
        </Suspense>
        <DesktopControls />
        <InteractionSystem />
        {q.post && (
          <EffectComposer multisampling={0}>
            <SMAA />
            <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.92} luminanceSmoothing={0.15} />
            <Vignette offset={0.32} darkness={0.62} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
