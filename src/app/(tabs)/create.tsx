// هذه الشاشة لا تُعرض أبداً: زر + في الشريط يفتح الـ Bottom Sheet
// بدلاً من التنقّل إليها. الملف موجود فقط لأن التبويب مسجّل في الـ Tabs.
import { useEffect } from 'react';
import { router } from 'expo-router';
import { LoadingScreen } from '../../components/ui';

export default function CreateTabPlaceholder() {
  useEffect(() => {
    router.replace('/(tabs)');
  }, []);
  return <LoadingScreen />;
}
