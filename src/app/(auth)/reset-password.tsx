// DARKLINK v2 — تعيين كلمة مرور جديدة بعد رابط الاستعادة.
// يُفتح عبر darklink://reset-password — الجلسة تُستعاد من الرابط تلقائياً
// عبر Supabase (PKCE code في نص العنوان). إن لم توجد جلسة صالحة،
// نعرض رسالة صادقة بدلاً من حقل لا يعمل.
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { appAlert, appError } from '../../lib/dialog';
import { BorderlessInput, PrimaryButton } from '../../components/ui';
import { useTheme } from '../../theme';

export default function ResetPasswordScreen() {
  const { theme } = useTheme();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setHasSession(!!data.session);
    });
  }, []);

  async function onReset() {
    if (password.length < 6) {
      appError('كلمة المرور 6 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      appError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      appError(error.message, 'تعذّر تغيير كلمة المرور');
      return;
    }
    appAlert('تم بنجاح', 'تم تغيير كلمة المرور — سجّل الدخول بكلمة المرور الجديدة.', [
      { text: 'حسناً', onPress: () => router.replace('/(auth)/login') },
    ]);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>كلمة مرور جديدة</Text>

        {hasSession === false ? (
          <Text style={[styles.note, { color: theme.colors.textSecondary }]}>
            رابط الاستعادة غير صالح أو منتهٍ — اطلب رابطاً جديداً من شاشة «نسيت كلمة المرور؟».
          </Text>
        ) : (
          <>
            <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
              <BorderlessInput
                placeholder="كلمة المرور الجديدة (6 أحرف على الأقل)"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                returnKeyType="next"
              />
            </View>
            <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
              <BorderlessInput
                placeholder="تأكيد كلمة المرور"
                secureTextEntry
                value={confirm}
                onChangeText={setConfirm}
                returnKeyType="done"
                onSubmitEditing={onReset}
              />
            </View>
            <View style={{ marginTop: 24 }}>
              <PrimaryButton title="حفظ كلمة المرور" onPress={onReset} loading={busy} />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28 },
  wordmark: { fontSize: 32, fontWeight: '800', letterSpacing: 3, textAlign: 'center' },
  subtitle: { fontSize: 16, marginBottom: 32, marginTop: 8, textAlign: 'center' },
  note: { fontSize: 15, lineHeight: 24, textAlign: 'center' },
  field: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
});
