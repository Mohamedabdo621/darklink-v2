// DARKLINK v2 — كل النوافذ المنبثقة (Dialogs) تمر من هنا فقط.
// (نمط مجرّب من التطبيق القديم: لا Alert.alert مباشر في الشاشات.)
import { Alert, type AlertButton } from 'react-native';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

function toAlertButtons(buttons?: DialogButton[]): AlertButton[] | undefined {
  if (!buttons || buttons.length === 0) return undefined;
  return buttons.map((b) => ({
    text: b.text,
    style: b.style,
    onPress: b.onPress,
  }));
}

/** نافذة رسالة بسيطة (عنوان + نص + أزرار). */
export function appAlert(title: string, message?: string, buttons?: DialogButton[]): void {
  Alert.alert(title, message, toAlertButtons(buttons));
}

/** نافذة تأكيد: زر إلغاء + زر تأكيد (مدمّر اختيارياً). */
export function appConfirm(
  title: string,
  message: string,
  confirmText: string,
  onConfirm: () => void,
  opts?: { cancelText?: string; destructive?: boolean },
): void {
  Alert.alert(title, message, [
    { text: opts?.cancelText ?? 'إلغاء', style: 'cancel' },
    {
      text: confirmText,
      style: opts?.destructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
}

/** رسالة خطأ من Supabase/الشبكة بنص واضح للمستخدم. */
export function appError(message: string, title = 'حدث خطأ'): void {
  Alert.alert(title, message, [{ text: 'حسناً' }]);
}
