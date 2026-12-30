// Objetivos (changes band-goals, tabs-goals-today): the band's activity goals, as it last told this phone, and setting
// them; a summary with today's progress on top of Hoy. The band sends a goal when it is changed on it and cannot be
// asked for them; a goal never heard of is "sin dato", never 0. Only steps and calories have a progress the app knows:
// the band does not send its exercise and standing rings.

import { shortTime } from '@fit-tracker/contracts';
import { readableError } from '@fit-tracker/storage';
import type { GoalKind } from '@fit-tracker/protocols/huawei';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { GOAL_KINDS, storedGoals, type BandGoals } from './band';
import { setGoal } from './bandLink';
import { useLinkText, LINKED } from './BandCard';
import { log } from './log';
import { useTheme } from './theme';
import { Action, Card, InlineError, Label, Screen, useNotice } from './ui';

/** Name, unit (and how a screen reader says it), the range a person could mean (to catch a typo before it reaches the band), the − / + step and where a new goal starts. */
export const GOALS: Record<GoalKind, { name: string; unit: string; spoken: string; min: number; max: number; step: number; start: number; note?: string }> = {
  calories: { name: 'Calorías', unit: 'kcal', spoken: 'kilocalorías', min: 10, max: 5_000, step: 10, start: 300, note: 'Anillo de movimiento' },
  exercise: { name: 'Ejercicio', unit: 'min', spoken: 'minutos', min: 1, max: 600, step: 5, start: 30, note: 'Anillo de ejercicio' },
  stand: { name: 'De pie', unit: 'h', spoken: 'horas', min: 1, max: 24, step: 1, start: 12, note: 'Anillo de estar de pie' },
  // The band takes it but shows only its three rings (29/12).
  steps: { name: 'Pasos', unit: 'pasos', spoken: 'pasos', min: 100, max: 100_000, step: 500, start: 8_000, note: 'La pulsera lo guarda, pero no lo muestra' },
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
  const { name, spoken, min, max, step, start, note } = GOALS[kind];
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
    const next = Math.min(max, Math.max(min, sign > 0 ? Math.floor(base / step) * step + step : Math.ceil(base / step) * step - step));
    setText(String(next));
    AccessibilityInfo.announceForAccessibility(`${next.toLocaleString('es-AR')} ${spoken}`);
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
      <View style={styles.head} accessible>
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
        <Step label="−" name={`${name}: bajar ${step.toLocaleString('es-AR')}`} onPress={() => nudge(-1)} />
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface2, color: colors.text }]}
          accessibilityLabel={`${name}: nuevo objetivo, en ${spoken}`}
          keyboardType="number-pad"
          value={text}
          onChangeText={setText}
        />
        <Step label="+" name={`${name}: subir ${step.toLocaleString('es-AR')}`} onPress={() => nudge(1)} />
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

const DONUT = 96;
const RING = 10;

/** One goal as a ring: done of goal, grey and "—" without data (never 0). */
function Donut({ done, goal, unit }: { done?: number; goal: number; unit: string }) {
  const { colors } = useTheme();
  const r = (DONUT - RING) / 2;
  const length = 2 * Math.PI * r;
  const share = done === undefined ? 0 : Math.min(1, done / goal);
  return (
    <View style={styles.donut}>
      <View>
        <Svg width={DONUT} height={DONUT}>
          <Circle cx={DONUT / 2} cy={DONUT / 2} r={r} stroke={done === undefined ? colors.missing : colors.surface2} strokeWidth={RING} fill="none" />
          {share > 0 && (
            <Circle
              cx={DONUT / 2}
              cy={DONUT / 2}
              r={r}
              stroke={colors.steps}
              strokeWidth={RING}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${share * length} ${length}`}
              // From the top, clockwise.
              transform={`rotate(-90 ${DONUT / 2} ${DONUT / 2})`}
            />
          )}
        </Svg>
        <View style={styles.center}>
          <Label style={styles.bold}>{done === undefined ? '—' : done.toLocaleString('es-AR')}</Label>
        </View>
      </View>
      <Label size="note" muted>
        de {goal.toLocaleString('es-AR')} {unit}
      </Label>
    </View>
  );
}

/**
 * Top of Hoy: today's calories and steps as rings against their goals; exercise and standing stay out, the band does
 * not send their progress. `steps` and `kcal` are undefined without data, never 0. Tapping opens Objetivos.
 */
export function GoalsSummary({ steps, kcal, onPress }: { steps?: number; kcal?: number; onPress: () => void }) {
  const [goals, setGoals] = useState<BandGoals>();
  useEffect(() => void storedGoals().then(setGoals), []);
  if (!goals) return null;
  const known = goals.calories || goals.steps;
  const spoken = [
    goals.calories && `Calorías: ${kcal === undefined ? 'sin datos' : kcal} de ${goals.calories.value} kilocalorías`,
    goals.steps && `Pasos: ${steps === undefined ? 'sin datos' : steps.toLocaleString('es-AR')} de ${goals.steps.value.toLocaleString('es-AR')}`,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={known ? `Objetivos de hoy. ${spoken}` : 'Sin objetivos cargados'} accessibilityHint="Abre Objetivos" onPress={onPress}>
      <Card>
        {known ? (
          <View style={styles.donuts}>
            {goals.calories && <Donut done={kcal} goal={goals.calories.value} unit="kcal" />}
            {goals.steps && <Donut done={steps} goal={goals.steps.value} unit="pasos" />}
          </View>
        ) : (
          <Label>Cargá tus objetivos ›</Label>
        )}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  end: { alignItems: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  input: { flex: 1, minHeight: 48, borderRadius: 10, paddingHorizontal: 12, fontSize: 18, textAlign: 'center' },
  step: { width: 56, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  donuts: { flexDirection: 'row', justifyContent: 'space-around' },
  donut: { alignItems: 'center', gap: 4 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
});
