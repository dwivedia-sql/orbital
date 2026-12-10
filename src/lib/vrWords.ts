/** In VR the player points a controller and pulls the trigger, so "click" becomes "select". */
export function vrWords(s: string): string {
  return s.replace(/\bClick\b/g, 'Select').replace(/\bclick\b/g, 'select');
}
