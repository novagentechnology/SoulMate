import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, type ColorSchemeName, useColorScheme } from 'react-native';

import {
  COLOR_THEMES,
  LAYOUT,
  type LayoutTokens,
  type ResolvedThemeMode,
  type SemanticColors,
  type ThemePreference,
  TYPOGRAPHY,
  type TypographyScale,
} from '../tokens';

export interface ThemeContextValue {
  readonly preference: ThemePreference;
  readonly mode: ResolvedThemeMode;
  readonly isDark: boolean;
  readonly colors: SemanticColors;
  readonly typography: TypographyScale;
  readonly layout: LayoutTokens;
  readonly reduceMotion: boolean;
  readonly setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Pure theme mode resolver. Defaults unspecified OS color scheme to `'dark'`
 * to preserve SoulMate's calm dark-first candidate presentation.
 */
export function resolveThemeMode(
  preference: ThemePreference,
  systemColorScheme: ColorSchemeName | null | undefined
): ResolvedThemeMode {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return systemColorScheme === 'light' ? 'light' : 'dark';
}

export interface ThemeProviderProps {
  readonly children: React.ReactNode;
  readonly initialPreference?: ThemePreference;
}

/**
 * SoulMate design-system ThemeProvider.
 *
 * Manages `'system' | 'light' | 'dark'` theme preference, exposes WCAG-verified
 * semantic colors/typography/layout tokens, and tracks Android/iOS reduced-motion
 * accessibility preferences.
 */
export function ThemeProvider({
  children,
  initialPreference = 'system',
}: ThemeProviderProps): React.JSX.Element {
  const systemColorScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);
  const [reduceMotion, setReduceMotion] = useState<boolean>(false);

  useEffect(() => {
    let active = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) {
          setReduceMotion(Boolean(enabled));
        }
      })
      .catch(() => {
        // Leave reduceMotion at default false if platform query is unavailable.
      });

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      if (active) {
        setReduceMotion(Boolean(enabled));
      }
    });

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
  }, []);

  const mode = resolveThemeMode(preference, systemColorScheme);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      mode,
      isDark: mode === 'dark',
      colors: COLOR_THEMES[mode],
      typography: TYPOGRAPHY,
      layout: LAYOUT,
      reduceMotion,
      setPreference,
    }),
    [mode, preference, reduceMotion, setPreference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Reads the active SoulMate theme tokens. Fails fast if called outside `ThemeProvider`.
 */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context === null) {
    throw new Error('useTheme() must be used within a <ThemeProvider>.');
  }
  return context;
}
