// DARKLINK v2 — إنشاء حساب (بريد + كلمة مرور، Supabase Auth حقيقي).
// بعد نجاح التسجيل يوجّه الـ AuthGate إلى شاشة الـ onboarding.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { appAlert, appError } from '../../lib/dialog';
import { BorderlessInput, PrimaryButton } from '../../components/ui';
import { useTheme } from '../../theme';

function friendlyAuthError(message: string): string {
  if (/already registered|already exists|user already/i.test(message)) {
    return 'هذا البريد مسجّل بالفعل — جرّب تسجيل الدخول.';
  }
  if (/password/i.test(message)) return 'كلمة المرور ضعيفة — استخدم 6 أحرف على الأقل.';
  return message;
}

export default function RegisterScreen() {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  async function onRegister() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      appError('أدخل بريداً إلكترونياً صحيحاً.');
      return;
    }
    if (password.length < 6) {
      appError('كلمة المرور 6 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      appError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password });
    setBusy(false);
    if (error) {
      appError(friendlyAuthError(error.message), 'تعذّر إنشاء الحساب');
      return;
    }
    if (data.session) {
      router.replace('/onboarding');
    } else {
      // تأكيد البريد مفعّل في المشروع: أرسلنا رابط تأكيد.
      appAlert(
        'تحقق من بريدك',
        'أرسلنا رابط تأكيد إلى بريدك — اضغط عليه ثم سجّل الدخول.',
        [{ text: 'حسناً', onPress: () => router.replace('/(auth)/login') }],
      );
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>أنشئ حسابك</Text>

        <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
          <BorderlessInput
            placeholder="البريد الإلكتروني"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
            returnKeyType="next"
          />
        </View>
        <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
          <BorderlessInput
            placeholder="كلمة المرور (6 أحرف على الأقل)"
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
            onSubmitEditing={onRegister}
          />
        </View>

        <View style={{ marginTop: 24 }}>
          <PrimaryButton title="إنشاء الحساب" onPress={onRegister} loading={busy} />
        </View>

        <View style={styles.links}>
          <Link href="/(auth)/login" asChild>
            <TouchableOpacity>
              <Text style={{ color: theme.colors.purpleSecondary }}>لديك حساب؟ سجّل الدخول</Text>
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
  subtitle: { fontSize: 16, marginBottom: 32, marginTop: 8, textAlign: 'center' },
  field: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  links: { alignItems: 'center', gap: 16, marginTop: 28 },
});
