import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Fonts are bundled so the app runs with no network connection.
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/a11y.css';
import './styles/arcade.css';

import { App } from './App';
import { ErrorBoundary } from './ui/common/ErrorBoundary';
import { useApp } from './state/appStore';
import { useMission } from './state/missionStore';
import { playerPose } from './controls/playerPose';

// Dev builds expose the stores so end-to-end tests can drive and inspect state.
if (import.meta.env.DEV) Object.assign(window, { __orbital: { useApp, useMission, playerPose } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
