// Hoy's day picker (change today-header-compact): the chosen day as a title that opens the month, and the week as a strip
// that swipes to earlier weeks. Days before the first stored data and after today cannot be chosen. Local midnights
// throughout: Date rolls a day of the month below 1 or past its end.

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from './theme';
import { Label } from './ui';

const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const dayStart = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
const addDays = (t: number, n: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};
const mondayOf = (t: number) => addDays(dayStart(t), -((new Date(t).getDay() + 6) % 7));
const monthOf = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
};
const addMonths = (t: number, n: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
};
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * `selected` is the start of the day shown; `first` the first stored data, if any. `onPick` gets the day counted back
 * from today, as Hoy takes it.
 */
export function DayPicker({ selected, first, disabled, onPick }: { selected: number; first?: number; disabled: boolean; onPick: (daysAgo: number) => void }) {
  const { colors } = useTheme();
  const today = dayStart(Date.now());
  const earliest = Math.min(today, first === undefined ? today : dayStart(first));
  const weeks: number[] = [];
  for (let monday = mondayOf(earliest); monday <= today; monday = addDays(monday, 7)) weeks.push(monday);
  const week = Math.max(0, weeks.findIndex((w) => selected >= w && selected < addDays(w, 7)));
  const [width, setWidth] = useState(0);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthOf(selected));

  const can = (t: number) => !disabled && t >= earliest && t <= today;
  const pick = (t: number) => {
    setOpen(false);
    // Whole days between two local midnights; rounding absorbs a DST hour.
    onPick(Math.round((today - t) / 86_400_000));
  };
  const name = (t: number) => {
    const d = new Date(t);
    return `${d.toLocaleDateString('es-AR', { weekday: 'long' })} ${d.getDate()} de ${d.toLocaleDateString('es-AR', { month: 'long' })}`;
  };
  const title = name(selected);

  const cell = (t: number, label?: string) => {
    const on = t === selected;
    const enabled = can(t);
    return (
      <Pressable
        key={t}
        accessibilityRole="button"
        accessibilityLabel={`${t === today ? 'Hoy, ' : ''}${name(t)}`}
        accessibilityState={{ selected: on, disabled: !enabled }}
        disabled={!enabled}
        onPress={() => pick(t)}
        style={[styles.cell, !enabled && styles.off]}
      >
        {label && (
          <Label size="note" muted>
            {label}
          </Label>
        )}
        <View style={[styles.number, on && { backgroundColor: colors.action }]}>
          <Label color={on ? colors.onAction : t === today ? colors.action : colors.text} style={(on || t === today) && styles.bold}>
            {new Date(t).getDate()}
          </Label>
        </View>
      </Pressable>
    );
  };

  const firstOfMonth = month;
  const lead = (new Date(firstOfMonth).getDay() + 6) % 7;
  const days = new Date(new Date(firstOfMonth).getFullYear(), new Date(firstOfMonth).getMonth() + 1, 0).getDate();
  const grid = [...Array.from({ length: lead }, () => undefined), ...Array.from({ length: days }, (_, i) => addDays(firstOfMonth, i))];

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. Elegir otro día del mes`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setMonth(monthOf(selected));
          setOpen(!open);
        }}
        style={styles.title}
      >
        <Label style={styles.bold}>
          {capital(title)} {open ? '▴' : '▾'}
        </Label>
      </Pressable>
      {open ? (
        <View>
          <View style={styles.monthRow}>
            <Arrow glyph="‹" label="Mes anterior" disabled={month <= monthOf(earliest)} onPress={() => setMonth(addMonths(month, -1))} />
            <Label>{capital(new Date(month).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }))}</Label>
            <Arrow glyph="›" label="Mes siguiente" disabled={month >= monthOf(today)} onPress={() => setMonth(addMonths(month, 1))} />
          </View>
          <View style={styles.grid}>
            {LETTERS.map((l, i) => (
              <View key={i} style={styles.cell}>
                <Label size="note" muted>
                  {l}
                </Label>
              </View>
            ))}
            {grid.map((t, i) => (t === undefined ? <View key={`lead-${i}`} style={styles.cell} /> : cell(t)))}
          </View>
        </View>
      ) : (
        // Built once the width is known, already on the chosen week (scrollTo before layout does nothing on Android);
        // a new week rebuilds it there.
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && (
            <ScrollView
              key={`${week}-${width}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentOffset={{ x: week * width, y: 0 }}
              accessibilityLabel="Semana; deslizá para ver otras semanas"
            >
              {weeks.map((monday) => (
                <View key={monday} style={[styles.week, { width }]}>
                  {LETTERS.map((l, i) => cell(addDays(monday, i), l))}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

export function Arrow({ glyph, label, disabled, onPress }: { glyph: string; label: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={12} style={[styles.arrow, disabled && styles.off]}>
      <Label color={colors.action}>{glyph}</Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { minHeight: 40, justifyContent: 'center' },
  bold: { fontWeight: '700' },
  week: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', gap: 2, paddingVertical: 2 },
  number: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  arrow: { width: 48, height: 40, alignItems: 'center', justifyContent: 'center' },
});
