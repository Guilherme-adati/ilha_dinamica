import React, { useEffect, useState } from 'react';
import { IslandOverlay } from './island/IslandOverlay';
import { SettingsStudio } from './settings/SettingsStudio';

export const App: React.FC = () => {
  const [route, setRoute] = useState<string>(() => window.location.hash || '#island');

  useEffect(() => {
    const onHashChange = () => {
      setRoute(window.location.hash || '#island');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (route.startsWith('#settings')) {
    return <SettingsStudio />;
  }

  return <IslandOverlay />;
};
