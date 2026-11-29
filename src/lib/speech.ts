/**
 * Read-aloud support using the browser's built-in speech synthesis.
 * Prefers voices installed on the computer (`localService`), which work
 * without an internet connection.
 */

/** Rewrites symbols and units so a speech engine says them naturally. */
export function speakable(text: string): string {
  return text
    .replace(/✓\s*/g, '')
    .replace(/CO₂/g, 'C O 2')
    .replace(/(\d)\s*mV\b/g, '$1 millivolts')
    .replace(/(\d)\s*mA\b/g, '$1 milliamps')
    .replace(/(\d)\s*mΩ/g, '$1 milliohms')
    .replace(/(\d)\s*kΩ/g, '$1 kilohms')
    .replace(/(\d)\s*V\b/g, '$1 volts')
    .replace(/(\d)\s*A\b/g, '$1 amps')
    .replace(/(\d)\s*W\b/g, '$1 watts')
    .replace(/(\d)\s*Ω/g, '$1 ohms')
    .replace(/÷/g, ' divided by ')
    .replace(/×/g, ' times ')
    .replace(/≈/g, ' about ')
    .replace(/→/g, ' to ')
    .replace(/=/g, ' equals ')
    .replace(/±/g, ' plus or minus ')
    .replace(/\s+/g, ' ')
    .trim();
}

let voice: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined) return voice;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null; // not loaded yet; try again next time
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  voice = english.find((v) => v.localService) ?? voices.find((v) => v.localService) ?? english[0] ?? null;
  return voice;
}

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Speaks text. `interrupt` stops anything already being read first, which
 * is right for a new walkthrough step; explanations queue behind it.
 */
export function speak(text: string, { interrupt = false } = {}): void {
  if (!speechAvailable() || !text) return;
  const synth = window.speechSynthesis;
  if (interrupt) synth.cancel();
  const utterance = new SpeechSynthesisUtterance(speakable(text));
  const v = pickVoice();
  if (v) utterance.voice = v;
  utterance.rate = 1;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (speechAvailable()) window.speechSynthesis.cancel();
}
