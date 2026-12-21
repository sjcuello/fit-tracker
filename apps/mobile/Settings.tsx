// Ajustes: account, profile, theme, background task, simulated data and the diagnostic screen with the live log.

import type { Theme } from '@fit-tracker/contracts';
import { errorText } from '@fit-tracker/storage';
import { useState } from 'react';

import { logout, type Session } from './api';
import { BackgroundControl } from './DayScreen';
import { log } from './log';
import { ProfileCard } from './Profile';
import { useTheme } from './theme';
import { Action, Card, Label, Screen, Segmented } from './ui';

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
  onOpen: (screen: 'simulated' | 'diagnostic') => void;
}) {
  const { colors, theme, setTheme } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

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
      <Card>
        <Label size="note" muted>
          Más
        </Label>
        <Action kind="secondary" title="Datos simulados" onPress={() => onOpen('simulated')} />
        <Action kind="secondary" title="Diagnóstico y registro en vivo" onPress={() => onOpen('diagnostic')} />
      </Card>
    </Screen>
  );
}
