import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';

import { login, loginAsAlice, type Session } from './api';

export function Login({ onDone }: { onDone: (session?: Session) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const enter = async (open: () => Promise<Session>) => {
    setBusy(true);
    setError(undefined);
    try {
      onDone(await open());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
      setBusy(false);
    }
  };
  const submit = () => {
    if (username && password && !busy) void enter(() => login(username, password));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Entrar</Text>
      <Text>Usuario</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Usuario"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
      />
      <Text>Contraseña</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel="Contraseña"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        maxLength={128}
        onSubmitEditing={submit}
      />
      <Button title={busy ? 'Entrando…' : 'Entrar'} onPress={submit} disabled={busy || !username || !password} />
      {error && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Text style={styles.note}>Alice es un usuario inventado de desarrollo, sin contraseña.</Text>
      <Button title="Usar Alice" onPress={() => void enter(loginAsAlice)} disabled={busy} />
      <Button title="Volver" onPress={() => onDone()} disabled={busy} />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 56, gap: 8, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#767676', borderRadius: 6, paddingHorizontal: 12, minHeight: 48, color: '#000' },
  error: { color: '#b42324' },
  note: { marginTop: 24, color: '#666', fontSize: 13 },
});
