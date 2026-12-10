import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useApp, type FocusTarget } from '../../state/appStore';

export interface InteractableDef extends FocusTarget {
  onInteract: () => void;
}

/** Objects the player can target, keyed by their root Object3D. */
const registry = new Map<THREE.Object3D, InteractableDef>();

/** Where a VR controller ray last touched an object, for the floating label. */
export const xrPointerHit = new THREE.Vector3();

/**
 * Wraps scene content so it can be targeted with the crosshair. The
 * definition is read through a ref, so changing labels never re-registers.
 */
export function Interactable({ children, ...def }: InteractableDef & { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const defRef = useRef(def);
  defRef.current = def;

  useEffect(() => {
    const obj = group.current!;
    const proxy: InteractableDef = {
      get id() { return defRef.current.id; },
      get label() { return defRef.current.label; },
      get verb() { return defRef.current.verb; },
      onInteract: () => defRef.current.onInteract(),
    };
    registry.set(obj, proxy);
    return () => {
      registry.delete(obj);
    };
  }, []);

  // In VR the controller ray is the pointer. It reaches these handlers
  // through the WebXR pointer events, and they feed the same focus and
  // onInteract as the mouse and crosshair do. On the desktop they are left
  // off, so a mouse click is never handled twice.
  const xr = useApp((s) => s.xrActive);
  if (!xr) return <group ref={group}>{children}</group>;
  const focus = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    xrPointerHit.copy(e.point);
    const app = useApp.getState();
    if (app.overlay !== null) return;
    const { id, label, verb } = defRef.current;
    if (app.focus?.id !== id) app.setFocus({ id, label, verb });
  };
  return (
    <group
      ref={group}
      onPointerOver={focus}
      onPointerMove={focus}
      onPointerOut={() => {
        const app = useApp.getState();
        if (app.focus?.id === defRef.current.id) app.setFocus(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        const app = useApp.getState();
        if (app.overlay !== null) return;
        app.setFocus(null);
        defRef.current.onInteract();
      }}
    >
      {children}
    </group>
  );
}

/** Triggers an object's interaction by id: how click-to-move opens what it walked to. */
export function interactById(id: string): void {
  for (const def of registry.values()) {
    if (def.id === id) {
      def.onInteract();
      return;
    }
  }
}

const REACH = 3.2;
/** Clicking can target anything visible in the room, not just what is within arm's reach. */
const CLICK_REACH = 16;
const CENTER = new THREE.Vector2(0, 0);

function findInteractable(obj: THREE.Object3D | null): InteractableDef | null {
  for (let o = obj; o; o = o.parent) {
    const def = registry.get(o);
    if (def) return def;
  }
  return null;
}

/**
 * Works out what the player is pointing at each frame.
 *
 * Free look: the ray comes from the centre of the view (the crosshair) and
 * only reaches arm's length. Click to move: the ray comes from the mouse
 * cursor and reaches across the room, because clicking walks you there.
 * In VR the controller ray is a third source (see Interactable); this
 * system is switched off there and nothing downstream changes.
 */
export function InteractionSystem() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const raycaster = useRef(new THREE.Raycaster());
  const focused = useRef<InteractableDef | null>(null);

  useFrame(({ pointer }) => {
    const app = useApp.getState();
    if (app.overlay !== null) return;
    const click = app.navMode === 'click';
    raycaster.current.near = 0.05;
    raycaster.current.far = click ? CLICK_REACH : REACH;
    raycaster.current.setFromCamera(click ? pointer : CENTER, camera);
    const hits = raycaster.current.intersectObjects([...registry.keys()], true);
    const def = hits.length > 0 ? findInteractable(hits[0]!.object) : null;
    if (def?.id !== focused.current?.id) {
      focused.current = def;
      app.setFocus(def ? { id: def.id, label: def.label, verb: def.verb } : null);
    }
    gl.domElement.style.cursor = click ? (def ? 'pointer' : 'grab') : '';
  });

  useEffect(() => {
    const canvas = gl.domElement;
    const act = () => {
      const app = useApp.getState();
      const target = focused.current;
      if (app.overlay !== null || !target) return;
      if (app.navMode === 'click') app.travelTo(target.id);
      else if (app.pointerLocked) target.onInteract();
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && !e.repeat) act();
    };

    // Free look interacts on mouse down. Click to move waits for mouse up and
    // ignores the click if the mouse was dragged, because dragging looks around.
    let downAt: [number, number] | null = null;
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (useApp.getState().navMode === 'free') act();
      else if (e.target === canvas) downAt = [e.clientX, e.clientY];
    };
    const onUp = (e: MouseEvent) => {
      if (e.button !== 0 || !downAt) return;
      const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
      downAt = null;
      if (moved < 5 && useApp.getState().navMode === 'click') act();
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
    };
  }, [gl]);

  return null;
}
