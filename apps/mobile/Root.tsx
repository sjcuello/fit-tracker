// The app: Hoy, Historial, Ejercicio, Pulsera and Yo as tabs at the bottom (openspec/changes/app-design), the theme of the account,
// and the session shared by every screen. Tabs are plain state: no navigation library.

import type { Theme } from '@fit-tracker/contracts';
import { errorText } from '@fit-tracker/storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { writeSetting } from './localDatabase';
import { profile, storedSession, type Session } from './api';
import { Diagnostic } from './Diagnostic';
import { BandDetailsScreen } from './BandCard';
import { startPermanentLink } from './bandLink';
import { DayScreen } from './DayScreen';
import { ExportScreen } from './ExportScreen';
import { HealthConnectScreen } from './HealthConnectScreen';
import { HealthConnect } from './modules/health-connect';
import { History } from './History';
import { loadLog, log } from './log';
import { Login } from './Login';
import { PairScreen } from './PairScreen';
import { GoalsScreen } from './Goals';
import { DeviceTab, MeTab, SettingsPageScreen, type SettingsTarget } from './Settings';
import { Workouts } from './Workouts';
import { colorsFor, saveTheme, storedTheme, syncTheme, ThemeContext } from './theme';
import { NoticeHost } from './ui';
import { PROFILE_KEY, refreshLocation, weatherEnabled } from './weather';

type Tab = 'today' | 'history' | 'workouts' | 'device' | 'me';
type Screen = Tab | 'login' | SettingsTarget;
const TABS: readonly { value: Tab; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'history', label: 'Historial' },
  { value: 'workouts', label: 'Ejercicio' },
  { value: 'device', label: 'Pulsera' },
  { value: 'me', label: 'Yo' },
];
/** Where Android's back button goes from each screen; Hoy has none, so it leaves the app. */
const BACK: Partial<Record<Screen, Screen>> = {
  history: 'today',
  workouts: 'today',
  device: 'today',
  me: 'today',
  login: 'today',
  link: 'device',
  weather: 'device',
  band: 'device',
  diagnostic: 'device',
  pair: 'device',
  configure: 'device',
  goals: 'me',
  simulated: 'me',
  export: 'me',
  health: 'me',
};
/** Sub-screens that keep the tabs, with their tab marked. */
const UNDER: Partial<Record<Screen, Tab>> = { link: 'device', weather: 'device', band: 'device', goals: 'me', simulated: 'me', export: 'me', health: 'me' };

export default function Root() {
  const system = useColorScheme();
  const [theme, setThemeState] = useState<Theme>('system');
  const [session, setSession] = useState<Session>();
  const [screen, setScreen] = useState<Screen>();
  /** A day opened from Historial, counted back from today: Hoy shows it and back returns to Historial. */
  const [opened, setOpened] = useState<number>();
  /** Objetivos opens from Yo or from Hoy, and goes back where it came from. */
  const [goalsFrom, setGoalsFrom] = useState<'me' | 'today' | 'history'>('me');

  const pullTheme = (current?: Session) => {
    if (current) syncTheme(current).then(setThemeState, (failure: unknown) => log(`Tema: ${errorText(failure)}`));
  };

  /** The profile on the phone follows the account in session: a change made on the web arrives without opening Yo. */
  const pullProfile = (current: Session) =>
    profile(current)
      .then((p) => writeSetting(PROFILE_KEY, p))
      .catch((failure: unknown) => log(`Perfil: ${errorText(failure)}`));

  useEffect(() => {
    loadLog();
    storedTheme().then(setThemeState, () => undefined);
    storedSession().then(
      (stored) => {
        setSession(stored);
        // Health Connect opens the app to show what it copies and where it may go: the screen that says it.
        setScreen(HealthConnect.openedForPolicy() ? 'health' : stored ? 'today' : 'login');
        pullTheme(stored);
        if (stored) void pullProfile(stored);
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
      const to = screen === 'today' && opened !== undefined ? 'history' : screen === 'goals' ? goalsFrom : screen && BACK[screen];
      if (to) setScreen(to);
      setOpened(undefined);
      return !!to;
    });
    return () => back.remove();
  }, [screen, opened, goalsFrom]);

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
              if (!opened) return setScreen('today');
              setSession(opened);
              pullTheme(opened);
              // Never the previous account's profile; Hoy reads it when it opens, so it waits for this one's.
              void writeSetting(PROFILE_KEY, null)
                .then(() => pullProfile(opened))
                .finally(() => setScreen('today'));
            }}
          />
        );
      case 'link':
      case 'weather':
        return <SettingsPageScreen page={screen} onBack={() => setScreen('device')} />;
      case 'goals':
        return <GoalsScreen back={{ me: 'Yo', today: 'Hoy', history: 'Historial' }[goalsFrom]} onBack={() => setScreen(goalsFrom)} />;
      case 'health':
        return <HealthConnectScreen onBack={() => setScreen('me')} />;
      case 'export':
        return <ExportScreen onBack={() => setScreen('me')} />;
      case 'band':
        return <BandDetailsScreen onBack={() => setScreen('device')} />;
      case 'diagnostic':
        return <Diagnostic onClose={() => setScreen('device')} />;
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
            onBack={screen === 'simulated' ? () => setScreen('me') : undefined}
            onWorkouts={screen === 'today' ? () => setScreen('workouts') : undefined}
            onGoals={
              screen === 'today'
                ? () => {
                    setGoalsFrom('today');
                    setScreen('goals');
                  }
                : undefined
            }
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
            onGoals={() => {
              setGoalsFrom('history');
              setScreen('goals');
            }}
          />
        );
      case 'workouts':
        return <Workouts />;
      case 'device':
        return <DeviceTab onOpen={setScreen} />;
      case 'me':
        return (
          <MeTab
            session={session}
            onSession={setSession}
            onLogin={() => setScreen('login')}
            onOpen={(to) => {
              if (to === 'goals') setGoalsFrom('me');
              setScreen(to);
            }}
          />
        );
    }
  };
  const tab: Tab | undefined =
    screen === 'goals' ? goalsFrom : screen && UNDER[screen] ? UNDER[screen] : TABS.some((t) => t.value === screen) ? (screen as Tab) : undefined;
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
