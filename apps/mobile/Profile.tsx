// Perfil: each person's own data, kept in the account only (nothing goes to the band). Needs the API.

import { parseProfileForm, profileForm, type Profile, type ProfileForm } from '@fit-tracker/contracts';
import { errorText } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { profile, type Session } from './api';
import { useTheme } from './theme';
import { BIRTH_YEAR_KEY, writeSetting } from './weather';
import { Action, Card, Label, Segmented } from './ui';

const SEXES: readonly { value: ProfileForm['sex']; label: string }[] = [
  { value: '', label: 'Sin dato' },
  { value: 'female', label: 'Mujer' },
  { value: 'male', label: 'Hombre' },
];

const FIELDS = [
  { key: 'heightCm', label: 'Altura (cm)', keyboard: 'number-pad' },
  { key: 'weightKg', label: 'Peso (kg)', keyboard: 'decimal-pad' },
  { key: 'birthYear', label: 'Año de nacimiento', keyboard: 'number-pad' },
] as const;

export function ProfileCard({ session }: { session: Session }) {
  const { colors } = useTheme();
  const [form, setForm] = useState<ProfileForm>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  /** Shows the saved profile and keeps the birth year on the phone, for the heart rate zones without a network. */
  const show = (saved: Profile) => {
    setForm(profileForm(saved));
    void writeSetting(BIRTH_YEAR_KEY, saved.birthYear);
  };

  useEffect(() => {
    profile(session).then(
      show,
      (failure: unknown) => setMessage({ text: `No se pudo leer: ${errorText(failure)}`, error: true }),
    );
  }, [session]);

  const save = (current: ProfileForm) => {
    const change = parseProfileForm(current);
    if (!change)
      return setMessage({ text: 'Revisá: altura de 100 a 250 cm, peso de 20 a 300 kg, año desde 1900', error: true });
    setBusy(true);
    setMessage(undefined);
    profile(session, change).then(
      saved => {
        show(saved);
        setMessage({ text: 'Guardado' });
      },
      (failure: unknown) => setMessage({ text: `No se guardó: ${errorText(failure)}`, error: true }),
    ).finally(() => setBusy(false));
  };

  const input = [styles.input, { backgroundColor: colors.surface2, color: colors.text }];
  return (
    <Card>
      <Label size="note" muted>
        Perfil
      </Label>
      {form && (
        <>
          {FIELDS.map(({ key, label, keyboard }) => (
            <View key={key}>
              <Label size="note" muted>
                {label}
              </Label>
              <TextInput
                style={input}
                accessibilityLabel={label}
                keyboardType={keyboard}
                value={form[key]}
                onChangeText={text => setForm({ ...form, [key]: text })}
              />
            </View>
          ))}
          <Label size="note" muted>
            Sexo
          </Label>
          <Segmented label="Sexo" options={SEXES} value={form.sex} onChange={sex => setForm({ ...form, sex })} />
          <Action title="Guardar" onPress={() => save(form)} disabled={busy} />
        </>
      )}
      {message && <Label color={message.error ? colors.error : colors.text2}>{message.text}</Label>}
      <Label size="note" muted>
        Solo en tu cuenta: no se manda a la pulsera. Lo vacío queda sin dato.
      </Label>
    </Card>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16 },
});
