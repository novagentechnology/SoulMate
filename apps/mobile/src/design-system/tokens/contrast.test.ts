import {
  buildSemanticContrastMatrix,
  contrastRatio,
  DARK_COLORS,
  LIGHT_COLORS,
  MAX_CHROME_FONT_SCALE,
  MAX_SUPPORTED_FONT_SCALE,
  MIN_CONTRAST_AA_NORMAL,
  MIN_TOUCH_TARGET_DP,
  MOTION_DURATION_MS,
  relativeLuminance,
  SPACING,
  TYPOGRAPHY,
} from './index';

describe('WCAG 2.1 contrast calculation & semantic token matrix', () => {
  it('computes known W3C luminance and contrast anchor ratios accurately', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 2);

    // Verified anchors from docs/remediation/task-0005a-sathurjan/ACCESSIBILITY-VALIDATION.md
    expect(contrastRatio('#FFFFFF', '#6D28D9')).toBeCloseTo(7.1, 1);
    expect(contrastRatio('#E9D5FF', '#6D28D9')).toBeCloseTo(5.22, 1);
    expect(contrastRatio('#A78BFA', '#0D1020')).toBeCloseTo(6.94, 1);
    expect(contrastRatio('#FFFFFF', '#DC2626')).toBeCloseTo(4.83, 1);
  });

  it('rejects malformed hex colors instead of silently returning NaN', () => {
    expect(() => relativeLuminance('#FFF')).toThrow(/6-digit hex/);
    expect(() => relativeLuminance('violet')).toThrow(/6-digit hex/);
  });

  it('passes 100% of LIGHT_COLORS semantic pairs against WCAG 2.1 thresholds', () => {
    const matrix = buildSemanticContrastMatrix(LIGHT_COLORS);
    expect(matrix.length).toBeGreaterThanOrEqual(20);

    for (const pair of matrix) {
      const ratio = contrastRatio(pair.foreground, pair.background);
      expect({ id: pair.id, ratio: Number(ratio.toFixed(2)), min: pair.minRatio }).toEqual(
        expect.objectContaining({
          id: pair.id,
          min: pair.minRatio,
        })
      );
      expect(ratio).toBeGreaterThanOrEqual(pair.minRatio);
    }
  });

  it('passes 100% of DARK_COLORS semantic pairs against WCAG 2.1 thresholds', () => {
    const matrix = buildSemanticContrastMatrix(DARK_COLORS);
    expect(matrix.length).toBeGreaterThanOrEqual(20);

    for (const pair of matrix) {
      const ratio = contrastRatio(pair.foreground, pair.background);
      expect(ratio).toBeGreaterThanOrEqual(pair.minRatio);
    }
  });

  it('confirms prohibited brand-accent text combinations fail AA normal text (negative guard)', () => {
    // Non-text accents (#8B5CF6, #6366F1) must never be used for normal text or white-text fills.
    expect(contrastRatio('#FFFFFF', '#8B5CF6')).toBeLessThan(MIN_CONTRAST_AA_NORMAL);
    expect(contrastRatio('#FFFFFF', '#6366F1')).toBeLessThan(MIN_CONTRAST_AA_NORMAL);
    expect(contrastRatio('#8B5CF6', DARK_COLORS.surface.elevated)).toBeLessThan(
      MIN_CONTRAST_AA_NORMAL
    );
    expect(contrastRatio('#6366F1', DARK_COLORS.surface.elevated)).toBeLessThan(
      MIN_CONTRAST_AA_NORMAL
    );

    // Light primary text (#6D28D9) must not be used on dark surfaces; dark (#A78BFA) not on light.
    expect(contrastRatio('#6D28D9', DARK_COLORS.surface.canvas)).toBeLessThan(
      MIN_CONTRAST_AA_NORMAL
    );
    expect(contrastRatio('#A78BFA', LIGHT_COLORS.surface.canvas)).toBeLessThan(
      MIN_CONTRAST_AA_NORMAL
    );
  });

  it('enforces 4 dp spacing grid, 48 dp touch targets, 200% font scale, and motion bounds', () => {
    for (const value of Object.values(SPACING)) {
      expect(value % 4).toBe(0);
    }
    expect(MIN_TOUCH_TARGET_DP).toBeGreaterThanOrEqual(48);
    expect(MAX_SUPPORTED_FONT_SCALE).toBe(2.0);
    expect(MAX_CHROME_FONT_SCALE).toBe(2.0);
    expect(TYPOGRAPHY.tabular.fontVariant).toContain('tabular-nums');

    expect(MOTION_DURATION_MS.fast).toBeGreaterThanOrEqual(150);
    expect(MOTION_DURATION_MS.slow).toBeLessThanOrEqual(220);
  });
});
