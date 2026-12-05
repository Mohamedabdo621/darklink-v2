// DARKLINK v2 — Design Tokens (خطة التأسيس §6 — حرفياً من المواصفة)
// Dark هو الافتراضي. البنفسجي لون الهوية؛ بلا تدرجات مبالغة.
import { createContext, useContext } from 'react';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceSecondary: string;
  purple: string;
  purpleSecondary: string;
  purpleGlow: string;
  text: string;
  textSecondary: string;
  divider: string;
}

export interface Theme {
  mode: 'dark' | 'light';
  colors: ThemeColors;
}

export const darkTheme: Theme = {
  mode: 'dark',
  colors: {
    background: '#080711',
    surface: '#11101B',
    surfaceSecondary: '#191726',
    purple: '#7C3AED',
    purpleSecondary: '#A855F7',
    purpleGlow: '#C084FC',
    text: '#FFFFFF',
    textSecondary: '#A6A2B3',
    divider: '#292536',
  },
};

export const lightTheme: Theme = {
  mode: 'light',
  colors: {
    background: '#FAFAFC',
    surface: '#FFFFFF',
    surfaceSecondary: '#F1EFF7',
    purple: '#7136D9',
    purpleSecondary: '#A855F7',
    purpleGlow: '#C084FC',
    text: '#15131D',
    textSecondary: '#777383',
    divider: '#E8E5EF',
  },
};

export interface ThemeContextValue {
  theme: Theme;
  mode: 'dark' | 'light';
  toggleMode: () => void;
  setMode: (mode: 'dark' | 'light') => void;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: darkTheme,
  mode: 'dark',
  toggleMode: () => {},
  setMode: () => {},
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
