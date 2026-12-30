import { errorText } from '@fit-tracker/storage';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { login, loginAsAlice, type Session } from './api';
import { clearLog, log } from './log';
import { useTheme } from './theme';
import { Action, Card, Label, Screen } from './ui';

export function Login({ onDone }: { onDone: (session?: Session) => void }) {
  const { colors } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const enter = async (open: () => Promise<Session>) => {
    setBusy(true);
    setError(undefined);
    try {
      const session = await open();
      // A session that expired never went through "Cerrar sesión": the log of whoever was here goes now.
      clearLog();
      log(`Sesión abierta: ${session.name}`);
      onDone(session);
    } catch (failure) {
      setError(errorText(failure));
      setBusy(false);
    }
  };
  const submit = () => {
    if (username && password && !busy) void enter(() => login(username, password));
  };
  const input = [styles.input, { backgroundColor: colors.surface2, color: colors.text }];

  return (
    <Screen title="Entrar">
      <Label muted>Con tu cuenta, lo que lee la pulsera se envía a la API de tu Mac.</Label>
      <Card>
        <Label size="note" muted>
          Usuario
        </Label>
        <TextInput
          style={input}
          accessibilityLabel="Usuario"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
        />
        <Label size="note" muted style={styles.gap}>
          Contraseña
        </Label>
        <View style={styles.row}>
          <TextInput
            style={[input, styles.grow]}
            accessibilityLabel="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            maxLength={128}
            onSubmitEditing={submit}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: shown }}
            onPress={() => setShown(!shown)}
            style={styles.toggle}
          >
            <Label>{shown ? 'Ocultar' : 'Mostrar'}</Label>
          </Pressable>
        </View>
      </Card>
      <Action title={busy ? 'Entrando…' : 'Entrar'} onPress={submit} disabled={busy || !username || !password} />
      {error && (
        <Label color={colors.error} style={styles.gap}>
          {error}
        </Label>
      )}
      <Action kind="secondary" title="Seguir sin cuenta" onPress={() => onDone()} disabled={busy} />
      <Label size="note" muted style={styles.gap}>
        Alice es un usuario inventado de desarrollo, sin contraseña: solo acepta datos simulados.
      </Label>
      <Action kind="secondary" title="Usar Alice" onPress={() => void enter(loginAsAlice)} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16 },
  gap: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
  toggle: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' },
});
