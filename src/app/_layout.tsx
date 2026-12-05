// DARKLINK v2 — الجذر: المزودات (Theme/Auth) + Splash + بوابة المصادقة.
// العربية RTL افتراضياً (الخطة §6).
import { I18nManager } from 'react-native';
import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as Linking from 'expo-linking';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { ThemeProvider } from '../lib/ThemeProvider';
import { useTheme } from '../theme';
import { LoadingScreen } from '../components/ui';

if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

void SplashScreen.preventAutoHideAsync();

function AuthGate() {
  const { session, onboarded, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inAuth = segments[0] === '(auth)';
    const inOnboarding = segments[0] === 'onboarding';
    if (!session && !inAuth) {
      router.replace('/(auth)/login');
    } else if (session && !onboarded && !inOnboarding) {
      router.replace('/onboarding');
    } else if (session && onboarded && (inAuth || inOnboarding)) {
      router.replace('/(tabs)');
    }
  }, [session, onboarded, loading, segments, router]);

  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return <LoadingScreen label="جارٍ تحميل DARKLINK…" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}

// روابط البريد (تأكيد تسجيل / استعادة كلمة مرور) تصل بـ ?code= في نص
// العنوان (PKCE) — نبدّل الكود بجلسة فور وصول الرابط، وإلا يصل
// المستخدم إلى reset-password بلا جلسة صالحة.
function AuthLinkHandler() {
  useEffect(() => {
    async function handleUrl(url: string) {
      const parsed = Linking.parse(url);
      const code = parsed.queryParams?.code;
      if (typeof code === 'string' && code.length > 0) {
        await supabase.auth.exchangeCodeForSession(code).catch(() => {});
      }
    }
    Linking.getInitialURL().then((url) => {
      if (url) void handleUrl(url);
    });
    const sub = Linking.addEventListener('url', ({ url }) => void handleUrl(url));
    return () => sub.remove();
  }, []);
  return null;
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ThemedStatusBar />
        <AuthLinkHandler />
        <AuthGate />
      </AuthProvider>
    </ThemeProvider>
  );
}
