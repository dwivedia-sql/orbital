import * as THREE from 'three';

/**
 * The station's shared material palette. Created once and reused, so the
 * renderer compiles a handful of shader programs instead of one per mesh.
 */
let palette: ReturnType<typeof createPalette> | null = null;

function createPalette() {
  const std = (color: string, metalness: number, roughness: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  return {
    graphite: std('#25292e', 0.7, 0.42),
    graphiteDeep: std('#16191c', 0.6, 0.5),
    steel: std('#4b5158', 0.85, 0.34),
    aluminium: std('#9aa0a6', 0.9, 0.3),
    paintedWhite: std('#c9c5bc', 0.15, 0.55),
    paintedGrey: std('#5c6168', 0.35, 0.55),
    rubber: std('#0f1012', 0, 0.9),
    amberPaint: std('#b9842d', 0.3, 0.5),
    copper: std('#b06f43', 0.95, 0.32),
    cableBlack: std('#141517', 0.1, 0.65),
    cableAmber: std('#8a5d1c', 0.1, 0.6),
    screenOff: std('#050607', 0.2, 0.25),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#9fb4c4',
      metalness: 0,
      roughness: 0.04,
      transparent: true,
      opacity: 0.1,
      envMapIntensity: 1.4,
      depthWrite: false,
    }),
  };
}

export function materials() {
  palette ??= createPalette();
  return palette;
}

/** An emissive indicator material; the caller animates emissiveIntensity. */
export function indicatorMaterial(color: string) {
  return new THREE.MeshStandardMaterial({
    color: '#111',
    emissive: new THREE.Color(color),
    emissiveIntensity: 2,
    roughness: 0.4,
    toneMapped: false,
  });
}
