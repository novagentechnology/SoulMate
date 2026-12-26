import React, { useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps {
  readonly label: string;
  readonly onPress: (event?: GestureResponderEvent) => void | Promise<unknown>;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  /** Minimum cooldown window (ms) preventing accidental double taps. Default: 300 ms. */
  readonly tapGuardMs?: number;
  readonly style?: ViewStyle;
  readonly testID?: string;
}

/**
 * Accessible SoulMate button primitive (MOB-006).
 *
 * Guarantees >= 48 dp touch target, WCAG AA foreground/background contrast,
 * consistent disabled/busy semantics, and rapid duplicate-tap suppression.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  accessibilityHint,
  tapGuardMs = 300,
  style,
  testID,
}: ButtonProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();
  const lastPressTimeRef = useRef<number>(0);

  const isInactive = disabled || loading;

  const handlePress = useCallback(
    (event: GestureResponderEvent) => {
      if (isInactive) {
        return;
      }
      const now = Date.now();
      if (tapGuardMs > 0 && now - lastPressTimeRef.current < tapGuardMs) {
        return;
      }
      lastPressTimeRef.current = now;
      void onPress(event);
    },
    [isInactive, onPress, tapGuardMs]
  );

  let backgroundColor: string = colors.brand.primaryFill;
  let textColor: string = colors.text.onPrimaryFill;
  let borderColor: string | undefined;

  if (variant === 'secondary') {
    backgroundColor = colors.brand.secondaryFill;
    textColor = colors.text.onSecondaryFill;
  } else if (variant === 'danger') {
    backgroundColor = colors.status.dangerFill;
    textColor = colors.text.onDangerFill;
  } else if (variant === 'ghost') {
    backgroundColor = 'transparent';
    textColor = colors.brand.primaryText;
    borderColor = colors.input.border;
  }

  if (disabled && !loading) {
    backgroundColor = colors.surface.disabled;
    textColor = colors.text.disabled;
    borderColor = undefined;
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      disabled={isInactive}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor,
          borderColor: borderColor ?? 'transparent',
          borderWidth: borderColor ? 1 : 0,
          borderRadius: layout.radii.pill,
          minHeight: layout.minTouchTargetDp,
          paddingHorizontal: layout.spacing.xl,
          paddingVertical: layout.spacing.md,
          opacity: pressed && !isInactive ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          testID={testID ? `${testID}-spinner` : undefined}
          size="small"
          color={textColor}
          style={styles.spinner}
        />
      ) : null}
      <Text style={[typography.bodyStrong, styles.label, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    marginRight: 8,
  },
  label: {
    textAlign: 'center',
  },
});
