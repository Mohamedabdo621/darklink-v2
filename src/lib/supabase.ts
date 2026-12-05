// DARKLINK v2 — Supabase client (مشروع darklink-v2 الجديد فقط).
// القيم من app.json > extra فقط — لا process.env (تسربت قيم مشروع آخر
// مرة من متغيرات بيئة EAS، فأُلغي هذا المسار نهائياً — درس 2026-11-24).
// المفتاح هنا publishable/anon العام فقط — service_role لا يدخل التطبيق أبداً.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createClient } from '@supabase/supabase-js';

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

export const SUPABASE_URL = extra.supabaseUrl ?? '';
export const SUPABASE_ANON_KEY = extra.supabaseAnonKey ?? '';

export const isSupabaseConfigured = SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;

// طبقة تخزين آمنة: لو فشل AsyncStorage لأي سبب، نرجع لذاكرة مؤقتة بدل
// ما تفشل كل عمليات المصادقة بصمت (نمط مجرّب من التطبيق القديم).
const memoryStore = new Map<string, string>();
const safeStorage = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      const v = await AsyncStorage.getItem(key);
      return v ?? memoryStore.get(key) ?? null;
    } catch {
      return memoryStore.get(key) ?? null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    memoryStore.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // النسخة في الذاكرة تكفي لعمر الجلسة
    }
  },
  removeItem: async (key: string): Promise<void> => {
    memoryStore.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // تجاهل
    }
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: safeStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
