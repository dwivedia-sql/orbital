import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Screen = 'landing' | 'control' | 'station' | 'debrief';
export type Overlay = 'briefing' | 'panel' | 'inspect' | 'pause' | null;
export type Quality = 'high' | 'balanced' | 'performance';
export type SpawnPoint = 'start' | 'pdu';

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
  /** Changing the token moves the player to the named spawn point. */
  spawn: { token: number; at: SpawnPoint };

  goTo: (screen: Screen) => void;
  openOverlay: (overlay: Exclude<Overlay, null>, inspectId?: string) => void;
  closeOverlay: () => void;
  setFocus: (focus: FocusTarget | null) => void;
  setPointerLocked: (locked: boolean) => void;
  setQuality: (quality: Quality) => void;
  setPresentation: (on: boolean) => void;
  respawn: (at?: SpawnPoint) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      screen: 'landing',
      overlay: null,
      inspectId: null,
      focus: null,
      pointerLocked: false,
      quality: 'high',
      presentation: false,
      spawn: { token: 0, at: 'start' },

      goTo: (screen) => set({ screen, overlay: null, inspectId: null, focus: null }),
      openOverlay: (overlay, inspectId) => set({ overlay, inspectId: inspectId ?? null }),
      closeOverlay: () => set({ overlay: null, inspectId: null }),
      setFocus: (focus) => set({ focus }),
      setPointerLocked: (pointerLocked) => set({ pointerLocked }),
      setQuality: (quality) => set({ quality }),
      setPresentation: (presentation) => set({ presentation }),
      respawn: (at = 'start') => set((s) => ({ spawn: { token: s.spawn.token + 1, at } })),
    }),
    {
      name: 'orbital.settings',
      partialize: (s) => ({ quality: s.quality, presentation: s.presentation }),
    },
  ),
);
