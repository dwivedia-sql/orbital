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
