// DARKLINK v2 — تسجيل الدخول (بريد + كلمة مرور، Supabase Auth حقيقي).
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Link, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { appError } from '../../lib/dialog';
import { BorderlessInput, PrimaryButton } from '../../components/ui';
import { useTheme } from '../../theme';

function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (/email not confirmed/i.test(message)) return 'لم يتم تأكيد البريد الإلكتروني بعد — تحقق من رسائل بريدك.';
  if (/too many requests/i.test(message)) return 'محاولات كثيرة — انتظر قليلاً ثم حاول مجدداً.';
  return message;
}

export default function LoginScreen() {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function onLogin() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      appError('أدخل بريداً إلكترونياً صحيحاً.');
      return;
    }
    if (password.length < 6) {
      appError('كلمة المرور 6 أحرف على الأقل.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    setBusy(false);
    if (error) {
      appError(friendlyAuthError(error.message), 'تعذّر تسجيل الدخول');
      return;
    }
    router.replace('/(tabs)');
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>أهلاً بعودتك</Text>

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
            placeholder="كلمة المرور"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            returnKeyType="done"
            onSubmitEditing={onLogin}
          />
        </View>

        <View style={{ marginTop: 24 }}>
          <PrimaryButton title="تسجيل الدخول" onPress={onLogin} loading={busy} />
        </View>

        <View style={styles.links}>
          <Link href="/(auth)/forgot-password" asChild>
            <TouchableOpacity>
              <Text style={{ color: theme.colors.purpleSecondary }}>نسيت كلمة المرور؟</Text>
            </TouchableOpacity>
          </Link>
          <Link href="/(auth)/register" asChild>
            <TouchableOpacity>
              <Text style={{ color: theme.colors.purpleSecondary }}>إنشاء حساب جديد</Text>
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
