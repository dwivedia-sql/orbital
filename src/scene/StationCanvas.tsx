import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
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
import { TourBeacon } from './props/TourBeacon';

/** Optional VR mode, loaded only when it is switched on so the desktop download stays the same size. */
const VRRoot = lazy(() => import('../vr/VRRoot'));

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

/**
 * Nothing that casts a shadow ever moves (walls, cabinets, the console),
 * so the shadow map is rendered for the first second while the scene
 * loads and then reused. That removes a full extra render pass per frame.
 */
function StaticShadows() {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    if (frames.current < 60) {
      gl.shadowMap.needsUpdate = true;
      frames.current++;
    }
  });
  return null;
}

/** Writes the measured frame rate into the HUD's FPS readout, if it is shown. */
function FpsProbe() {
  const sample = useRef({ frames: 0, elapsed: 0 }).current;
  useFrame((_, dt) => {
    sample.frames++;
    sample.elapsed += dt;
    if (sample.elapsed < 0.5) return;
    const el = document.getElementById('fps-readout');
    if (el) el.textContent = `${Math.round(sample.frames / sample.elapsed)} frames/s`;
    sample.frames = 0;
    sample.elapsed = 0;
  });
  return null;
}

export function StationCanvas() {
  const quality = useApp((s) => s.quality);
  const q = QUALITY[quality];
  // Resolution adapts to the machine: if the frame rate drops, render at a
  // slightly lower pixel ratio rather than stutter.
  const [dpr, setDpr] = useState(q.dpr[1]);
  useEffect(() => setDpr(q.dpr[1]), [q.dpr]);
  const vr = useApp((s) => s.vr);

  const scene = (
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
      <TourBeacon />
    </Suspense>
  );
  // Mouse and keyboard controls, plus effects a headset cannot render.
  // VR mode switches these off while the headset is on.
  const desktop = (
    <>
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
    </>
  );

  return (
    <div className="station-canvas" onClick={() => useApp.getState().overlay === null && !useApp.getState().xrActive && requestPointerLock()}>
      <Canvas
        key={`${quality}-${vr ? 'vr' : 'desktop'}`}
        shadows={q.shadows}
        dpr={dpr}
        camera={{ fov: 72, near: 0.05, far: 4000, position: [SPAWNS.start.x, EYE_HEIGHT, SPAWNS.start.z] }}
        gl={{ antialias: !q.post || vr, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      >
        {/* A headset gets no post-processing, so VR mode keeps the browser's own antialiasing on. */}
        <color attach="background" args={['#000000']} />
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setDpr((d) => Math.max(q.dpr[0], d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(q.dpr[1], d + 0.25))}
          onFallback={() => setDpr(q.dpr[0])}
        />
        {q.shadows && <StaticShadows />}
        <FpsProbe />
        {vr ? (
          <Suspense fallback={null}>
            <VRRoot desktop={desktop}>{scene}</VRRoot>
          </Suspense>
        ) : (
          <>
            {scene}
            {desktop}
          </>
        )}
      </Canvas>
    </div>
  );
}
