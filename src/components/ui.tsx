// DARKLINK v2 — مكونات مشتركة صغيرة.
// قاعدة Alex: بلا صندوق أو حدود حول أي حقل نص — caret فقط مثل WhatsApp.
import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme';

/** بلا صندوق حول حقل النص على الويب: outlineStyle ليس في أنواع RN
 *  الأصلية، فيُمرَّر عبر cast — القيمة 'none' صحيحة في CSS. */
const NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;

/** حقل نص بلا حدود/صندوق — خلفية شفافة و caret فقط. */
export function BorderlessInput(props: TextInputProps) {
  const { theme } = useTheme();
  return (
    <TextInput
      {...props}
      placeholderTextColor={theme.colors.textSecondary}
      style={[NO_OUTLINE, styles.input, { color: theme.colors.text }, props.style]}
    />
  );
}

/** زر رئيسي بنفسجي مستدير. */
export function PrimaryButton({
  title,
  onPress,
  disabled,
  loading,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const { theme } = useTheme();
  const inactive = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.85}
      style={[
        styles.button,
        { backgroundColor: theme.colors.purple, opacity: inactive ? 0.55 : 1 },
      ]}
    >
      <Text style={styles.buttonText}>{loading ? 'جارٍ…' : title}</Text>
    </TouchableOpacity>
  );
}

/** حالة فارغة صادقة: أيقونة نصية + عنوان + وصف — بلا بيانات وهمية. */
export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.empty, style]}>
      <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: theme.colors.textSecondary }]}>{message}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity onPress={onAction} style={{ marginTop: 16 }}>
          <Text style={{ color: theme.colors.purpleSecondary, fontSize: 16, fontWeight: '600' }}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** شاشة تحميل بسيطة أثناء قراءة الجلسة. */
export function LoadingScreen({ label }: { label?: string }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
      <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
      {label ? (
        <Text style={{ color: theme.colors.textSecondary, marginTop: 8 }}>{label}</Text>
      ) : null}
    </View>
  );
}

export function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.header, { borderBottomColor: theme.colors.divider }]}>
      <Text style={[styles.headerTitle, { color: theme.colors.text }]}>{title}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    fontSize: 16,
    paddingHorizontal: 0,
    paddingVertical: 10,
    textAlign: 'right',
  },
  button: {
    alignItems: 'center',
    borderRadius: 14,
    justifyContent: 'center',
    paddingVertical: 15,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 3,
  },
  header: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
});
