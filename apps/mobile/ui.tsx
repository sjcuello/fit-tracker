// The few pieces every screen is built from (openspec/changes/app-design/design.md): calm surfaces, one action color,
// touch targets of 48 dp or more.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type RefreshControlProps,
  type ScrollViewInstance,
  type StyleProp,
  type TextStyle,
  type ViewProps,
} from 'react-native';

import { useTheme } from './theme';

/**
 * `back` puts "‹ <label>" above the title: every sub-screen goes back the same way (settings-ui-redesign). `aside` sits
 * at the right of the title; `scrollRef` lets the screen scroll to one of its parts.
 */
export function Screen({
  title,
  back,
  aside,
  scrollRef,
  children,
  scroll = true,
  refreshControl,
}: {
  title?: string;
  back?: { label: string; onPress: () => void; disabled?: boolean };
  aside?: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
  children: ReactNode;
  scroll?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      {back && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Volver a ${back.label}`}
          onPress={back.onPress}
          disabled={back.disabled}
          hitSlop={12}
          style={[styles.back, { opacity: back.disabled ? 0.4 : 1 }]}
        >
          <Label color={colors.action}>‹ {back.label}</Label>
        </Pressable>
      )}
      {title && (
        <View style={styles.titleRow}>
          <Text style={[type.title, styles.fill, { color: colors.text }]} accessibilityRole="header">
            {title}
          </Text>
          {aside}
        </View>
      )}
      {children}
    </>
  );
  return scroll ? (
    <ScrollView ref={scrollRef} style={{ backgroundColor: colors.page }} contentContainerStyle={styles.screen} refreshControl={refreshControl}>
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

/** A section's title; screen readers can jump from one to the next. */
export function SectionHeader({ title }: { title: string }) {
  const { colors } = useTheme();
  return (
    <Text accessibilityRole="header" style={[type.note, styles.header, { color: colors.text2 }]}>
      {title.toUpperCase()}
    </Text>
  );
}

/**
 * A failure where it happened (settings-redesign): it stays until the next try, the reader announces it, and
 * "Reintentar" when trying again makes sense. Never only in the brief notice.
 */
export function InlineError({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  useEffect(() => AccessibilityInfo.announceForAccessibility(text), [text]);
  return (
    <View accessibilityLiveRegion="polite" style={styles.inlineError}>
      <Label size="note" color={colors.error}>
        {text}
      </Label>
      {onRetry && <Action kind="secondary" title="Reintentar" onPress={onRetry} />}
    </View>
  );
}

const NoticeContext = createContext<(text: string) => void>(() => undefined);
/** Shows a brief notice for a success that does not show where it happened. */
export const useNotice = () => useContext(NoticeContext);
const NOTICE_MS = 4_000;

/** Holds the brief notice: one at a time (a new one replaces it), 4 s, announced; placed above the tabs. */
export function NoticeHost({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [text, setText] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notify = useCallback((next: string) => {
    clearTimeout(timer.current);
    setText(next);
    AccessibilityInfo.announceForAccessibility(next);
    timer.current = setTimeout(() => setText(undefined), NOTICE_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <NoticeContext.Provider value={notify}>
      <View style={styles.fill}>
        {children}
        {text && (
          <View pointerEvents="none" style={[styles.notice, { backgroundColor: colors.text }]}>
            <Text style={[type.body, { color: colors.page }]}>{text}</Text>
          </View>
        )}
      </View>
    </NoticeContext.Provider>
  );
}

/** A row that opens what it holds; the state stays visible in `summary` while closed. */
export function Disclosure({ title, summary, children }: { title: string; summary?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={summary ? `${title}, ${summary}` : title}
        onPress={() => setOpen(!open)}
        style={styles.row}
      >
        <View style={styles.fill}>
          <Label>{title}</Label>
          {summary && (
            <Label size="note" muted>
              {summary}
            </Label>
          )}
        </View>
        <Label muted>{open ? '▲' : '▼'}</Label>
      </Pressable>
      {open && children}
    </>
  );
}

export interface Tile {
  label: string;
  /** Undefined shows "—": absent, never 0. */
  value?: string;
  /** A third line, such as how many days the value counts. */
  detail?: string;
  onPress?: () => void;
}

/** Numbers at a glance (Hoy, Historial): three per row; a tile with `onPress` goes to its detail. */
export function Tiles({ tiles }: { tiles: Tile[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => {
        const label = `${tile.label}: ${tile.value ?? 'sin datos'}${tile.detail ? `, ${tile.detail}` : ''}`;
        const content = (
          <>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[type.title, { color: tile.value ? colors.text : colors.text2 }]}>
              {tile.value ?? '—'}
            </Text>
            <Label size="note" muted>
              {tile.label}
            </Label>
            {tile.detail && (
              <Label size="note" muted>
                {tile.detail}
              </Label>
            )}
          </>
        );
        // A tile without onPress is a plain View: as a Pressable a screen reader would offer to activate it.
        return tile.onPress ? (
          <Pressable
            key={tile.label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint="Va al detalle"
            onPress={tile.onPress}
            style={({ pressed }) => [styles.tile, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}
          >
            {content}
          </Pressable>
        ) : (
          <View key={tile.label} accessible accessibilityRole="text" accessibilityLabel={label} style={[styles.tile, { backgroundColor: colors.surface }]}>
            {content}
          </View>
        );
      })}
    </View>
  );
}

/** An on/off setting: the label names it, the switch says its state, `status` what it is doing. */
export function SwitchRow({
  label,
  status,
  value,
  onChange,
  disabled,
}: {
  label: string;
  status?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.fill} importantForAccessibility="no-hide-descendants">
        <Label>{label}</Label>
        {status && (
          <Label size="note" muted>
            {status}
          </Label>
        )}
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={status}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.action, false: colors.surface2 }}
      />
    </View>
  );
}

/** A row that goes somewhere (another screen, a link) or, `destructive`, does something that cannot be undone. */
export function LinkRow({
  title,
  detail,
  onPress,
  role = 'button',
  destructive,
  disabled,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
  role?: 'button' | 'link';
  destructive?: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.row, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}
    >
      <View style={styles.fill}>
        <Label color={destructive ? colors.error : role === 'link' ? colors.action : colors.text}>{title}</Label>
        {detail && (
          <Label size="note" muted>
            {detail}
          </Label>
        )}
      </View>
      {!destructive && role === 'button' && <Label muted>›</Label>}
    </Pressable>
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
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '30%', flexGrow: 1, borderRadius: 16, padding: 12, minHeight: 72, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', marginBottom: -8 },
  header: { marginTop: 12, letterSpacing: 0.8, fontWeight: '600' },
  inlineError: { gap: 8 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  notice: { position: 'absolute', left: 16, right: 16, bottom: 12, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  screen: { padding: 20, paddingTop: 56, paddingBottom: 32, gap: 12 },
  card: { borderRadius: 20, padding: 16, gap: 4 },
  action: { minHeight: 48, borderRadius: 999, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontWeight: '600' },
  pill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  segmented: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
