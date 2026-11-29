import { lazy, Suspense, useEffect } from 'react';
import { useApp } from './state/appStore';
import { useMission } from './state/missionStore';
import { Landing } from './ui/screens/Landing';
import { MissionControl } from './ui/screens/MissionControl';
import { Debrief } from './ui/screens/Debrief';
import { LoadingScreen } from './ui/common/LoadingScreen';

// The 3D station is the heaviest part of the bundle; load it on demand.
const Station = lazy(() => import('./ui/screens/Station'));

export function App() {
  const screen = useApp((s) => s.screen);
  const a11y = useApp((s) => s.a11y);

  // Accessibility settings are applied as attributes on <html>; a11y.css does the rest.
  useEffect(() => {
    const root = document.documentElement.dataset;
    root.text = a11y.textSize;
    root.contrast = a11y.highContrast ? 'high' : 'normal';
    root.font = a11y.readableFont ? 'readable' : 'normal';
    root.colors = a11y.colorSafe ? 'safe' : 'normal';
    root.motion = a11y.reduceMotion ? 'reduced' : 'normal';
  }, [a11y]);

  // `#demo` jumps straight into Mission 01 in presentation mode.
  useEffect(() => {
    if (window.location.hash === '#demo') {
      useApp.getState().setPresentation(true);
      useMission.getState().start('presentation');
      useApp.getState().goTo('station');
    }
  }, []);

  switch (screen) {
    case 'landing':
      return <Landing />;
    case 'control':
      return <MissionControl />;
    case 'station':
      return (
        <Suspense fallback={<LoadingScreen label="Loading lunar station" />}>
          <Station />
        </Suspense>
      );
    case 'debrief':
      return <Debrief />;
  }
}
