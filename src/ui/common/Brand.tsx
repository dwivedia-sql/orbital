import type { SVGProps } from 'react';

export function OrbitalMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="12.5" fill="none" stroke="var(--text-0)" strokeWidth="3.5" />
      <ellipse
        cx="32" cy="32" rx="26" ry="9.5" fill="none" stroke="var(--amber)" strokeWidth="2.2"
        transform="rotate(-24 32 32)"
      />
      <circle cx="54.2" cy="21.6" r="3.4" fill="var(--amber)" />
    </svg>
  );
}

export function Wordmark({ size = 18 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size }}>
      <OrbitalMark size={size * 1.55} />
      <span>ORBITAL</span>
    </span>
  );
}

type IconProps = SVGProps<SVGSVGElement>;
const base = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };

export const Icon = {
  Chevron: (p: IconProps) => (
    <svg {...base} {...p} className={`chev ${p.className ?? ''}`}><path d="M6 3l5 5-5 5" /></svg>
  ),
  Lock: (p: IconProps) => (
    <svg {...base} {...p}><rect x="3" y="7" width="10" height="7" /><path d="M5 7V5a3 3 0 016 0v2" /></svg>
  ),
  Close: (p: IconProps) => (
    <svg {...base} {...p}><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /></svg>
  ),
  Reset: (p: IconProps) => (
    <svg {...base} {...p}><path d="M3 8a5 5 0 109-3" /><path d="M12 2v3H9" /></svg>
  ),
  Check: (p: IconProps) => (
    <svg {...base} {...p}><path d="M3 8.5l3 3 7-7" /></svg>
  ),
  Warn: (p: IconProps) => (
    <svg {...base} {...p}><path d="M8 2l6.5 12h-13z" /><path d="M8 6.5v3.5M8 11.6v.9" /></svg>
  ),
  Access: (p: IconProps) => (
    <svg {...base} {...p}>
      <circle cx="8" cy="8" r="6.8" />
      <circle cx="8" cy="4.6" r="1" fill="currentColor" stroke="none" />
      <path d="M4.6 6.6L8 7.4l3.4-.8M8 7.4v2.4m0 0l-1.8 2.8M8 9.8l1.8 2.8" />
    </svg>
  ),
  Bolt: (p: IconProps) => (
    <svg {...base} {...p}><path d="M9 1.5L3.5 9H8l-1 5.5L12.5 7H8z" /></svg>
  ),
};
