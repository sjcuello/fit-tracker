// Ajustes → Objetivos (change band-goals): the band's activity goals, as it last told this phone, and setting them. The
// band sends one when it is changed on it; a goal never heard of is "sin dato", never 0.

import { shortTime } from '@fit-tracker/contracts';
import { readableError } from '@fit-tracker/storage';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { GOAL_KINDS, setGoal, storedGoals, type BandGoals } from './band';
import { useLinkText, LINKED } from './BandCard';
import { log } from './log';
import { useTheme } from './theme';
import { Action, Card, InlineError, Label, Screen, useNotice } from './ui';
import type { GoalKind } from '@fit-tracker/protocols/huawei';

/** Name, unit and the range a person could mean, to catch a typo before it reaches the band. */
const GOALS: Record<GoalKind, { name: string; unit: string; min: number; max: number; note?: string }> = {
  // The band takes it but shows only its three rings: calories, exercise and standing (29/12).
  steps: { name: 'Pasos', unit: 'pasos', min: 100, max: 100_000, note: 'La pulsera lo guarda pero no lo muestra en pantalla.' },
  calories: { name: 'Calorías', unit: 'kcal', min: 10, max: 5_000 },
  exercise: { name: 'Ejercicio', unit: 'min', min: 1, max: 600 },
  stand: { name: 'De pie', unit: 'h', min: 1, max: 24 },
};

export function GoalsScreen({ onBack }: { onBack: () => void }) {
  const [goals, setGoals] = useState<BandGoals>({});
  const link = useLinkText();
  const notify = useNotice();
  const reload = () => storedGoals().then(setGoals);
  useEffect(() => void reload(), []);

  return (
    <Screen title="Objetivos" back={{ label: 'Ajustes', onPress: onBack }}>
      <Label size="note" muted>
        Los objetivos de actividad de la pulsera. Si los cambiás en la pulsera, se actualizan acá solos.
      </Label>
      {GOAL_KINDS.map((kind) => (
        <GoalRow key={kind} kind={kind} goals={goals} disabled={link !== LINKED} onSaved={() => (void reload(), notify('Objetivo guardado en la pulsera'))} />
      ))}
      {link !== LINKED && (
        <Label size="note" muted>
          Para guardar hace falta la pulsera conectada ({link.replace('○ ', '').toLowerCase()}).
        </Label>
      )}
    </Screen>
  );
}

function GoalRow({ kind, goals, disabled, onSaved }: { kind: GoalKind; goals: BandGoals; disabled: boolean; onSaved: () => void }) {
  const { colors } = useTheme();
  const { name, unit, min, max, note } = GOALS[kind];
  const current = goals[kind];
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const value = Number(text.replace(/\./g, ''));
  const valid = text !== '' && Number.isInteger(value) && value >= min && value <= max;

  const save = () => {
    setBusy(true);
    setError(undefined);
    setGoal(kind, value)
      .then(
        () => (setText(''), onSaved()),
        (failure: unknown) => {
          log(`Objetivo ${kind}: ${readableError(failure)}`);
          setError(`No se guardó. ${readableError(failure)}`);
        },
      )
      .finally(() => setBusy(false));
  };

  return (
    <Card>
      <Label>{name}</Label>
      <Label size="note" muted>
        {current ? `${current.value.toLocaleString('es-AR')} ${unit} · desde ${shortTime(current.at)}` : 'Sin dato: la pulsera no lo dice hasta que se cambia'}
      </Label>
      {note && (
        <Label size="note" muted>
          {note}
        </Label>
      )}
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface2, color: colors.text }]}
          accessibilityLabel={`Nuevo objetivo de ${name.toLowerCase()}, en ${unit}`}
          keyboardType="number-pad"
          placeholder={`${min} a ${max.toLocaleString('es-AR')} ${unit}`}
          placeholderTextColor={colors.text2}
          value={text}
          onChangeText={setText}
        />
        <Action title={busy ? 'Guardando…' : 'Guardar'} onPress={save} disabled={busy || disabled || !valid} />
      </View>
      {text !== '' && !valid && (
        <Label size="note" color={colors.error}>
          Entre {min} y {max.toLocaleString('es-AR')} {unit}
        </Label>
      )}
      {error && <InlineError text={error} onRetry={save} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minHeight: 48, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
});
