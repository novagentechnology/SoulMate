/**
 * SoulMate 4 dp spacing grid, radii, touch-target, and motion tokens
 * per docs/UI-UX-DESIGN-SYSTEM.md §2.2 and NFR-015.
 */
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const SCREEN_HORIZONTAL_MARGIN = SPACING.lg;

/** Minimum accessible interactive target size (dp) per Android/NFR-015. */
export const MIN_TOUCH_TARGET_DP = 48;

export const RADII = {
  bubbleTail: 6,
  card: 16,
  bubble: 18,
  pill: 24,
  full: 9999,
} as const;

export const MOTION_DURATION_MS = {
  fast: 150,
  normal: 180,
  slow: 220,
} as const;

export interface LayoutTokens {
  readonly spacing: typeof SPACING;
  readonly screenHorizontalMargin: number;
  readonly minTouchTargetDp: number;
  readonly radii: typeof RADII;
  readonly motionDurationMs: typeof MOTION_DURATION_MS;
}

export const LAYOUT: LayoutTokens = {
  spacing: SPACING,
  screenHorizontalMargin: SCREEN_HORIZONTAL_MARGIN,
  minTouchTargetDp: MIN_TOUCH_TARGET_DP,
  radii: RADII,
  motionDurationMs: MOTION_DURATION_MS,
} as const;
