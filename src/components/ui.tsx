import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, statusColor, usePalette, type Palette } from '../lib/theme';
import type { StatusKey } from '../lib/logic';

/* ---------- Text ---------- */

export function H2({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <Text
      accessibilityRole="header"
      style={{ fontFamily: fonts.serifItalic, fontSize: 30, lineHeight: 34, color: p.ink }}
    >
      {children}
    </Text>
  );
}

export function H3({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const p = usePalette();
  return (
    <Text
      accessibilityRole="header"
      style={[{ fontFamily: fonts.serif, fontSize: 22, color: p.ink, marginBottom: 8 }, style]}
    >
      {children}
    </Text>
  );
}

export function Body({
  children,
  soft,
  style,
}: {
  children: ReactNode;
  soft?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const p = usePalette();
  return (
    <Text
      style={[
        { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: soft ? p.inkSoft : p.ink },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Hint({
  children,
  error,
  center,
}: {
  children: ReactNode;
  error?: boolean;
  center?: boolean;
}) {
  const p = usePalette();
  return (
    <Text
      accessibilityRole={error ? 'alert' : undefined}
      style={{
        fontFamily: error ? fonts.bodySemi : fonts.body,
        fontSize: 14,
        lineHeight: 19,
        color: error ? p.red : p.inkSoft,
        marginTop: 4,
        textAlign: center ? 'center' : undefined,
      }}
    >
      {children}
    </Text>
  );
}

/* ---------- Buttons ---------- */

type ButtonProps = {
  label: string;
  onPress(): void;
  variant?: 'solid' | 'line' | 'danger' | 'dangerArmed';
  small?: boolean;
  disabled?: boolean;
  busy?: boolean;
  icon?: (props: { color: string; size?: number }) => ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'solid',
  small,
  disabled,
  busy,
  icon: Icon,
  style,
}: ButtonProps) {
  const p = usePalette();
  const fg =
    variant === 'solid'
      ? p.onInk
      : variant === 'line'
        ? p.ink
        : variant === 'danger'
          ? p.red
          : p.onInk;
  const bg = variant === 'solid' ? p.ink : variant === 'dangerArmed' ? p.red : 'transparent';
  const border = variant === 'danger' || variant === 'dangerArmed' ? p.red : p.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.55 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={fg} />
      ) : Icon ? (
        <Icon color={fg} size={small ? 18 : 20} />
      ) : null}
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: small ? 14 : 16, color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Two-tap delete, so nothing disappears by accident. */
export function DeleteButton({
  label,
  onConfirm,
  disabled,
  small,
}: {
  label: string;
  onConfirm(): void;
  disabled?: boolean;
  small?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      small={small}
      disabled={disabled}
      variant={armed ? 'dangerArmed' : 'danger'}
      label={armed ? 'Tap again to delete' : label}
      onPress={() => (armed ? onConfirm() : setArmed(true))}
    />
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }, style]}
    >
      {children}
    </View>
  );
}

/* ---------- Forms ---------- */

type FieldProps = {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
  nativeID?: string;
  filled?: boolean;
};

/** `filled` marks a value the AI helper put in, with a magenta bar and a reminder to check it. */
export function Field({ label, optional, hint, error, children, nativeID, filled }: FieldProps) {
  const p = usePalette();
  return (
    <View
      style={[
        { marginBottom: 14 },
        filled && { borderLeftWidth: 3, borderColor: p.magenta, paddingLeft: 10 },
      ]}
    >
      <Text
        nativeID={nativeID}
        style={{ fontFamily: fonts.bodySemi, fontSize: 15, color: p.ink, marginBottom: 4 }}
      >
        {label}
        {optional ? (
          <Text style={{ fontFamily: fonts.body, color: p.inkSoft }}> (optional)</Text>
        ) : null}
      </Text>
      {children}
      {error ? (
        <Hint error>{error}</Hint>
      ) : filled ? (
        <FilledHint />
      ) : hint ? (
        <Hint>{hint}</Hint>
      ) : null}
    </View>
  );
}

function FilledHint() {
  const p = usePalette();
  return (
    <Text
      style={{
        fontFamily: fonts.bodySemi,
        fontSize: 14,
        lineHeight: 19,
        color: p.magenta,
        marginTop: 4,
      }}
    >
      Filled in by Claude. Check it.
    </Text>
  );
}

export function inputStyle(
  p: Palette,
  opts: { error?: boolean; locked?: boolean; focused?: boolean } = {},
): TextStyle {
  return {
    minHeight: 44,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 16,
    fontFamily: fonts.body,
    color: p.ink,
    backgroundColor: opts.locked ? p.land : p.card,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: opts.error ? p.red : opts.focused ? p.magenta : p.rule,
    borderBottomWidth: 2,
    borderBottomColor: opts.error ? p.red : opts.focused ? p.magenta : p.inkSoft,
  };
}

export function Input({
  error,
  locked,
  style,
  ...rest
}: TextInputProps & { error?: boolean; locked?: boolean; ref?: React.Ref<TextInputInstance> }) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={p.inkSoft}
      editable={!locked}
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        rest.onBlur?.(e);
      }}
      style={[inputStyle(p, { error, locked, focused }), style]}
    />
  );
}

/* ---------- Status ---------- */

export function Pill({ status, label }: { status: StatusKey; label: string }) {
  const p = usePalette();
  const c = statusColor(p, status);
  const filled = status === 'expired';
  return (
    <View
      style={{
        borderWidth: 1.5,
        borderColor: c,
        backgroundColor: filled ? c : 'transparent',
        borderRadius: 3,
        paddingHorizontal: 8,
        paddingVertical: 1,
      }}
    >
      <Text style={{ fontFamily: fonts.bodySemi, fontSize: 13, color: filled ? p.paper : c }}>
        {label}
      </Text>
    </View>
  );
}

/* ---------- Layout ---------- */

export function Screen({
  children,
  onRefresh,
  refreshing,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const p = usePalette();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: p.paper }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 16,
        paddingBottom: 40,
        width: '100%',
        maxWidth: 980,
        alignSelf: 'center',
      }}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={p.magenta} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function PageHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 14,
      }}
    >
      <View style={{ flexShrink: 1, minWidth: 220 }}>
        <H2>{title}</H2>
        {subtitle ? (
          <Body soft style={{ marginTop: 4 }}>
            {subtitle}
          </Body>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return (
    <View
      style={[
        { borderWidth: 1.5, borderColor: p.ink, backgroundColor: p.card, padding: 16 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  const p = usePalette();
  return (
    <View
      style={{
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: p.rule,
        padding: 24,
        alignItems: 'center',
        gap: 14,
      }}
    >
      <Body soft style={{ textAlign: 'center', maxWidth: 520 }}>
        {text}
      </Body>
      {children}
    </View>
  );
}

export function Banner({
  title,
  children,
  tone = 'magenta',
}: {
  title?: string;
  children: ReactNode;
  tone?: 'magenta' | 'ink';
}) {
  const p = usePalette();
  const c = tone === 'magenta' ? p.magenta : p.ink;
  return (
    <View
      style={{
        borderWidth: 1.5,
        borderColor: c,
        backgroundColor: tone === 'ink' ? p.land : p.card,
        padding: 12,
        marginBottom: 18,
      }}
    >
      {title ? (
        <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: c, marginBottom: 4 }}>
          {title}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

/* ---------- Toast ---------- */

const ToastContext = createContext<(message: string) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    setMessage(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 4200);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[styles.toast, { backgroundColor: p.ink, bottom: insets.bottom + 84 }]}
        >
          <Text style={{ color: p.paper, fontFamily: fonts.body, fontSize: 15 }}>{message}</Text>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  btnSmall: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 5 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 520,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 4,
  },
});
