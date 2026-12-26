import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';
import { Button } from './Button';

export interface ConfirmDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly destructive?: boolean;
  readonly loading?: boolean;
  readonly onConfirm: () => void | Promise<unknown>;
  readonly onCancel: () => void;
  readonly testID?: string;
}

/**
 * Accessible confirmation dialog modal (MOB-006).
 *
 * Uses `accessibilityViewIsModal` so screen-reader focus stays inside the dialog,
 * enforces explicit Cancel / Confirm buttons (>= 48 dp), and suppresses Android
 * hardware back-dismiss while a destructive action is in flight (`loading=true`).
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  testID,
}: ConfirmDialogProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) {
          onCancel();
        }
      }}
    >
      <View style={styles.backdrop}>
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: colors.surface.elevated,
              borderColor: colors.border.subtle,
              borderRadius: layout.radii.card,
              padding: layout.spacing.xl,
              gap: layout.spacing.md,
            },
          ]}
        >
          <Text accessibilityRole="header" style={[typography.h2, { color: colors.text.primary }]}>
            {title}
          </Text>
          <Text style={[typography.body, { color: colors.text.muted }]}>{message}</Text>
          <View style={[styles.actions, { gap: layout.spacing.sm }]}>
            <Button
              variant="ghost"
              label={cancelLabel}
              disabled={loading}
              onPress={onCancel}
              testID={testID ? `${testID}-cancel` : undefined}
              style={styles.actionButton}
            />
            <Button
              variant={destructive ? 'danger' : 'primary'}
              label={confirmLabel}
              loading={loading}
              onPress={onConfirm}
              testID={testID ? `${testID}-confirm` : undefined}
              style={styles.actionButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 16, 32, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
  actionButton: {
    flexGrow: 1,
  },
});
