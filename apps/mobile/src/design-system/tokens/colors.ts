export type ResolvedThemeMode = 'light' | 'dark';
export type ThemePreference = 'system' | ResolvedThemeMode;

/**
 * SoulMate semantic color contract (provisional candidate brand palette pending
 * founder sign-off). Surface-fill tokens are strictly separated from
 * foreground-text tokens so every normal-text pair satisfies WCAG 2.1 AA
 * (>= 4.5:1) and every non-text UI indicator satisfies >= 3.0:1.
 *
 * Non-text brand accents (`#8B5CF6`, `#6366F1`) must NEVER be used for normal
 * body text or white-text button/bubble fills.
 */
export interface SemanticColors {
  readonly brand: {
    readonly primaryFill: string;
    readonly primaryText: string;
    readonly secondaryFill: string;
    readonly secondaryText: string;
    /** Non-text UI only (>= 3.0:1): focus rings, borders, brand emblem. */
    readonly accentNonText: string;
    /** Non-text UI only (>= 3.0:1): secondary focus/border accent. */
    readonly secondaryAccentNonText: string;
  };
  readonly surface: {
    readonly canvas: string;
    readonly elevated: string;
    readonly selected: string;
    readonly disabled: string;
  };
  readonly text: {
    readonly primary: string;
    readonly muted: string;
    readonly onPrimaryFill: string;
    readonly onPrimaryMuted: string;
    readonly onSecondaryFill: string;
    readonly onDangerFill: string;
    readonly onSelected: string;
    readonly disabled: string;
  };
  readonly input: {
    readonly border: string;
    readonly focusRing: string;
  };
  readonly border: {
    /** Decorative hairlines/separators only (not required for control recognition). */
    readonly subtle: string;
  };
  readonly status: {
    readonly successText: string;
    readonly warningText: string;
    readonly dangerText: string;
    readonly dangerFill: string;
  };
}

export const LIGHT_COLORS: SemanticColors = {
  brand: {
    primaryFill: '#6D28D9',
    primaryText: '#6D28D9',
    secondaryFill: '#4F46E5',
    secondaryText: '#4F46E5',
    accentNonText: '#6D28D9',
    secondaryAccentNonText: '#6366F1',
  },
  surface: {
    canvas: '#F8FAFC',
    elevated: '#FFFFFF',
    selected: '#EDE9FE',
    disabled: '#E2E8F0',
  },
  text: {
    primary: '#0F172A',
    muted: '#475569',
    onPrimaryFill: '#FFFFFF',
    onPrimaryMuted: '#E9D5FF',
    onSecondaryFill: '#FFFFFF',
    onDangerFill: '#FFFFFF',
    onSelected: '#4C1D95',
    disabled: '#64748B',
  },
  input: {
    border: '#64748B',
    focusRing: '#6D28D9',
  },
  border: {
    subtle: '#CBD5E1',
  },
  status: {
    successText: '#15803D',
    warningText: '#B45309',
    dangerText: '#B91C1C',
    dangerFill: '#DC2626',
  },
} as const;

export const DARK_COLORS: SemanticColors = {
  brand: {
    primaryFill: '#6D28D9',
    primaryText: '#A78BFA',
    secondaryFill: '#4F46E5',
    secondaryText: '#818CF8',
    accentNonText: '#8B5CF6',
    secondaryAccentNonText: '#6366F1',
  },
  surface: {
    canvas: '#0D1020',
    elevated: '#161B30',
    selected: '#2E1F5E',
    disabled: '#1E293B',
  },
  text: {
    primary: '#F8FAFC',
    muted: '#94A3B8',
    onPrimaryFill: '#FFFFFF',
    onPrimaryMuted: '#E9D5FF',
    onSecondaryFill: '#FFFFFF',
    onDangerFill: '#FFFFFF',
    onSelected: '#EDE9FE',
    disabled: '#94A3B8',
  },
  input: {
    border: '#64748B',
    focusRing: '#8B5CF6',
  },
  border: {
    subtle: '#334155',
  },
  status: {
    successText: '#4ADE80',
    warningText: '#FBBF24',
    dangerText: '#F87171',
    dangerFill: '#DC2626',
  },
} as const;

export const COLOR_THEMES: Record<ResolvedThemeMode, SemanticColors> = {
  light: LIGHT_COLORS,
  dark: DARK_COLORS,
} as const;
