/** Engineering-unit formatting for meter displays and explanations. */

function scaled(value: number, unit: string, digits = 3): string {
  const abs = Math.abs(value);
  if (abs !== 0 && abs < 1) {
    if (abs >= 1e-3) return `${trim(value * 1e3, digits)} m${unit}`;
    if (abs >= 1e-6) return `${trim(value * 1e6, digits)} µ${unit}`;
    return `0 ${unit}`;
  }
  if (abs >= 1e6) return `${trim(value / 1e6, digits)} M${unit}`;
  if (abs >= 1e3) return `${trim(value / 1e3, digits)} k${unit}`;
  return `${trim(value, digits)} ${unit}`;
}

/** Significant-figure rounding without trailing exponent notation. */
function trim(value: number, sig: number): string {
  if (value === 0) return '0';
  const magnitude = Math.floor(Math.log10(Math.abs(value)));
  const decimals = Math.max(0, sig - 1 - magnitude);
  return value.toFixed(Math.min(decimals, 4));
}

export const formatVolts = (v: number) => scaled(v, 'V');
export const formatAmps = (a: number) => scaled(a, 'A');
export const formatOhms = (r: number) => scaled(r, 'Ω');
export const formatWatts = (w: number) => scaled(w, 'W');

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Splits a value into the digits and unit a 4-digit DMM display would show,
 * e.g. 24.168 V → { digits: "24.17", unit: "V" }.
 */
export function meterDigits(value: number, unit: string): { digits: string; unit: string } {
  const abs = Math.abs(value);
  let scaledValue = value;
  let prefix = '';
  if (abs >= 1e6) { scaledValue = value / 1e6; prefix = 'M'; }
  else if (abs >= 1e3) { scaledValue = value / 1e3; prefix = 'k'; }
  else if (abs < 1 && abs >= 1e-3) { scaledValue = value * 1e3; prefix = 'm'; }
  else if (abs < 1e-3) { scaledValue = 0; }

  const a = Math.abs(scaledValue);
  const decimals = a >= 100 ? 1 : a >= 10 ? 2 : 3;
  return { digits: scaledValue.toFixed(decimals), unit: prefix + unit };
}
