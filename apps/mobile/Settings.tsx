// Ajustes: account, profile, theme, background task, the paired band, simulated data and the diagnostic screen with the live log.

import type { Theme } from '@fit-tracker/contracts';
import { errorText, exportLocal } from '@fit-tracker/storage';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { useState } from 'react';

import { logout, type Session } from './api';
import { BandCard } from './BandCard';
import { BackgroundControl } from './DayScreen';
import { openLocalDatabase } from './localDatabase';
import { log } from './log';
import { ProfileCard } from './Profile';
import { DAY_KINDS } from './syncDay';
import { useTheme } from './theme';
import { Action, Card, Label, Screen, Segmented } from './ui';
import { WeatherCard } from './WeatherCard';

const THEMES: readonly { value: Theme; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export function Settings({
  session,
  onSession,
  onLogin,
  onOpen,
}: {
  session?: Session;
  onSession: (session?: Session) => void;
  onLogin: () => void;
  onOpen: (screen: 'simulated' | 'diagnostic' | 'pair' | 'configure') => void;
}) {
  const { colors, theme, setTheme } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  /** What the band left on this phone, as a JSON file the person shares where they want; the simulated data stays out. */
  const exportPhone = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const data = await exportLocal(await openLocalDatabase(DAY_KINDS.band.database));
      const today = new Date();
      // The local date: in Cordoba after 21:00 the UTC one is already tomorrow.
      const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const file = new File(Paths.cache, `fit-tracker-telefono-${date}.json`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(data));
      log(`Exportación: ${data.minuteMetrics.length} minutos, ${data.sleepSessions.length} noches y ${data.workouts.length} entrenamientos`);
      await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Exportar mis datos' });
    } catch (failure) {
      setError(`No se pudo exportar: ${errorText(failure)}`);
    } finally {
      setBusy(false);
    }
  };

  const leave = (current: Session) => {
    setBusy(true);
    setError(undefined);
    logout(current).then(
      () => {
        log('Sesión cerrada');
        onSession(undefined);
      },
      (failure: unknown) => setError(errorText(failure)),
    ).finally(() => setBusy(false));
  };

  return (
    <Screen title="Ajustes">
      <Card>
        <Label size="note" muted>
          Cuenta
        </Label>
        <Label>{session ? session.name : 'Sin cuenta: lo leído queda en el teléfono'}</Label>
        {session ? (
          <Action kind="secondary" title="Cerrar sesión" onPress={() => leave(session)} disabled={busy} />
        ) : (
          <Action title="Entrar" onPress={onLogin} />
        )}
        {error && <Label color={colors.error}>{error}</Label>}
      </Card>
      {session && <ProfileCard session={session} />}
      <Card>
        <Label size="note" muted>
          Tema
        </Label>
        <Segmented label="Tema" options={THEMES} value={theme} onChange={setTheme} />
        <Label size="note" muted>
          Se recuerda en tu cuenta: la web usa el mismo.
        </Label>
      </Card>
      <Card>
        <Label size="note" muted>
          Segundo plano
        </Label>
        <BackgroundControl />
      </Card>
      <BandCard onPair={() => onOpen('pair')} onConfigure={() => onOpen('configure')} />
      <WeatherCard />
      <Card>
        <Label size="note" muted>
          Más
        </Label>
        <Action kind="secondary" title="Exportar datos del teléfono" onPress={() => void exportPhone()} disabled={busy} />
        <Action kind="secondary" title="Datos simulados" onPress={() => onOpen('simulated')} />
        <Action kind="secondary" title="Diagnóstico y registro en vivo" onPress={() => onOpen('diagnostic')} />
      </Card>
    </Screen>
  );
}
