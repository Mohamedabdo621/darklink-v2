// DARKLINK v2 — المجتمعات (المرحلة 4): لا مجتمعات بعد — حالة فارغة صادقة.
import { StyleSheet, View } from 'react-native';
import { EmptyState, ScreenHeader } from '../../components/ui';
import { useTheme } from '../../theme';

export default function CommunitiesScreen() {
  const { theme } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScreenHeader title="المجتمعات" />
      <EmptyState
        title="لا توجد مجتمعات بعد"
        message="المجتمعات تأتي في المرحلة 4 — إنشاء المجتمعات والانضمام إليها وتصفحها."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
