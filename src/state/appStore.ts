import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Screen = 'landing' | 'control' | 'station' | 'debrief';
export type Overlay = 'briefing' | 'panel' | 'inspect' | 'pause' | null;
export type Quality = 'high' | 'balanced' | 'performance';
export type SpawnPoint = 'start' | 'pdu';
/** free: WASD + pointer-locked mouse look. click: visible cursor, click an object to walk to it. */
export type NavMode = 'free' | 'click';

export type TextSize = 'normal' | 'large' | 'xl';

/**
 * What the optional VR mode found on this computer. `headset`: a real
 * WebXR headset. `emulator`: no headset, so a virtual Meta Quest 3 runs in
 * the page. `unsupported`: this browser cannot run either.
 */
export type XRAvailability = 'checking' | 'headset' | 'emulator' | 'unsupported';

/** Accessibility settings. Saved on this computer and applied everywhere. */
export interface A11ySettings {
  textSize: TextSize;
  highContrast: boolean;
  readableFont: boolean;
  colorSafe: boolean;
  /** No flicker, blinking, bobbing or animated transitions. */
  reduceMotion: boolean;
  readAloud: boolean;
  /** Multiplier for mouse and drag look speed. */
  lookSpeed: number;
}

const prefersReducedMotion =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

export const DEFAULT_A11Y: A11ySettings = {
  textSize: 'normal',
  highContrast: false,
  readableFont: false,
  colorSafe: false,
  reduceMotion: prefersReducedMotion,
  readAloud: false,
  lookSpeed: 1,
};

export interface FocusTarget {
  id: string;
  label: string;
  verb: string;
}

interface AppState {
  screen: Screen;
  overlay: Overlay;
  inspectId: string | null;
  focus: FocusTarget | null;
  pointerLocked: boolean;
  quality: Quality;
  presentation: boolean;
  navMode: NavMode;
  a11y: A11ySettings;
  /** Object the walkthrough wants a 3D marker over, e.g. 'pdu'. */
  tourBeacon: string | null;
  /** Click-to-move destination; the token changes on every request. */
  travel: { token: number; to: string | null };
  /** Changing the token moves the player to the named spawn point. */
  spawn: { token: number; at: SpawnPoint };
  /** Optional VR mode. Off by default; nothing VR is loaded until it is turned on. */
  vr: boolean;
  xrAvailability: XRAvailability;
  /** True while an immersive VR session (headset or emulator) is running. */
  xrActive: boolean;

  goTo: (screen: Screen) => void;
  openOverlay: (overlay: Exclude<Overlay, null>, inspectId?: string) => void;
  closeOverlay: () => void;
  setFocus: (focus: FocusTarget | null) => void;
  setPointerLocked: (locked: boolean) => void;
  setQuality: (quality: Quality) => void;
  setPresentation: (on: boolean) => void;
  setNavMode: (mode: NavMode) => void;
  setA11y: (patch: Partial<A11ySettings>) => void;
  travelTo: (id: string | null) => void;
  setTourBeacon: (id: string | null) => void;
  respawn: (at?: SpawnPoint) => void;
  setVr: (on: boolean) => void;
  setXrAvailability: (a: XRAvailability) => void;
  setXrActive: (on: boolean) => void;
}

/** The part of the app state saved on the computer. */
type SavedSettings = Pick<AppState, 'quality' | 'presentation' | 'navMode' | 'a11y' | 'vr'>;

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      screen: 'landing',
      overlay: null,
      inspectId: null,
      focus: null,
      pointerLocked: false,
      quality: 'high',
      // New players start in Learn mode (guided) with click-to-move, the easiest options.
      presentation: true,
      navMode: 'click',
      a11y: DEFAULT_A11Y,
      travel: { token: 0, to: null },
      tourBeacon: null,
      spawn: { token: 0, at: 'start' },
      vr: false,
      xrAvailability: 'checking',
      xrActive: false,

      goTo: (screen) => set({ screen, overlay: null, inspectId: null, focus: null }),
      openOverlay: (overlay, inspectId) => set({ overlay, inspectId: inspectId ?? null }),
      closeOverlay: () => set({ overlay: null, inspectId: null }),
      setFocus: (focus) => set({ focus }),
      setPointerLocked: (pointerLocked) => set({ pointerLocked }),
      setQuality: (quality) => set({ quality }),
      setPresentation: (presentation) => set({ presentation }),
      setNavMode: (navMode) => set({ navMode }),
      setA11y: (patch) => set((s) => ({ a11y: { ...s.a11y, ...patch } })),
      travelTo: (to) => set((s) => ({ travel: { token: s.travel.token + 1, to } })),
      setTourBeacon: (tourBeacon) => set((s) => (s.tourBeacon === tourBeacon ? s : { tourBeacon })),
      respawn: (at = 'start') => set((s) => ({ spawn: { token: s.spawn.token + 1, at } })),
      setVr: (vr) => set({ vr }),
      setXrAvailability: (xrAvailability) => set({ xrAvailability }),
      setXrActive: (xrActive) => set({ xrActive }),
    }),
    {
      name: 'orbital.settings',
      // Version 1 made Learn mode and click-to-move the defaults; older saves switch to them once.
      version: 1,
      migrate: (saved, version) => {
        const s = (saved ?? {}) as SavedSettings;
        return version < 1 ? { ...s, presentation: true, navMode: 'click' as const } : s;
      },
      partialize: (s) => ({ quality: s.quality, presentation: s.presentation, navMode: s.navMode, a11y: s.a11y, vr: s.vr }),
      // Older saves have no accessibility block, or one missing newer keys.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<AppState>;
        return { ...current, ...s, a11y: { ...DEFAULT_A11Y, ...(s.a11y ?? {}) } };
      },
    },
  ),
);
