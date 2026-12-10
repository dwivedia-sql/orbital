import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MissionId } from '../missions/types';

export interface AttemptSummary {
  at: number;
  /** Older saves predate Mission 02 and may lack it; they were Mission 01 runs. */
  missionId?: MissionId;
  mode: 'presentation' | 'training';
  scenarioId: string;
  score: number;
  rating: string;
  durationMs: number;
  /** True if the guided walkthrough was used. Older saves have no value and count as unguided. */
  guided?: boolean;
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

/** Runs that count toward rank and best score: the walkthrough shows every click, so guided runs don't. */
const ranked = (attempts: AttemptSummary[]) => attempts.filter((a) => !a.guided);

/** Ranks are earned from completed missions and best score, without the walkthrough; nothing else. */
export function rankFor(attempts: AttemptSummary[]): Rank {
  const counted = ranked(attempts);
  const best = counted.reduce((m, a) => Math.max(m, a.score), 0);
  const completions = counted.length;
  if (completions >= 3 && best >= 90) return { title: 'Lead Station Engineer', grade: 'E-4', next: null };
  if (best >= 75) return { title: 'Power Systems Engineer', grade: 'E-3', next: 'Score 90+ and finish 3 missions without the walkthrough' };
  if (completions >= 1) return { title: 'Systems Technician', grade: 'E-2', next: 'Score 75+ without the walkthrough' };
  return { title: 'Cadet Engineer', grade: 'E-1', next: 'Finish a mission without the walkthrough' };
}

export function bestScore(attempts: AttemptSummary[]): number | null {
  const counted = ranked(attempts);
  return counted.length === 0 ? null : Math.max(...counted.map((a) => a.score));
}
