// The dashboard's route and theme, out of App.tsx (change code-health).
import { useEffect, useState } from 'react';
import type { Theme } from '@fit-tracker/contracts';

import { ApiFailure, preferences } from './api.ts';
import { readRoute, routeHash, type Route } from './route.ts';
import { applyTheme, localTheme } from './theme.ts';

/** The route in location.hash, following back and forward; `go` changes it. */
export function useRoute() {
  const [route, setRoute] = useState(() => readRoute(location.hash));
  useEffect(() => {
    const follow = () => setRoute(readRoute(location.hash));
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);
  const go = (next: Route) => {
    location.hash = routeHash(next);
  };
  return { route, go };
}

/** This browser's theme, replaced by the account's; a choice is applied at once and sent. */
export function useTheme(token: string | undefined, onExpired: () => void) {
  const [theme, setTheme] = useState(localTheme);
  const [themeError, setThemeError] = useState<unknown>();

  // The choice saved in the account wins over the copy of this browser.
  useEffect(() => {
    preferences(token).then(
      saved => {
        if (!saved) return;
        applyTheme(saved.theme);
        setTheme(saved.theme);
      },
      // The local copy is good enough; the data below reports a broken session or API.
      () => undefined,
    );
  }, [token]);

  const chooseTheme = (next: Theme) => {
    applyTheme(next);
    setTheme(next);
    setThemeError(undefined);
    preferences(token, { theme: next }).catch((failure: unknown) => {
      if (failure instanceof ApiFailure && failure.kind === 'unauthenticated')
        return onExpired();
      setThemeError(failure);
    });
  };
  return { theme, themeError, chooseTheme };
}
