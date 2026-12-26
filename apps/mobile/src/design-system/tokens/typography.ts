import type { TextStyle } from 'react-native';

/**
 * SoulMate typography scale matching docs/UI-UX-DESIGN-SYSTEM.md §2.2.
 * Uses system sans-serif fallback until approved custom fonts are bundled.
 *
 * All content text scales freely up to 200% Android system font size.
 * `MAX_CHROME_FONT_SCALE` applies only to fixed bottom-tab chrome.
 */
export const MAX_SUPPORTED_FONT_SCALE = 2.0;
export const MAX_CHROME_FONT_SCALE = 2.0;

export interface TypographyScale {
  readonly display: TextStyle;
  readonly h1: TextStyle;
  readonly h2: TextStyle;
  readonly body: TextStyle;
  readonly bodyStrong: TextStyle;
  readonly caption: TextStyle;
  readonly label: TextStyle;
  readonly tabular: TextStyle;
}

export const TYPOGRAPHY: TypographyScale = {
  display: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
  },
  h1: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  h2: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
} as const;
