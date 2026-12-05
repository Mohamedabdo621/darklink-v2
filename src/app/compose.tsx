// DARKLINK v2 — محرر إنشاء منشور نصي (المرحلة 1: نص فقط، حتى 5000 حرف).
// النشر: إدخال حقيقي في جدول posts الحي. الصور/الفيديو/الستوري مرحلة 2.
// حقل النص بلا حدود — caret فقط (قاعدة Alex).
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { appAlert, appError } from '../lib/dialog';
import { BorderlessInput, PrimaryButton } from '../components/ui';
import { useTheme } from '../theme';

const MAX_LENGTH = 5000;

export default function ComposeScreen() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  async function onPublish() {
    const text = body.trim();
    if (text.length === 0) {
      appError('اكتب شيئاً أولاً.');
      return;
    }
    if (!user) {
      appError('لا توجد جلسة — سجّل الدخول مجدداً.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('posts').insert({
      author_id: user.id,
      body: text,
      comments_enabled: true,
    });
    setBusy(false);
    if (error) {
      appError(
        `تعذّر النشر: ${error.message} — قد يكون جدول المنشورات غير جاهز بعد، حاول لاحقاً.`,
        'تعذّر النشر',
      );
      return;
    }
    appAlert('تم النشر', 'ظهر منشورك في الرئيسية.', [
      { text: 'حسناً', onPress: () => router.back() },
    ]);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: theme.colors.divider }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: theme.colors.textSecondary, fontSize: 16 }}>إلغاء</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.colors.text }]}>منشور جديد</Text>
        <View style={{ width: 40 }} />
      </View>

      <BorderlessInput
        placeholder="ماذا يدور في خاطرك؟"
        value={body}
        onChangeText={setBody}
        multiline
        autoFocus
        maxLength={MAX_LENGTH}
        style={[styles.editor, { color: theme.colors.text }]}
      />

      <View style={styles.footer}>
        <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
          {body.length} / {MAX_LENGTH} — الصور والفيديو في المرحلة 2
        </Text>
        <View style={{ width: 130 }}>
          <PrimaryButton title="نشر" onPress={onPublish} loading={busy} disabled={body.trim().length === 0} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: { fontSize: 17, fontWeight: '800' },
  editor: {
    flex: 1,
    fontSize: 17,
    lineHeight: 26,
    paddingHorizontal: 16,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
