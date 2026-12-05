// DARKLINK v2 — الرسائل (المرحلة 5): لا محادثات بعد — حالة فارغة صادقة.
import { StyleSheet, View } from 'react-native';
import { EmptyState, ScreenHeader } from '../../components/ui';
import { useTheme } from '../../theme';

export default function MessagesScreen() {
  const { theme } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScreenHeader title="الرسائل" />
      <EmptyState
        title="لا توجد محادثات بعد"
        message="الرسائل تأتي في المرحلة 5 — محادثات 1:1 ورسائل صوتية وتحديث فوري."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
