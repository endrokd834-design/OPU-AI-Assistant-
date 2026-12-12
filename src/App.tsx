import { useEffect, useState } from 'react';
import { HologramApp } from './app/HologramApp';
import { DevFacePage } from './dev/DevFacePage';
import { DevSpeakPage } from './dev/DevSpeakPage';
import { RigDebugPage, type AppRoute } from './dev/RigDebugPage';
import { initServiceWorkerRegistration } from './hologram/pwa';
import { CharacterSheetPage } from './pages/CharacterSheetPage';

function normalizeRoute(pathname: string, search: string, hash: string): AppRoute {
  if (
    pathname.startsWith('/dev/face') ||
    hash.includes('/dev/face') ||
    search.includes('view=face')
  ) {
    return '/dev/face';
  }
  if (
    pathname.startsWith('/dev/speak') ||
    hash.includes('/dev/speak') ||
    search.includes('view=speak')
  ) {
    return '/dev/speak';
  }
  if (
    pathname.startsWith('/dev/rig') ||
    hash.includes('/dev/rig') ||
    search.includes('view=rig')
  ) {
    return '/dev/rig';
  }
  if (
    pathname.startsWith('/dev/character') ||
    hash.includes('/dev/character') ||
    search.includes('view=character')
  ) {
    return '/dev/character';
  }
  return '/';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname, window.location.search, window.location.hash)
  );

  useEffect(() => {
    initServiceWorkerRegistration();
    const onRouteChange = () => {
      setRoute(
        normalizeRoute(window.location.pathname, window.location.search, window.location.hash)
      );
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  const navigate = (next: AppRoute) => {
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setRoute(next);
  };

  if (route === '/dev/face') {
    return <DevFacePage onNavigate={navigate} />;
  }

  if (route === '/dev/speak') {
    return <DevSpeakPage onNavigate={navigate} />;
  }

  if (route === '/dev/rig') {
    return <RigDebugPage onNavigate={navigate} />;
  }

  if (route === '/dev/character') {
    return <CharacterSheetPage onNavigate={navigate} />;
  }

  return <HologramApp onNavigate={navigate} />;
}
