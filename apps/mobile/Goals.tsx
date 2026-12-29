// Objetivos (changes band-goals, tabs-goals-today): the band's activity goals, as it last told this phone, and setting
// them; a summary with today's progress on top of Hoy. The band sends a goal when it is changed on it and cannot be
// asked for them; a goal never heard of is "sin dato", never 0. Only steps and calories have a progress the app knows:
// the band does not send its exercise and standing rings.

import { shortTime } from '@fit-tracker/contracts';
import { readableError } from '@fit-tracker/storage';
import type { GoalKind } from '@fit-tracker/protocols/huawei';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { GOAL_KINDS, setGoal, storedGoals, type BandGoals } from './band';
import { useLinkText, LINKED } from './BandCard';
import { log } from './log';
import { useTheme } from './theme';
import { Action, Card, InlineError, Label, Screen, SectionHeader, useNotice } from './ui';

/** Name, unit, the range a person could mean (to catch a typo before it reaches the band), the − / + step and where a new goal starts. */
const GOALS: Record<GoalKind, { name: string; unit: string; min: number; max: number; step: number; start: number; note?: string }> = {
  calories: { name: 'Calorías', unit: 'kcal', min: 10, max: 5_000, step: 10, start: 300, note: 'Anillo de movimiento' },
  exercise: { name: 'Ejercicio', unit: 'min', min: 1, max: 600, step: 5, start: 30, note: 'Anillo de ejercicio' },
  stand: { name: 'De pie', unit: 'h', min: 1, max: 24, step: 1, start: 12, note: 'Anillo de estar de pie' },
  // The band takes it but shows only its three rings (29/12).
  steps: { name: 'Pasos', unit: 'pasos', min: 100, max: 100_000, step: 500, start: 8_000, note: 'La pulsera lo guarda, pero no lo muestra' },
};
/** Rings first, as the band shows them. */
const ORDER: GoalKind[] = ['calories', 'exercise', 'stand', 'steps'];
const amount = (kind: GoalKind, value: number) => `${value.toLocaleString('es-AR')} ${GOALS[kind].unit}`;

export function GoalsScreen({ back, onBack }: { back: string; onBack: () => void }) {
  const [goals, setGoals] = useState<BandGoals>({});
  const link = useLinkText();
  const notify = useNotice();
  const reload = () => storedGoals().then(setGoals);
  useEffect(() => void reload(), []);
  const linked = link === LINKED;

  return (
    <Screen title="Objetivos" back={{ label: back, onPress: onBack }}>
      <Label size="note" muted>
        Los que usa la pulsera para sus anillos. Si los cambiás en la pulsera, se actualizan acá solos.
      </Label>
      {!linked && (
        <Label size="note" muted>
          Para guardar hace falta la pulsera conectada ({link.replace('○ ', '').toLowerCase()}).
        </Label>
      )}
      {ORDER.filter((k) => GOAL_KINDS.includes(k)).map((kind) => (
        <GoalRow key={kind} kind={kind} goals={goals} disabled={!linked} onSaved={() => (void reload(), notify('Objetivo guardado en la pulsera'))} />
      ))}
    </Screen>
  );
}

function GoalRow({ kind, goals, disabled, onSaved }: { kind: GoalKind; goals: BandGoals; disabled: boolean; onSaved: () => void }) {
  const { colors } = useTheme();
  const { name, unit, min, max, step, start, note } = GOALS[kind];
  const current = goals[kind];
  const [text, setText] = useState(String(current?.value ?? start));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => setText(String(current?.value ?? start)), [current?.value, start]);
  const value = Number(text.replace(/\./g, ''));
  const valid = text !== '' && Number.isInteger(value) && value >= min && value <= max;
  const changed = valid && value !== current?.value;
  // − / + land on the step's multiples, within the range.
  const nudge = (sign: 1 | -1) => {
    const base = valid ? value : (current?.value ?? start);
    setText(String(Math.min(max, Math.max(min, sign > 0 ? Math.floor(base / step) * step + step : Math.ceil(base / step) * step - step))));
  };

  const save = () => {
    setBusy(true);
    setError(undefined);
    setGoal(kind, value)
      .then(onSaved, (failure: unknown) => {
        log(`Objetivo ${kind}: ${readableError(failure)}`);
        setError(`No se guardó. ${readableError(failure)}`);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Card>
      <View style={styles.head}>
        <View style={styles.fill}>
          <Label>{name}</Label>
          {note && (
            <Label size="note" muted>
              {note}
            </Label>
          )}
        </View>
        <View style={styles.end}>
          <Label size="title">{current ? amount(kind, current.value) : 'Sin dato'}</Label>
          <Label size="note" muted>
            {current ? `desde ${shortTime(current.at)}` : 'nunca recibido'}
          </Label>
        </View>
      </View>
      <View style={styles.row}>
        <Step label="−" name={`Bajar ${name.toLowerCase()}`} onPress={() => nudge(-1)} />
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface2, color: colors.text }]}
          accessibilityLabel={`Nuevo objetivo de ${name.toLowerCase()}, en ${unit}`}
          keyboardType="number-pad"
          value={text}
          onChangeText={setText}
        />
        <Step label="+" name={`Subir ${name.toLowerCase()}`} onPress={() => nudge(1)} />
      </View>
      {!valid && (
        <Label size="note" color={colors.error}>
          Entre {min.toLocaleString('es-AR')} y {amount(kind, max)}
        </Label>
      )}
      {changed && <Action title={busy ? 'Guardando…' : `Guardar ${amount(kind, value)}`} onPress={save} disabled={busy || disabled} />}
      {error && <InlineError text={error} onRetry={save} />}
    </Card>
  );
}

function Step({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={[styles.step, { backgroundColor: colors.surface2 }]}>
      <Label size="title">{label}</Label>
    </Pressable>
  );
}

/**
 * Top of Hoy: today's steps and calories against their goals, and the two rings whose progress only the band knows.
 * `steps` and `kcal` are undefined without data, never 0. Tapping opens Objetivos.
 */
export function GoalsSummary({ steps, kcal, onPress }: { steps?: number; kcal?: number; onPress: () => void }) {
  const { colors } = useTheme();
  const [goals, setGoals] = useState<BandGoals>();
  useEffect(() => void storedGoals().then(setGoals), []);
  if (!goals) return null;
  const known = ORDER.filter((k) => goals[k]);
  const bar = (kind: 'calories' | 'steps', done: number | undefined) => {
    const goal = goals[kind]?.value;
    if (!goal) return null;
    const share = done === undefined ? 0 : Math.min(1, done / goal);
    return (
      <View key={kind} style={styles.progress}>
        <View style={styles.head}>
          <Label size="note">{GOALS[kind].name}</Label>
          <Label size="note" muted>
            {done === undefined ? `sin datos · objetivo ${amount(kind, goal)}` : `${done.toLocaleString('es-AR')} de ${amount(kind, goal)}`}
          </Label>
        </View>
        <View style={[styles.track, { backgroundColor: done === undefined ? colors.missing : colors.surface2 }]}>
          {share > 0 && <View style={{ flex: share, backgroundColor: colors.steps, borderRadius: 4 }} />}
          {share < 1 && <View style={{ flex: 1 - share }} />}
        </View>
      </View>
    );
  };
  const onBand = (['exercise', 'stand'] as const).filter((k) => goals[k]).map((k) => `${GOALS[k].name} ${amount(k, goals[k]!.value)}`);
  const spoken = [
    goals.calories && `Calorías: ${kcal === undefined ? 'sin datos' : kcal} de ${goals.calories.value}`,
    goals.steps && `Pasos: ${steps === undefined ? 'sin datos' : steps} de ${goals.steps.value}`,
    ...onBand,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <>
      <SectionHeader title="Objetivos de hoy" />
      <Pressable accessibilityRole="button" accessibilityLabel={known.length ? spoken : 'Sin objetivos cargados'} accessibilityHint="Abre Objetivos" onPress={onPress}>
        <Card>
          {known.length === 0 ? (
            <Label>Cargá tus objetivos ›</Label>
          ) : (
            <>
              {bar('calories', kcal)}
              {bar('steps', steps)}
              {onBand.length > 0 && (
                <Label size="note" muted>
                  {onBand.join(' · ')}: el avance se ve en la pulsera ›
                </Label>
              )}
            </>
          )}
        </Card>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  end: { alignItems: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  input: { flex: 1, minHeight: 48, borderRadius: 10, paddingHorizontal: 12, fontSize: 18, textAlign: 'center' },
  step: { width: 56, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  progress: { gap: 4 },
  track: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' },
});
