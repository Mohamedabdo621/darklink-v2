// DARKLINK v2 — الرئيسية: هيدر (شعار فقط — البحث والإشعارات شاشات
// المرحلتين 3 و 6 فلا تظهر أيقوناتهما قبل وجودهما) + صف ستوريز
// (حالة فارغة حقيقية) + صندوق إنشاء سريع + فيد (حالة فارغة حقيقية،
// بلا منشورات وهمية — يُقرأ من جدول posts الحي).
import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { EmptyState } from '../../components/ui';
import { useTheme } from '../../theme';

interface PostRow {
  id: string;
  body: string | null;
  created_at: string;
  author_id: string;
}

export default function HomeScreen() {
  const { theme } = useTheme();
  const { profile, user } = useAuth();
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadPosts = useCallback(async () => {
    const { data, error } = await supabase
      .from('posts')
      .select('id, body, created_at, author_id')
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) {
      setLoadError(error.message);
      setPosts([]);
      return;
    }
    setLoadError(null);
    setPosts((data as PostRow[]) ?? []);
  }, []);

  // التحميل الأولي: الاشتراك في الوعد (promise) لا استدعاء setState
  // مباشرة في جسم الـ effect — قاعدة react-hooks/set-state-in-effect.
  useEffect(() => {
    let alive = true;
    supabase
      .from('posts')
      .select('id, body, created_at, author_id')
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setLoadError(error.message);
          setPosts([]);
          return;
        }
        setLoadError(null);
        setPosts((data as PostRow[]) ?? []);
      });
    return () => {
      alive = false;
    };
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPosts();
    setRefreshing(false);
  }, [loadPosts]);

  const displayName = profile?.display_name ?? user?.email?.split('@')[0] ?? 'مستخدم';

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {/* الهيدر: الشعار فقط */}
      <View style={[styles.header, { borderBottomColor: theme.colors.divider }]}>
        <Text style={[styles.wordmark, { color: theme.colors.text }]}>DARKLINK</Text>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          <>
            {/* صف الستوريز — حالة فارغة حقيقية (الستوريز مرحلة 2) */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storiesRow}>
              <View style={styles.storySlot}>
                <TouchableOpacity
                  style={[styles.addStory, { borderColor: theme.colors.purple }]}
                  onPress={() => router.push('/compose')}
                >
                  <Ionicons name="add" size={26} color={theme.colors.purpleSecondary} />
                </TouchableOpacity>
                <Text style={[styles.storyName, { color: theme.colors.textSecondary }]}>قصتك</Text>
              </View>
              <View style={[styles.storiesEmpty, { backgroundColor: theme.colors.surface }]}>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 13 }}>
                  لا توجد قصص بعد — القصص تأتي في المرحلة 2
                </Text>
              </View>
            </ScrollView>

            {/* صندوق الإنشاء السريع */}
            <TouchableOpacity
              style={[styles.composer, { backgroundColor: theme.colors.surface }]}
              onPress={() => router.push('/compose')}
              activeOpacity={0.85}
            >
              <View style={[styles.avatar, { backgroundColor: theme.colors.purple }]}>
                <Text style={styles.avatarLetter}>{displayName.charAt(0).toUpperCase()}</Text>
              </View>
              <Text style={[styles.composerText, { color: theme.colors.textSecondary }]}>
                ماذا يدور في خاطرك؟
              </Text>
              <Ionicons name="pencil" size={18} color={theme.colors.purpleSecondary} />
            </TouchableOpacity>
          </>
        }
        renderItem={({ item }) => (
          <View style={[styles.post, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.postBody, { color: theme.colors.text }]}>{item.body ?? ''}</Text>
            <Text style={[styles.postMeta, { color: theme.colors.textSecondary }]}>
              {new Date(item.created_at).toLocaleString('ar-EG')}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          loadError ? (
            <EmptyState
              title="تعذّر تحميل المنشورات"
              message={`الخطأ: ${loadError}`}
              actionLabel="إعادة المحاولة"
              onAction={() => void loadPosts()}
            />
          ) : (
            <EmptyState
              title="لا توجد منشورات بعد"
              message="كن أول من ينشر في DARKLINK — اضغط على زر + أو على صندوق الإنشاء."
              actionLabel="اكتب منشوراً"
              onAction={() => router.push('/compose')}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  wordmark: { fontSize: 22, fontWeight: '800', letterSpacing: 3 },
  storiesRow: { paddingHorizontal: 12, paddingVertical: 12 },
  storySlot: { alignItems: 'center', marginEnd: 12, width: 64 },
  addStory: {
    alignItems: 'center',
    borderRadius: 32,
    borderWidth: 2,
    borderStyle: 'dashed',
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  storyName: { fontSize: 11, marginTop: 4 },
  storiesEmpty: {
    alignSelf: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  composer: {
    alignItems: 'center',
    borderRadius: 14,
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 12,
  },
  avatar: {
    alignItems: 'center',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  avatarLetter: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  composerText: { flex: 1, fontSize: 15 },
  post: { borderRadius: 14, marginHorizontal: 12, marginBottom: 12, padding: 14 },
  postBody: { fontSize: 15, lineHeight: 22 },
  postMeta: { fontSize: 12, marginTop: 8 },
});
