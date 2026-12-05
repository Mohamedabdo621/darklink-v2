// DARKLINK v2 — استعادة كلمة المرور: إرسال رابط الاستعادة إلى البريد.
// الرابط يفتح التطبيق عبر darklink:// (scheme) — الاستكمال في reset-password.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { appAlert, appError } from '../../lib/dialog';
import { BorderlessInput, PrimaryButton } from '../../components/ui';
import { useTheme } from '../../theme';

export default function ForgotPasswordScreen() {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSend() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      appError('أدخل بريداً إلكترونياً صحيحاً.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: 'darklink://reset-password',
    });
    setBusy(false);
    if (error) {
      appError(error.message, 'تعذّر إرسال الرابط');
      return;
    }
    appAlert(
      'أرسلنا الرابط',
      'إذا كان البريد مسجلاً لدينا، ستصلك رسالة برابط استعادة كلمة المرور.',
      [{ text: 'حسناً', onPress: () => router.replace('/(auth)/login') }],
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          أدخل بريدك وسنرسل لك رابط استعادة كلمة المرور
        </Text>

        <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
          <BorderlessInput
            placeholder="البريد الإلكتروني"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
            returnKeyType="done"
            onSubmitEditing={onSend}
          />
        </View>

        <View style={{ marginTop: 24 }}>
          <PrimaryButton title="إرسال رابط الاستعادة" onPress={onSend} loading={busy} />
        </View>

        <View style={styles.links}>
          <Link href="/(auth)/login" asChild>
            <TouchableOpacity>
              <Text style={{ color: theme.colors.purpleSecondary }}>العودة لتسجيل الدخول</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28 },
  wordmark: { fontSize: 32, fontWeight: '800', letterSpacing: 3, textAlign: 'center' },
  subtitle: { fontSize: 15, lineHeight: 22, marginBottom: 32, marginTop: 8, textAlign: 'center' },
  field: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  links: { alignItems: 'center', gap: 16, marginTop: 28 },
});
