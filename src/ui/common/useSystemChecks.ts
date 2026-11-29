import { useEffect, useState } from 'react';

export interface SystemChecks {
  webgl2: boolean;
  pointerLock: boolean;
  renderer: string;
}

/** Real capability checks, shown on the landing screen before a judge clicks in. */
export function useSystemChecks(): SystemChecks | null {
  const [checks, setChecks] = useState<SystemChecks | null>(null);
  useEffect(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    let renderer = 'Unavailable';
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'WebGL 2';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    setChecks({ webgl2: gl !== null, pointerLock: 'requestPointerLock' in document.body, renderer });
  }, []);
  return checks;
}

export function useClock(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function utcTime(d: Date): string {
  return d.toISOString().slice(11, 19);
}
