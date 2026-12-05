// DARKLINK v2 — Theme provider (dark افتراضي، يُحفظ اختيار المستخدم).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { darkTheme, lightTheme, ThemeContext, type Theme } from '../theme';

const STORAGE_KEY = 'darklink-v2:theme-mode';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') setModeState(saved);
      })
      .catch(() => {
        // التخزين فشل — نبقى على الداكن الافتراضي
      });
  }, []);

  const setMode = useCallback((next: 'dark' | 'light') => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const theme: Theme = mode === 'dark' ? darkTheme : lightTheme;

  const value = useMemo(
    () => ({ theme, mode, toggleMode, setMode }),
    [theme, mode, toggleMode, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
