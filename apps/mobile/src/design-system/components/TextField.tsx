import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { useTheme } from '../theme';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
  readonly label: string;
  readonly errorText?: string | null;
  readonly helperText?: string | null;
  readonly disabled?: boolean;
}

/**
 * Accessible SoulMate text input primitive (MOB-006).
 *
 * Uses WCAG >= 3.0:1 resting/focused borders, assertive error announcements,
 * >= 48 dp touch height, and preserves Android 200% font scaling.
 */
export function TextField({
  label,
  errorText,
  helperText,
  disabled = false,
  accessibilityLabel,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();
  const [focused, setFocused] = useState(false);

  const hasError = typeof errorText === 'string' && errorText.trim() !== '';

  const borderColor = hasError
    ? colors.status.dangerText
    : focused
      ? colors.input.focusRing
      : colors.input.border;

  const backgroundColor = disabled ? colors.surface.disabled : colors.surface.elevated;
  const textColor = disabled ? colors.text.disabled : colors.text.primary;

  return (
    <View style={[styles.wrapper, { gap: layout.spacing.xs }]}>
      <Text
        style={[
          typography.label,
          { color: hasError ? colors.status.dangerText : colors.text.muted },
        ]}
      >
        {label}
      </Text>
      <TextInput
        {...rest}
        editable={!disabled}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled }}
        placeholderTextColor={colors.text.muted}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          typography.body,
          styles.input,
          {
            backgroundColor,
            borderColor,
            borderWidth: focused || hasError ? 2 : 1,
            borderRadius: layout.radii.card,
            color: textColor,
            minHeight: layout.minTouchTargetDp,
            paddingHorizontal: layout.spacing.lg,
            paddingVertical: layout.spacing.md,
          },
        ]}
      />
      {hasError ? (
        <Text
          accessibilityRole="alert"
          style={[typography.caption, { color: colors.status.dangerText }]}
        >
          {errorText}
        </Text>
      ) : helperText ? (
        <Text style={[typography.caption, { color: colors.text.muted }]}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  input: {
    width: '100%',
  },
});
