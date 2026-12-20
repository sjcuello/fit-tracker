// The few pieces every screen is built from (openspec/changes/app-design/design.md): calm surfaces, one action color,
// touch targets of 48 dp or more.

import type { ReactElement, ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextStyle,
  type ViewProps,
} from 'react-native';

import { useTheme } from './theme';

export function Screen({
  title,
  children,
  scroll = true,
  refreshControl,
}: {
  title?: string;
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      {title && <Text style={[type.title, { color: colors.text }]} accessibilityRole="header">{title}</Text>}
      {children}
    </>
  );
  return scroll ? (
    <ScrollView style={{ backgroundColor: colors.page }} contentContainerStyle={styles.screen} refreshControl={refreshControl}>
      {body}
    </ScrollView>
  ) : (
    <View style={[styles.screen, styles.fill, { backgroundColor: colors.page }]}>{body}</View>
  );
}

export function Card({ children, style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View {...rest} style={[styles.card, { backgroundColor: colors.surface }, style]}>
      {children}
    </View>
  );
}

/** Text in one of the four sizes of the design, in the main or the secondary color. */
export function Label({
  children,
  size = 'body',
  muted,
  color,
  style,
}: {
  children: ReactNode;
  size?: keyof typeof type;
  muted?: boolean;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { colors } = useTheme();
  return <Text style={[type[size], { color: color ?? (muted ? colors.text2 : colors.text) }, style]}>{children}</Text>;
}

export function Action({
  title,
  onPress,
  disabled,
  kind = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  kind?: 'primary' | 'secondary';
}) {
  const { colors } = useTheme();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: primary ? colors.action : colors.surface2, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
      ]}
    >
      <Text style={[type.body, styles.actionText, { color: primary ? colors.onAction : colors.text }]}>{title}</Text>
    </Pressable>
  );
}

export function Pill({ children, tone }: { children: ReactNode; tone?: 'error' }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: colors.surface2 }]}>
      <Text style={[type.note, { color: tone === 'error' ? colors.error : colors.text2 }]}>{children}</Text>
    </View>
  );
}

/** A choice among a few: the pressed one is filled. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.surface2 }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, on && { backgroundColor: colors.surface }]}
          >
            <Text style={[type.body, { color: on ? colors.text : colors.text2, fontWeight: on ? '600' : '400' }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const type = StyleSheet.create({
  big: { fontSize: 40, lineHeight: 46, fontWeight: '700', fontVariant: ['tabular-nums'] },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  note: { fontSize: 13, lineHeight: 18 },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { padding: 20, paddingTop: 56, paddingBottom: 32, gap: 12 },
  card: { borderRadius: 20, padding: 16, gap: 4 },
  action: { minHeight: 48, borderRadius: 999, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontWeight: '600' },
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  segmented: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
