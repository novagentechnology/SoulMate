import type { SemanticColors } from './colors';

export const MIN_CONTRAST_AA_NORMAL = 4.5;
export const MIN_CONTRAST_UI_COMPONENT = 3.0;

export interface ContrastPair {
  readonly id: string;
  readonly foreground: string;
  readonly background: string;
  readonly minRatio: number;
  readonly category: 'normal-text' | 'non-text-ui' | 'disabled';
}

function parseHexColor(hex: string): readonly [number, number, number] {
  const normalized = hex.trim();
  const match = /^#([0-9a-fA-F]{6})$/.exec(normalized);
  if (!match || !match[1]) {
    throw new Error(`Expected 6-digit hex color (e.g. "#6D28D9"), received "${hex}".`);
  }
  const value = match[1];
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return [r, g, b] as const;
}

function channelToLinear(channel: number): number {
  const sRgb = channel / 255;
  return sRgb <= 0.03928 ? sRgb / 12.92 : Math.pow((sRgb + 0.055) / 1.055, 2.4);
}

/**
 * W3C WCAG 2.1 relative luminance for a 6-digit sRGB hex color.
 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexColor(hex);
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/**
 * W3C WCAG 2.1 contrast ratio between two 6-digit sRGB hex colors (1.0 .. 21.0).
 */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const lumA = relativeLuminance(foregroundHex);
  const lumB = relativeLuminance(backgroundHex);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Builds the authoritative semantic foreground/background matrix for a theme
 * covering primary/secondary actions, body/muted text, outgoing/incoming chat
 * bubbles, timestamps, links, status states, disabled controls, selected rows,
 * input borders, focus rings, and non-text brand accents.
 */
export function buildSemanticContrastMatrix(colors: SemanticColors): readonly ContrastPair[] {
  return [
    // Primary & secondary actions (fills with on-fill text)
    {
      id: 'brand.onPrimaryFill-on-primaryFill',
      foreground: colors.text.onPrimaryFill,
      background: colors.brand.primaryFill,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'brand.onPrimaryMuted-on-primaryFill',
      foreground: colors.text.onPrimaryMuted,
      background: colors.brand.primaryFill,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'brand.onSecondaryFill-on-secondaryFill',
      foreground: colors.text.onSecondaryFill,
      background: colors.brand.secondaryFill,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    // Links & interactive brand text
    {
      id: 'brand.primaryText-on-canvas',
      foreground: colors.brand.primaryText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'brand.primaryText-on-elevated',
      foreground: colors.brand.primaryText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'brand.secondaryText-on-canvas',
      foreground: colors.brand.secondaryText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'brand.secondaryText-on-elevated',
      foreground: colors.brand.secondaryText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    // Primary & muted text (also incoming bubble text & timestamps)
    {
      id: 'text.primary-on-canvas',
      foreground: colors.text.primary,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'text.primary-on-elevated',
      foreground: colors.text.primary,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'text.muted-on-canvas',
      foreground: colors.text.muted,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'text.muted-on-elevated',
      foreground: colors.text.muted,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    // Selected state
    {
      id: 'text.onSelected-on-selected',
      foreground: colors.text.onSelected,
      background: colors.surface.selected,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    // Disabled state (WCAG exempts inactive UI; SoulMate still tracks >= 3.0:1 legibility)
    {
      id: 'text.disabled-on-disabled',
      foreground: colors.text.disabled,
      background: colors.surface.disabled,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'disabled',
    },
    // Status foregrounds on canvas & elevated surfaces
    {
      id: 'status.successText-on-canvas',
      foreground: colors.status.successText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'status.successText-on-elevated',
      foreground: colors.status.successText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'status.warningText-on-canvas',
      foreground: colors.status.warningText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'status.warningText-on-elevated',
      foreground: colors.status.warningText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'status.dangerText-on-canvas',
      foreground: colors.status.dangerText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    {
      id: 'status.dangerText-on-elevated',
      foreground: colors.status.dangerText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    // Destructive CTA & call hangup button
    {
      id: 'text.onDangerFill-on-dangerFill',
      foreground: colors.text.onDangerFill,
      background: colors.status.dangerFill,
      minRatio: MIN_CONTRAST_AA_NORMAL,
      category: 'normal-text',
    },
    // Non-text UI controls & focus indicators (>= 3.0:1)
    {
      id: 'input.border-on-elevated',
      foreground: colors.input.border,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'non-text-ui',
    },
    {
      id: 'input.focusRing-on-elevated',
      foreground: colors.input.focusRing,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'non-text-ui',
    },
    {
      id: 'brand.accentNonText-on-canvas',
      foreground: colors.brand.accentNonText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'non-text-ui',
    },
    {
      id: 'brand.accentNonText-on-elevated',
      foreground: colors.brand.accentNonText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'non-text-ui',
    },
    {
      id: 'brand.secondaryAccentNonText-on-canvas',
      foreground: colors.brand.secondaryAccentNonText,
      background: colors.surface.canvas,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'non-text-ui',
    },
    {
      id: 'brand.secondaryAccentNonText-on-elevated',
      foreground: colors.brand.secondaryAccentNonText,
      background: colors.surface.elevated,
      minRatio: MIN_CONTRAST_UI_COMPONENT,
      category: 'non-text-ui',
    },
  ];
}
