// DARKLINK v2 — Onboarding بعد التسجيل: الاسم المعروض + النبذة.
// يُحفظان في جدول profiles الحي (upsert على id المستخدم).
// اسم المستخدم يُشتق من البريد + لاحقة عشوائية قصيرة (فريد).
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { appError } from '../lib/dialog';
import { BorderlessInput, PrimaryButton } from '../components/ui';
import { useTheme } from '../theme';

function deriveUsername(email: string | undefined): string {
  const base = (email ?? 'user').split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'user';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}_${suffix}`;
}

export default function OnboardingScreen() {
  const { theme } = useTheme();
  const { user, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSave() {
    const name = displayName.trim();
    if (name.length < 2) {
      appError('اكتب اسمك المعروض (حرفان على الأقل).');
      return;
    }
    if (!user) {
      appError('لا توجد جلسة — سجّل الدخول مجدداً.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('profiles').upsert(
      {
        id: user.id,
        username: deriveUsername(user.email),
        display_name: name,
        bio: bio.trim() || null,
      },
      { onConflict: 'id' },
    );
    setBusy(false);
    if (error) {
      appError(
        `تعذّر حفظ ملفك: ${error.message} — قد يكون جدول الملفات غير جاهز بعد، حاول لاحقاً.`,
        'تعذّر الحفظ',
      );
      return;
    }
    await refreshProfile();
    router.replace('/(tabs)');
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          عرّف بنفسك — خطوة واحدة وتبدأ
        </Text>

        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>الاسم المعروض</Text>
        <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
          <BorderlessInput
            placeholder="اسمك كما يظهر للآخرين"
            value={displayName}
            onChangeText={setDisplayName}
            returnKeyType="next"
            maxLength={50}
          />
        </View>

        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>نبذة قصيرة (اختياري)</Text>
        <View style={[styles.field, { borderBottomColor: theme.colors.divider }]}>
          <BorderlessInput
            placeholder="اكتب شيئاً عنك…"
            value={bio}
            onChangeText={setBio}
            multiline
            maxLength={160}
            returnKeyType="done"
            onSubmitEditing={onSave}
          />
        </View>

        <View style={{ marginTop: 28 }}>
          <PrimaryButton title="حفظ والبدء" onPress={onSave} loading={busy} />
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
  label: { fontSize: 13, marginTop: 12 },
  field: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
});
