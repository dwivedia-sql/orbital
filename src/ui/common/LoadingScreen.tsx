import { OrbitalMark } from './Brand';

export function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="loading">
      <div className="loading-mark"><OrbitalMark size={44} /></div>
      <p className="overline">{label}</p>
      <div className="loading-bar"><span /></div>
    </div>
  );
}
