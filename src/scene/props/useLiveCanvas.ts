import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export type CanvasPainter = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

/**
 * A CanvasTexture redrawn on an interval, for in-world displays. Painters
 * read simulation state with `store.getState()` so screens update without
 * re-rendering React.
 */
export function useLiveCanvas(width: number, height: number, paint: CanvasPainter, intervalMs = 250) {
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { canvas, texture };
  }, [width, height]);

  useEffect(() => {
    const ctx = canvas.getContext('2d')!;
    const start = performance.now();
    const draw = () => {
      paint(ctx, width, height, (performance.now() - start) / 1000);
      texture.needsUpdate = true;
    };
    draw();
    const id = window.setInterval(draw, intervalMs);
    return () => window.clearInterval(id);
  }, [canvas, texture, paint, width, height, intervalMs]);

  useEffect(() => () => texture.dispose(), [texture]);

  return texture;
}

/** Shared drawing helpers so every in-world display has the same visual language. */
export const screenStyle = {
  bg: '#07090b',
  grid: 'rgba(160, 175, 190, 0.07)',
  text: '#d9dcdf',
  dim: '#6f777f',
  amber: '#e3a54a',
  red: '#e2563f',
  ok: '#a2c4aa',
  mono: (px: number, weight = 400) => `${weight} ${px}px "IBM Plex Mono", monospace`,
  cond: (px: number, weight = 600) => `${weight} ${px}px "Barlow Condensed", sans-serif`,
};

export function paintScreenFrame(ctx: CanvasRenderingContext2D, w: number, h: number, title: string, status?: { text: string; color: string }) {
  ctx.fillStyle = screenStyle.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = screenStyle.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#0e1114';
  ctx.fillRect(0, 0, w, 44);
  ctx.fillStyle = screenStyle.text;
  ctx.font = screenStyle.cond(24);
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 18, 23);
  if (status) {
    ctx.font = screenStyle.mono(16, 500);
    const tw = ctx.measureText(status.text).width;
    ctx.fillStyle = status.color;
    ctx.fillRect(w - tw - 46, 13, 10, 18);
    ctx.fillText(status.text, w - tw - 28, 23);
  }
}
