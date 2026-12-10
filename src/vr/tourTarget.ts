import { createContext, useContext } from 'react';

/**
 * The walkthrough's current target (the same keys as the desktop's
 * `data-tour` outlines), so VR buttons and the diagram can pulse it.
 */
export const TourTargetContext = createContext<string | null>(null);

export const useTourTarget = () => useContext(TourTargetContext);
