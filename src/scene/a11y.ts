import { useApp } from '../state/appStore';

/** Read inside render loops: true when the player asked for no flicker, blinking or bobbing. */
export const motionReduced = () => useApp.getState().a11y.reduceMotion;

/** "Working" indicator color: green normally, sky blue in color-blind friendly mode. */
export const okColor = () => (useApp.getState().a11y.colorSafe ? '#56b4e9' : '#8fe3a8');
/** "Alarm" indicator color: red normally, reddish purple in color-blind friendly mode. */
export const alarmColor = () => (useApp.getState().a11y.colorSafe ? '#cc79a7' : '#e2563f');
/** "Caution" indicator color: amber normally, orange in color-blind friendly mode. */
export const cautionColor = () => (useApp.getState().a11y.colorSafe ? '#e69f00' : '#e3a54a');
