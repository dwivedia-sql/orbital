import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AttemptSummary {
  at: number;
  missionId: 'power-failure';
  mode: 'presentation' | 'training';
  scenarioId: string;
  score: number;
  rating: string;
  durationMs: number;
}

interface ProgressState {
  callsign: string;
  attempts: AttemptSummary[];
  setCallsign: (callsign: string) => void;
  recordAttempt: (attempt: AttemptSummary) => void;
  clearProgress: () => void;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      callsign: 'ENGINEER',
      attempts: [],
      setCallsign: (callsign) => set({ callsign: callsign.trim().slice(0, 18).toUpperCase() || 'ENGINEER' }),
      recordAttempt: (attempt) => set((s) => ({ attempts: [attempt, ...s.attempts].slice(0, 25) })),
      clearProgress: () => set({ attempts: [] }),
    }),
    { name: 'orbital.progress', version: 1 },
  ),
);

export interface Rank {
  title: string;
  grade: string;
  /** Requirement for the next rank, or null at the top. */
  next: string | null;
}

/** Ranks are earned from completed missions and best score; nothing else. */
export function rankFor(attempts: AttemptSummary[]): Rank {
  const best = attempts.reduce((m, a) => Math.max(m, a.score), 0);
  const completions = attempts.length;
  if (completions >= 3 && best >= 90) return { title: 'Lead Station Engineer', grade: 'E-4', next: null };
  if (best >= 75) return { title: 'Power Systems Engineer', grade: 'E-3', next: 'Score 90+ across 3 missions' };
  if (completions >= 1) return { title: 'Systems Technician', grade: 'E-2', next: 'Score 75+ on any mission' };
  return { title: 'Cadet Engineer', grade: 'E-1', next: 'Complete Mission 01' };
}

export function bestScore(attempts: AttemptSummary[]): number | null {
  return attempts.length === 0 ? null : Math.max(...attempts.map((a) => a.score));
}
