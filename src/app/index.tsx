// DARKLINK v2 — نقطة الدخول: بوابة المصادقة في _layout تتولى التوجيه،
// هذه الشاشة مجرد حالة تحميل أثناء قراءة الجلسة.
import { LoadingScreen } from '../components/ui';

export default function Index() {
  return <LoadingScreen />;
}
