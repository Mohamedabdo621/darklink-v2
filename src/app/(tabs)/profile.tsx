// DARKLINK v2 — حسابي: صف البروفايل الحقيقي من جدول profiles +
// إحصائيات حقيقية (عدد المنشورات/المتابَعين/المتابِعين — «—» إن لم
// تكن الجداول جاهزة بعد) + تبديل المظهر + تسجيل الخروج.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { appConfirm } from '../../lib/dialog';
import { EmptyState, ScreenHeader } from '../../components/ui';
import { useTheme } from '../../theme';

async function countRows(table: string, column: string, userId: string): Promise<number | null> {
  // نعدّ على عمود الفلترة نفسه — جدول follows مثلاً بلا عمود id
  // (مفتاحه المركّب follower_id + following_id)، فـ select('id') كان يفشل.
  const { count, error } = await supabase
    .from(table)
    .select(column, { count: 'exact', head: true })
    .eq(column, userId);
  if (error) return null;
  return count ?? 0;
}

function Stat({ label, value }: { label: string; value: number | null }) {
  const { theme } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: theme.colors.text }]}>
        {value === null ? '—' : String(value)}
      </Text>
      <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const { theme, mode, toggleMode } = useTheme();
  const { profile, user, signOut, refreshProfile } = useAuth();
  const [postsCount, setPostsCount] = useState<number | null>(null);
  const [followingCount, setFollowingCount] = useState<number | null>(null);
  const [followersCount, setFollowersCount] = useState<number | null>(null);

  // الإحصائيات: setState داخل callbacks الوعد فقط، لا مباشرة في الـ effect.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    countRows('posts', 'author_id', user.id).then((c) => {
      if (alive) setPostsCount(c);
    });
    countRows('follows', 'follower_id', user.id).then((c) => {
      if (alive) setFollowingCount(c);
    });
    countRows('follows', 'following_id', user.id).then((c) => {
      if (alive) setFollowersCount(c);
    });
    return () => {
      alive = false;
    };
  }, [user]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const displayName = profile?.display_name ?? user?.email?.split('@')[0] ?? 'مستخدم';
  const username = profile?.username ? `@${profile.username}` : user?.email ?? '';

  function onSignOut() {
    appConfirm('تسجيل الخروج', 'هل تريد تسجيل الخروج من حسابك؟', 'تسجيل الخروج', async () => {
      await signOut();
      router.replace('/(auth)/login');
    });
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScreenHeader title="حسابي" />
      <ScrollView contentContainerStyle={styles.content}>
        {profile === null ? (
          <EmptyState
            title="لم يكتمل ملفك بعد"
            message="أكمل الـ onboarding ليظهر ملفك هنا — أو أعد المحاولة إن كان جدول الملفات غير جاهز بعد."
            actionLabel="إعادة تحميل الملف"
            onAction={() => void refreshProfile()}
          />
        ) : (
          <>
            <View style={[styles.avatar, { backgroundColor: theme.colors.purple }]}>
              <Text style={styles.avatarLetter}>{displayName.charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={[styles.name, { color: theme.colors.text }]}>{displayName}</Text>
            <Text style={[styles.username, { color: theme.colors.textSecondary }]}>{username}</Text>
            {profile.bio ? (
              <Text style={[styles.bio, { color: theme.colors.text }]}>{profile.bio}</Text>
            ) : null}

            <View style={styles.stats}>
              <Stat label="منشورات" value={postsCount} />
              <Stat label="متابِعون" value={followersCount} />
              <Stat label="أتابع" value={followingCount} />
            </View>
          </>
        )}

        <View style={[styles.row, { borderBottomColor: theme.colors.divider }]}>
          <Text style={[styles.rowLabel, { color: theme.colors.text }]}>الوضع الداكن</Text>
          <Switch
            value={mode === 'dark'}
            onValueChange={toggleMode}
            trackColor={{ false: theme.colors.divider, true: theme.colors.purple }}
            thumbColor="#FFFFFF"
          />
        </View>

        <TouchableOpacity onPress={onSignOut} style={styles.signOut}>
          <Text style={{ color: '#EF4444', fontSize: 16, fontWeight: '600' }}>تسجيل الخروج</Text>
        </TouchableOpacity>

        <Text style={[styles.version, { color: theme.colors.textSecondary }]}>
          DARKLINK v2 — المرحلة 1 (التأسيس)
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { alignItems: 'center', padding: 20 },
  avatar: {
    alignItems: 'center',
    borderRadius: 48,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  avatarLetter: { color: '#FFFFFF', fontSize: 40, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', marginTop: 14 },
  username: { fontSize: 15, marginTop: 4 },
  bio: { fontSize: 15, lineHeight: 22, marginTop: 12, textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 32, marginVertical: 24 },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 13, marginTop: 2 },
  row: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  rowLabel: { fontSize: 16 },
  signOut: { marginTop: 28, paddingVertical: 8 },
  version: { fontSize: 12, marginTop: 24 },
});
