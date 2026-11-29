import * as THREE from 'three';
import { createNoise2D } from '../../lib/noise';

/**
 * Procedural canvas textures. Generated once at load and cached, so the
 * station ships without image assets and renders identically offline.
 */

const cache = new Map<string, THREE.Texture>();

function canvasTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number, height: number) => void,
  options: { repeat?: [number, number]; color?: boolean; height?: number } = {},
): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = options.height ?? size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if (options.repeat) tex.repeat.set(...options.repeat);
  if (options.color !== false) tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

function speckle(ctx: CanvasRenderingContext2D, size: number, seed: number, scale: number, alpha: number) {
  const { fbm } = createNoise2D(seed);
  const img = ctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * scale, (y / size) * scale, 4);
      const i = (y * size + x) * 4;
      const d = n * 255 * alpha;
      img.data[i] = Math.max(0, Math.min(255, img.data[i]! + d));
      img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1]! + d));
      img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2]! + d));
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Dark steel deck plates: one texture tile covers a 2 m × 2 m area of four plates. */
export function deckPlateMaps() {
  const draw = (rough: boolean) => (ctx: CanvasRenderingContext2D, s: number) => {
    ctx.fillStyle = rough ? '#8a8a8a' : '#2a2d31';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, rough ? 11 : 7, 10, rough ? 0.22 : 0.07);
    const half = s / 2;
    ctx.strokeStyle = rough ? '#e0e0e0' : '#121417';
    ctx.lineWidth = 4;
    for (const o of [0, half]) {
      ctx.strokeRect(o + 2, 2, half - 4, s - 4);
      ctx.strokeRect(2, o + 2, s - 4, half - 4);
    }
    // bolt heads at plate corners
    ctx.fillStyle = rough ? '#5a5a5a' : '#3d4146';
    for (const x of [14, half - 14, half + 14, s - 14]) {
      for (const y of [14, half - 14, half + 14, s - 14]) {
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // worn walkway scuffs
    if (!rough) {
      ctx.globalAlpha = 0.05;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let i = 0; i < 140; i++) {
        const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const y = (Math.sin(i * 78.233) * 12345.678) % 1;
        ctx.beginPath();
        ctx.moveTo(Math.abs(x) * s, Math.abs(y) * s);
        ctx.lineTo(Math.abs(x) * s + 30 * Math.cos(i), Math.abs(y) * s + 6 * Math.sin(i));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  };
  return {
    map: canvasTexture('deck-color', 512, draw(false), { repeat: [7, 6] }),
    roughnessMap: canvasTexture('deck-rough', 512, draw(true), { repeat: [7, 6], color: false }),
  };
}

/** Vertical wall cladding with seams, fasteners and a lower kick-panel. */
export function wallPanelMaps() {
  const draw = (rough: boolean) => (ctx: CanvasRenderingContext2D, s: number) => {
    ctx.fillStyle = rough ? '#9a9a9a' : '#3a3e44';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, rough ? 21 : 5, 6, rough ? 0.18 : 0.05);
    ctx.fillStyle = rough ? '#6a6a6a' : '#2b2e33';
    ctx.fillRect(0, s * 0.78, s, s * 0.22); // kick panel band
    ctx.strokeStyle = rough ? '#d0d0d0' : '#1a1c20';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, s - 4, s - 4);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.78);
    ctx.lineTo(s, s * 0.78);
    ctx.moveTo(0, s * 0.18);
    ctx.lineTo(s, s * 0.18);
    ctx.stroke();
    ctx.fillStyle = rough ? '#555' : '#4c5157';
    for (const y of [s * 0.09, s * 0.48, s * 0.89]) {
      for (const x of [16, s - 16]) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!rough) {
      // vent slots
      ctx.fillStyle = '#1c1e22';
      for (let i = 0; i < 6; i++) ctx.fillRect(s * 0.3, s * 0.82 + i * 12, s * 0.4, 5);
    }
  };
  return {
    map: canvasTexture('wall-color', 512, draw(false), { repeat: [1, 1] }),
    roughnessMap: canvasTexture('wall-rough', 512, draw(true), { repeat: [1, 1], color: false }),
  };
}

export function hazardStripeTexture() {
  return canvasTexture('hazard', 256, (ctx, s) => {
    ctx.fillStyle = '#16171a';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#c8902f';
    for (let i = -s; i < s * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i + 32 - s, s);
      ctx.lineTo(i - s, s);
      ctx.closePath();
      ctx.fill();
    }
    speckle(ctx, s, 3, 8, 0.12);
  }, { repeat: [8, 1] });
}

export function regolithTexture() {
  return canvasTexture('regolith', 1024, (ctx, s) => {
    ctx.fillStyle = '#7e7c78';
    ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 41, 24, 0.22);
    speckle(ctx, s, 42, 90, 0.1);
  }, { repeat: [60, 60] });
}

/** A cloudy blue marble generated from layered noise. */
export function earthTexture() {
  return canvasTexture('earth', 1024, (ctx, s) => {
    const { fbm } = createNoise2D(1969);
    const clouds = createNoise2D(2024);
    const img = ctx.createImageData(s, s / 2);
    const h = s / 2;
    for (let y = 0; y < h; y++) {
      const lat = (y / h) * Math.PI - Math.PI / 2;
      for (let x = 0; x < s; x++) {
        const lon = (x / s) * Math.PI * 2;
        // sample on a sphere so the texture wraps without a seam
        const cx = Math.cos(lat) * Math.cos(lon);
        const cy = Math.cos(lat) * Math.sin(lon);
        const cz = Math.sin(lat);
        const land = fbm(cx * 1.6 + 5, cy * 1.6 + cz * 1.3, 6);
        const cl = clouds.fbm(cx * 3 + cz, cy * 3 - cz * 2, 5);
        const polar = Math.abs(lat) > 1.2;
        let r: number, g: number, b: number;
        if (polar) [r, g, b] = [236, 240, 244];
        else if (land > 0.08) {
          const t = Math.min(1, (land - 0.08) * 4);
          [r, g, b] = [86 + 70 * t, 104 + 40 * t, 62 + 30 * t];
        } else {
          const t = Math.max(0, Math.min(1, (land + 0.4) * 1.6));
          [r, g, b] = [14 + 20 * t, 42 + 40 * t, 92 + 50 * t];
        }
        const c = Math.max(0, Math.min(1, (cl - 0.02) * 3.2));
        const i = (y * s + x) * 4;
        img.data[i] = r + (250 - r) * c;
        img.data[i + 1] = g + (252 - g) * c;
        img.data[i + 2] = b + (255 - b) * c;
        img.data[i + 3] = 255;
      }
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, s, s);
    ctx.putImageData(img, 0, 0);
    // stretch the equirectangular half-canvas to fill the square texture
    ctx.drawImage(ctx.canvas, 0, 0, s, h, 0, 0, s, s);
  });
}

/** Stenciled signage, e.g. "PDU-1 · 28 VDC". Aspect is width:height in metres. */
export function signTexture(key: string, lines: string[], aspect: number, accent = '#c8902f') {
  const w = 512;
  const h = Math.round(w / aspect);
  return canvasTexture(`sign-${key}`, w, (ctx, cw, ch) => {
    ctx.fillStyle = '#141619';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, Math.max(6, cw * 0.015), ch);
    ctx.fillStyle = '#d8d6d0';
    ctx.textBaseline = 'middle';
    const step = ch / (lines.length + 1);
    lines.forEach((line, i) => {
      const px = i === 0 ? Math.min(ch * 0.42, cw * 0.11) : Math.min(ch * 0.24, cw * 0.06);
      ctx.font = `${i === 0 ? 600 : 500} ${px}px "Barlow Condensed", sans-serif`;
      ctx.fillText(line, cw * 0.05, step * (i + 1));
    });
  }, { repeat: [1, 1], height: h });
}
