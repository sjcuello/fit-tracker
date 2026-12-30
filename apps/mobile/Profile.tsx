// Perfil: each person's own data, kept in the account only (nothing goes to the band). Needs the API. In Yo it is a
// folded row with a summary (settings-redesign): each field says its range under it, "Guardar" only with a change.

import { parseProfileForm, profileForm, profileFormErrors, type Profile, type ProfileForm } from '@fit-tracker/contracts';
import { errorText } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { writeSetting } from './localDatabase';
import { profile, type Session } from './api';
import { log } from './log';
import { useTheme } from './theme';
import { Action, Disclosure, InlineError, Label, Segmented, useNotice } from './ui';
import { PROFILE_KEY } from './weather';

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

/** "178 cm · 74,5 kg · 1990 · Hombre", or "Sin cargar". */
function summary(p: ProfileForm): string {
  const parts = [p.heightCm && `${p.heightCm} cm`, p.weightKg && `${p.weightKg} kg`, p.birthYear, SEXES.find((s) => s.value === p.sex && p.sex)?.label];
  return parts.filter(Boolean).join(' · ') || 'Sin cargar';
}

export function ProfileRow({ session }: { session: Session }) {
  const { colors } = useTheme();
  const notify = useNotice();
  const [saved, setSaved] = useState<ProfileForm>();
  const [form, setForm] = useState<ProfileForm>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; retry: () => void }>();

  /** Shows the saved profile and keeps it on the phone, for the heart rate zones and the basal metabolism. */
  const show = (p: Profile) => {
    setSaved(profileForm(p));
    setForm(profileForm(p));
    void writeSetting(PROFILE_KEY, p);
  };

  const read = () => {
    setError(undefined);
    profile(session).then(show, (failure: unknown) => {
      log(`Perfil: ${errorText(failure)}`);
      setError({ text: `No se pudo leer el perfil. ${errorText(failure)}`, retry: read });
    });
  };
  useEffect(read, [session]);

  if (!form || !saved)
    return error ? <InlineError text={error.text} onRetry={error.retry} /> : <Label muted>Perfil: leyendo…</Label>;

  const fieldErrors = profileFormErrors(form);
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const save = () => {
    const change = parseProfileForm(form);
    if (!change) return;
    setBusy(true);
    setError(undefined);
    profile(session, change)
      .then(
        (p) => {
          show(p);
          notify('Perfil guardado');
        },
        (failure: unknown) => {
          log(`Perfil: ${errorText(failure)}`);
          setError({ text: `No se guardó el perfil. ${errorText(failure)}`, retry: save });
        },
      )
      .finally(() => setBusy(false));
  };

  const input = [styles.input, { backgroundColor: colors.surface2, color: colors.text }];
  return (
    <Disclosure title="Perfil" summary={summary(saved)}>
      {FIELDS.map(({ key, label, keyboard }) => (
        <View key={key}>
          <Label size="note" muted>
            {label}
          </Label>
          <TextInput
            style={input}
            accessibilityLabel={label}
            accessibilityHint={fieldErrors[key]}
            keyboardType={keyboard}
            value={form[key]}
            onChangeText={(text) => setForm({ ...form, [key]: text })}
          />
          {fieldErrors[key] && (
            <Label size="note" color={colors.error}>
              {fieldErrors[key]}
            </Label>
          )}
        </View>
      ))}
      <Label size="note" muted>
        Sexo
      </Label>
      <Segmented label="Sexo" options={SEXES} value={form.sex} onChange={(sex) => setForm({ ...form, sex })} />
      <Action
        title={busy ? 'Guardando…' : 'Guardar'}
        onPress={save}
        disabled={busy || !changed || Object.keys(fieldErrors).length > 0}
      />
      {error && <InlineError text={error.text} onRetry={error.retry} />}
      <Label size="note" muted>
        Solo en tu cuenta: no se manda a la pulsera. Lo vacío queda sin dato.
      </Label>
    </Disclosure>
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16 },
});
