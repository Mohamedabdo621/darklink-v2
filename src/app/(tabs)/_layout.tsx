// DARKLINK v2 — الشريط السفلي الخماسي: الرئيسية / المجتمعات / + / الرسائل / حسابي.
// زر + في المنتصف يفتح Bottom Sheet — لا ينتقل لشاشة وهمية.
// الستوري والفيديو مرحلة 2: الخيار يعرض رسالة صادقة ولا يربط لشاشة غير موجودة.
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from '../../lib/dialog';
import { useTheme } from '../../theme';

function CreateSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { theme } = useTheme();

  function openCompose() {
    onClose();
    router.push('/compose');
  }

  function comingSoon(what: string) {
    appAlert(what, 'هذه الميزة تأتي في المرحلة 2 — إنشاء المنشورات النصية متاح الآن.');
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose}>
        <View style={[styles.sheet, { backgroundColor: theme.colors.surface }]}>
          <View style={[styles.sheetHandle, { backgroundColor: theme.colors.divider }]} />
          <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>إنشاء</Text>

          <TouchableOpacity style={styles.sheetOption} onPress={openCompose}>
            <Ionicons name="document-text-outline" size={24} color={theme.colors.purpleSecondary} />
            <Text style={[styles.sheetOptionText, { color: theme.colors.text }]}>منشور نصي</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sheetOption} onPress={() => comingSoon('الستوري')}>
            <Ionicons name="aperture-outline" size={24} color={theme.colors.textSecondary} />
            <Text style={[styles.sheetOptionText, { color: theme.colors.textSecondary }]}>
              ستوري — المرحلة 2
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sheetOption} onPress={() => comingSoon('الفيديو')}>
            <Ionicons name="videocam-outline" size={24} color={theme.colors.textSecondary} />
            <Text style={[styles.sheetOptionText, { color: theme.colors.textSecondary }]}>
              منشور فيديو — المرحلة 2
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.sheetCancel, { marginTop: 8 }]} onPress={onClose}>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 16 }}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </Pressable>
    </Modal>
  );
}

export default function TabsLayout() {
  const { theme } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.colors.purpleSecondary,
          tabBarInactiveTintColor: theme.colors.textSecondary,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.divider,
            height: 64,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarLabelStyle: { fontSize: 11 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'الرئيسية',
            tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="communities"
          options={{
            title: 'المجتمعات',
            tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="create"
          options={{
            title: '',
            tabBarIcon: () => (
              <View style={[styles.plusButton, { backgroundColor: theme.colors.purple }]}>
                <Ionicons name="add" size={30} color="#FFFFFF" />
              </View>
            ),
            tabBarButton: ({ style }) => (
              <TouchableOpacity
                onPress={() => setSheetOpen(true)}
                style={[style, styles.plusTab]}
                accessibilityRole="button"
                accessibilityLabel="إنشاء"
              >
                <View style={[styles.plusButton, { backgroundColor: theme.colors.purple }]}>
                  <Ionicons name="add" size={30} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            ),
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: 'الرسائل',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="chatbubbles-outline" size={size} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'حسابي',
            tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color as string} />,
          }}
        />
      </Tabs>
      <CreateSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  plusButton: {
    alignItems: 'center',
    borderRadius: 28,
    height: 56,
    justifyContent: 'center',
    marginTop: -18,
    width: 56,
  },
  plusTab: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 32,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  sheetHandle: {
    alignSelf: 'center',
    borderRadius: 3,
    height: 5,
    width: 44,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginVertical: 16,
    textAlign: 'center',
  },
  sheetOption: {
    alignItems: 'center',
    flexDirection: 'row-reverse',
    gap: 14,
    paddingVertical: 14,
  },
  sheetOptionText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sheetCancel: {
    alignItems: 'center',
    paddingVertical: 12,
  },
});
