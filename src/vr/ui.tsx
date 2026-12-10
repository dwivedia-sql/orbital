import { Text } from '@react-three/drei';
import { configureTextBuilder } from 'troika-three-text';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useState, type ComponentProps, type ReactNode } from 'react';
import * as THREE from 'three';
import barlow from '@fontsource/barlow/files/barlow-latin-500-normal.woff?url';
import barlowBold from '@fontsource/barlow/files/barlow-latin-600-normal.woff?url';
import barlowCond from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff?url';
import plexMono from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff?url';
import plexGreek from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-greek-500-normal.woff?url';

/**
 * A tiny kit for flat interfaces inside VR: cards, text and buttons.
 *
 * A headset cannot show web pages, so anything the player reads or presses
 * in VR is drawn as 3D geometry. Sizes are in metres; at the usual reading
 * distance of about a metre, 0.03 m text reads like 16 px on a laptop.
 * Layout uses top-left coordinates with y growing downward, like a page.
 */

export const C = {
  bg: '#0b0d10',
  bg2: '#14171c',
  bg3: '#1d2228',
  bg4: '#29303a',
  line: '#3b414a',
  text0: '#eceae5',
  text1: '#b3b5b8',
  text2: '#7d8187',
  amber: '#e3a54a',
  ok: '#a2c4aa',
  red: '#e2563f',
} as const;

/**
 * Every font is bundled, so VR text never downloads anything. The station's
 * fonts have no Greek letters, so Ω (ohms) falls back to IBM Plex Sans,
 * set as the text engine's default font.
 */
configureTextBuilder({ defaultFontURL: plexGreek });
const FONTS = { ui: barlow, bold: barlowBold, cond: barlowCond, mono: plexMono } as const;

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
/**
 * Swaps the few symbols the bundled fonts lack for plain equivalents
 * (CO₂ becomes CO2), so the text engine never reaches for an online font.
 */
export function vrText(s: string): string {
  return s
    .replace(/[₀-₉]/g, (c) => String(SUBSCRIPTS.indexOf(c)))
    .replace(/→/g, 'to')
    .replace(/≈/g, '~')
    .replace(/✓/g, '')
    .replace(/∞/g, 'infinite')
    // In VR you point and pull the trigger rather than click.
    .replace(/\bClick\b/g, 'Select')
    .replace(/\bclick\b/g, 'select');
}

/** Stops a ray from passing through a card to whatever is behind it. */
const swallow = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.stopPropagation();

type TextProps = Omit<ComponentProps<typeof Text>, 'children' | 'font' | 'position'>;

export function Label({
  children,
  x = 0,
  y = 0,
  size = 0.028,
  color = C.text0,
  font = 'ui',
  ...rest
}: { children: string; x?: number; y?: number; size?: number; font?: keyof typeof FONTS } & TextProps) {
  return (
    <Text
      position={[x, -y, 0.002]}
      fontSize={size}
      color={color}
      font={FONTS[font]}
      anchorX="left"
      anchorY="top"
      lineHeight={1.3}
      {...rest}
    >
      {vrText(children)}
    </Text>
  );
}

/** Small capitals above a heading, like the desktop "overline" style. */
export function Overline({ children, color = C.text2, ...rest }: Parameters<typeof Label>[0]) {
  return <Label font="cond" size={0.022} letterSpacing={0.12} color={color} {...rest}>{children.toUpperCase()}</Label>;
}

/** A flat rectangle; children use top-left coordinates. */
export function Rect({ x = 0, y = 0, w, h, color, opacity = 1 }: { x?: number; y?: number; w: number; h: number; color: string; opacity?: number }) {
  return (
    <mesh position={[x + w / 2, -(y + h / 2), 0.001]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial color={color} transparent={opacity < 1} opacity={opacity} toneMapped={false} />
    </mesh>
  );
}

/** A floating card. Its group origin is the card's centre; children are laid out from the top-left corner. */
export function Card({ w, h, children, accent = C.line, ...group }: { w: number; h: number; children: ReactNode; accent?: string } & ComponentProps<'group'>) {
  return (
    <group {...group}>
      <group onPointerOver={swallow} onPointerMove={swallow} onClick={swallow}>
        <mesh position={[0, 0, -0.002]}>
          <planeGeometry args={[w + 0.008, h + 0.008]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
        <mesh>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial color={C.bg} transparent opacity={0.96} toneMapped={false} />
        </mesh>
      </group>
      <group position={[-w / 2, h / 2, 0]}>{children}</group>
    </group>
  );
}

export type ButtonTone = 'primary' | 'secondary' | 'danger' | 'selected';

const TONES: Record<ButtonTone, { bg: string; hover: string; text: string }> = {
  primary: { bg: C.amber, hover: '#f1bd6b', text: '#16120b' },
  secondary: { bg: C.bg3, hover: C.bg4, text: C.text0 },
  danger: { bg: '#5a2219', hover: '#7a2e22', text: '#ffd9d2' },
  selected: { bg: '#3a3220', hover: '#4a3f27', text: C.amber },
};

/**
 * A pressable button. The handlers sit on the group, so pointing at the
 * label counts as pointing at the button.
 */
export function Button({
  label,
  onPress,
  x = 0,
  y = 0,
  w = 0.22,
  h = 0.06,
  tone = 'secondary',
  disabled = false,
  size = 0.024,
  id,
}: {
  label: string;
  /** Names the button for tests when its label is not unique. */
  id?: string;
  onPress: () => void;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  tone?: ButtonTone;
  disabled?: boolean;
  size?: number;
}) {
  const [hover, setHover] = useState(false);
  const t = TONES[tone];
  return (
    <group
      name={`vr-button:${id ?? label}`}
      position={[x + w / 2, -(y + h / 2), 0.003]}
      onPointerEnter={(e) => {
        e.stopPropagation();
        setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onPointerOver={swallow}
      onPointerMove={swallow}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onPress();
      }}
    >
      <mesh position={[0, 0, -0.001]} visible={hover && !disabled}>
        <planeGeometry args={[w + 0.008, h + 0.008]} />
        <meshBasicMaterial color={C.text0} toneMapped={false} />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial color={disabled ? C.bg2 : hover ? t.hover : t.bg} toneMapped={false} />
      </mesh>
      <Text
        position={[0, 0, 0.002]}
        fontSize={size}
        color={disabled ? C.text2 : t.text}
        font={FONTS.bold}
        anchorX="center"
        anchorY="middle"
        maxWidth={w - 0.02}
        textAlign="center"
      >
        {vrText(label)}
      </Text>
    </group>
  );
}

/**
 * Where to put a card so it floats in front of the player at a comfortable
 * reading distance, facing them. Worked out once, when the card opens, so it
 * stays put in the room instead of following the head around.
 */
export function useFacingPlacement(distance = 1.0, drop = 0.12): { position: [number, number, number]; yaw: number } {
  const camera = useThree((s) => s.camera);
  const [placement] = useState(() => {
    const head = camera.getWorldPosition(new THREE.Vector3());
    const dir = camera.getWorldDirection(new THREE.Vector3());
    const yaw = Math.atan2(-dir.x, -dir.z);
    return {
      position: [head.x - Math.sin(yaw) * distance, Math.max(0.9, head.y - drop), head.z - Math.cos(yaw) * distance] as [number, number, number],
      yaw,
    };
  });
  return placement;
}
