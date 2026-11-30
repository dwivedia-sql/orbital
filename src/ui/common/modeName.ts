import type { MissionMode } from '../../state/missionStore';

/**
 * What players see for each mode. The code keeps its original names:
 * 'presentation' is Learn (the same fault every time, with the guided
 * walkthrough on by default) and 'training' is Practice (a random fault).
 */
export function modeName(mode: MissionMode): 'Learn' | 'Practice' {
  return mode === 'presentation' ? 'Learn' : 'Practice';
}
