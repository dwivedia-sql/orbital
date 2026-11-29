import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useApp, type FocusTarget } from '../../state/appStore';

export interface InteractableDef extends FocusTarget {
  onInteract: () => void;
}

/** Objects the player can target, keyed by their root Object3D. */
const registry = new Map<THREE.Object3D, InteractableDef>();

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

  return <group ref={group}>{children}</group>;
}

const REACH = 3.2;
const CENTER = new THREE.Vector2(0, 0);

function findInteractable(obj: THREE.Object3D | null): InteractableDef | null {
  for (let o = obj; o; o = o.parent) {
    const def = registry.get(o);
    if (def) return def;
  }
  return null;
}

/**
 * Casts a ray from the centre of the view each frame and reports what the
 * crosshair is on. A VR controller would supply its own ray origin and
 * direction here; nothing downstream would change.
 */
export function InteractionSystem() {
  const camera = useThree((s) => s.camera);
  const raycaster = useRef(new THREE.Raycaster(undefined, undefined, 0.05, REACH));
  const focused = useRef<InteractableDef | null>(null);

  useFrame(() => {
    const app = useApp.getState();
    if (app.overlay !== null) return;
    raycaster.current.setFromCamera(CENTER, camera);
    const hits = raycaster.current.intersectObjects([...registry.keys()], true);
    const def = hits.length > 0 ? findInteractable(hits[0]!.object) : null;
    if (def?.id !== focused.current?.id) {
      focused.current = def;
      app.setFocus(def ? { id: def.id, label: def.label, verb: def.verb } : null);
    }
  });

  useEffect(() => {
    const interact = () => {
      const app = useApp.getState();
      if (app.overlay === null && app.pointerLocked) focused.current?.onInteract();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && !e.repeat) interact();
    };
    const onMouse = (e: MouseEvent) => {
      if (e.button === 0) interact();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onMouse);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onMouse);
    };
  }, []);

  return null;
}
