// The app: Hoy, Historial, Ejercicio and Ajustes as tabs at the bottom (openspec/changes/app-design), the theme of the account,
// and the session shared by every screen. Tabs are plain state: no navigation library.

import type { Theme } from '@fit-tracker/contracts';
import { errorText } from '@fit-tracker/storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { storedSession, type Session } from './api';
import { Diagnostic } from './App';
import { BandDetailsScreen } from './BandCard';
import { startPermanentLink } from './band';
import { DayScreen } from './DayScreen';
import { History } from './History';
import { log } from './log';
import { Login } from './Login';
import { PairScreen } from './PairScreen';
import { GoalsScreen } from './Goals';
import { Settings, SettingsPageScreen, type SettingsTarget } from './Settings';
import { Workouts } from './Workouts';
import { colorsFor, saveTheme, storedTheme, syncTheme, ThemeContext } from './theme';
import { NoticeHost } from './ui';
import { refreshLocation, weatherEnabled } from './weather';

type Tab = 'today' | 'history' | 'workouts' | 'settings';
type Screen = Tab | 'login' | SettingsTarget;
const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'history', label: 'Historial' },
  { value: 'workouts', label: 'Ejercicio' },
  { value: 'settings', label: 'Ajustes' },
];
/** Where Android's back button goes from each screen; Hoy has none, so it leaves the app. */
const BACK: Partial<Record<Screen, Screen>> = {
  history: 'today',
  workouts: 'today',
  settings: 'today',
  login: 'today',
  link: 'settings',
  weather: 'settings',
  goals: 'settings',
  band: 'settings',
  simulated: 'settings',
  diagnostic: 'settings',
  pair: 'settings',
  configure: 'settings',
};
/** Sub-screens of Ajustes that keep the tabs, with Ajustes marked. */
const UNDER_SETTINGS: readonly Screen[] = ['link', 'weather', 'goals', 'band', 'simulated'];

export default function Root() {
  const system = useColorScheme();
  const [theme, setThemeState] = useState<Theme>('system');
  const [session, setSession] = useState<Session>();
  const [screen, setScreen] = useState<Screen>();
  /** A day opened from Historial, counted back from today: Hoy shows it and back returns to Historial. */
  const [opened, setOpened] = useState<number>();

  const pullTheme = (current?: Session) => {
    if (current) syncTheme(current).then(setThemeState, (failure: unknown) => log(`Tema: ${errorText(failure)}`));
  };

  useEffect(() => {
    storedTheme().then(setThemeState, () => undefined);
    storedSession().then(
      (stored) => {
        setSession(stored);
        setScreen(stored ? 'today' : 'login');
        pullTheme(stored);
      },
      () => setScreen('login'),
    );
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && pullTheme(session));
    return () => sub.remove();
  }, [session]);
  useEffect(() => {
    // The weather location follows the phone each time the app opens; never prompts from here.
    const locate = () =>
      void weatherEnabled()
        .then((on) => (on ? refreshLocation(false) : undefined))
        .catch((failure: unknown) => log(`Ubicación sin actualizar: ${errorText(failure)}`));
    locate();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && locate());
    return () => sub.remove();
  }, []);
  useEffect(() => {
    // The permanent link (ADR 0014) starts with the app on screen: Android does not let it start from the background.
    const link = () => void startPermanentLink().catch((failure: unknown) => log(`Conexión permanente: ${errorText(failure)}`, { error: true }));
    link();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && link());
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      const to = screen === 'today' && opened !== undefined ? 'history' : screen && BACK[screen];
      if (to) setScreen(to);
      setOpened(undefined);
      return !!to;
    });
    return () => back.remove();
  }, [screen, opened]);

  const setTheme = (chosen: Theme) => {
    setThemeState(chosen);
    saveTheme(chosen, session).catch((failure: unknown) => log(`Tema: se envía después (${errorText(failure)})`));
  };
  const colors = colorsFor(theme, system);

  const body = () => {
    switch (screen) {
      case undefined:
        return <View style={{ flex: 1, backgroundColor: colors.page }} />;
      case 'login':
        return (
          <Login
            onDone={(opened) => {
              if (opened) {
                setSession(opened);
                pullTheme(opened);
              }
              setScreen('today');
            }}
          />
        );
      case 'link':
      case 'weather':
        return <SettingsPageScreen page={screen} onBack={() => setScreen('settings')} />;
      case 'goals':
        return <GoalsScreen onBack={() => setScreen('settings')} />;
      case 'band':
        return <BandDetailsScreen onBack={() => setScreen('settings')} />;
      case 'diagnostic':
        return <Diagnostic onClose={() => setScreen('settings')} />;
      case 'pair':
      case 'configure':
        return <PairScreen start={screen === 'pair' ? 'prepare' : 'configure'} onDone={setScreen} />;
      case 'today':
      case 'simulated':
        return (
          <DayScreen
            key={`${screen}-${opened ?? 0}`}
            kind={screen === 'today' ? 'band' : 'simulated'}
            daysAgo={screen === 'today' ? opened : undefined}
            session={session}
            onSession={setSession}
            onLogin={() => setScreen('login')}
            onBack={screen === 'simulated' ? () => setScreen('settings') : undefined}
            onWorkouts={screen === 'today' ? () => setScreen('workouts') : undefined}
          />
        );
      case 'history':
        return (
          <History
            onOpen={(daysAgo) => {
              setOpened(daysAgo);
              setScreen('today');
            }}
            onWorkouts={() => setScreen('workouts')}
          />
        );
      case 'workouts':
        return <Workouts />;
      case 'settings':
        return <Settings session={session} onSession={setSession} onLogin={() => setScreen('login')} onOpen={setScreen} />;
    }
  };
  const tab: Tab | undefined = screen && UNDER_SETTINGS.includes(screen) ? 'settings' : TABS.some((t) => t.value === screen) ? (screen as Tab) : undefined;
  return (
    <ThemeContext.Provider value={{ colors, theme, setTheme }}>
      <View style={[styles.fill, { backgroundColor: colors.page }]}>
        <StatusBar style={colors === colorsFor('dark', null) ? 'light' : 'dark'} />
        <NoticeHost>{body()}</NoticeHost>
        {tab && (
          <View style={[styles.tabs, { backgroundColor: colors.surface }]} accessibilityRole="tablist">
            {TABS.map((t) => {
              const on = t.value === tab;
              return (
                <Pressable
                  key={t.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    setOpened(undefined);
                    setScreen(t.value);
                  }}
                  style={styles.tab}
                >
                  <View style={[styles.indicator, on && { backgroundColor: colors.action }]} />
                  <Text style={{ color: on ? colors.text : colors.text2, fontWeight: on ? '700' : '500', fontSize: 14 }}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', paddingBottom: 24, paddingTop: 4 },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 6 },
  indicator: { width: 32, height: 4, borderRadius: 999 },
});
