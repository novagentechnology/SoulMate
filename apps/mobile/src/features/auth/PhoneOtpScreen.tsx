import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { isApiError, type OtpRequestResponse } from '../../core/api';
import {
  Button,
  ErrorBanner,
  OfflineBanner,
  ScreenContainer,
  TextField,
  useTheme,
} from '../../design-system';
import {
  DEFAULT_RESEND_SECONDS,
  formatCountdown,
  isCompleteOtp,
  maskPhoneForDisplay,
  normalizePhoneToE164,
  OTP_LENGTH,
  sanitizeOtpInput,
} from './phoneOtpValidation';

export type PhoneOtpStep = 'PHONE' | 'OTP';

export interface PhoneOtpProvider {
  readonly requestOtp: (phoneE164: string) => Promise<OtpRequestResponse>;
  readonly verifyOtp: (phoneE164: string, otp: string) => Promise<void>;
}

export interface PhoneOtpScreenProps {
  readonly provider: PhoneOtpProvider;
  readonly defaultCallingCode?: string;
  readonly isOffline?: boolean;
  readonly onVerified?: (phoneE164: string) => void;
  readonly testID?: string;
}

/**
 * Accessible phone number and 6-digit OTP entry flow (MOB-010).
 *
 * Security controls:
 * - Zero logging of phone numbers or OTP codes.
 * - Strict E.164 normalization and 6-digit numeric sanitization.
 * - In-flight mutex ref + Button tap guard prevent duplicate submissions.
 * - Server-provided `retryAfterSeconds` enforced on both accepted & HTTP 429 responses.
 * - Never sends real SMS directly; callers supply a `PhoneOtpProvider` (or isolated fixture in tests).
 */
export function PhoneOtpScreen({
  provider,
  defaultCallingCode = '+94',
  isOffline = false,
  onVerified,
  testID = 'phone-otp-screen',
}: PhoneOtpScreenProps): React.JSX.Element {
  const { colors, layout, typography } = useTheme();

  const [step, setStep] = useState<PhoneOtpStep>('PHONE');
  const [phoneInput, setPhoneInput] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const submittingRef = useRef(false);

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const mapSafeError = useCallback((error: unknown, fallback: string): string => {
    if (isApiError(error)) {
      if (error.kind === 'RATE_LIMITED') {
        const wait = error.retryAfterSeconds ?? DEFAULT_RESEND_SECONDS;
        setCooldownSeconds(Math.max(1, wait));
        return `Too many attempts. Wait ${formatCountdown(wait)} before trying again.`;
      }
      if (error.kind === 'UNAUTHORIZED') {
        return 'Invalid or expired verification code.';
      }
      if (error.kind === 'NETWORK_ERROR' || error.kind === 'TIMEOUT') {
        return 'Unable to reach SoulMate right now. Check your connection and try again.';
      }
      if (error.kind === 'VALIDATION_ERROR') {
        return 'Please check your input and try again.';
      }
      return fallback;
    }
    return fallback;
  }, []);

  const handleRequestOtp = useCallback(async () => {
    if (submittingRef.current) {
      return;
    }
    setFieldError(null);
    setBannerError(null);

    if (isOffline) {
      setBannerError('You are offline. Connect to the internet to request a verification code.');
      return;
    }

    const targetPhone =
      step === 'OTP' && normalizedPhone
        ? normalizedPhone
        : normalizePhoneToE164(phoneInput, defaultCallingCode).phoneE164;

    if (!targetPhone) {
      setFieldError('Enter a valid phone number including country code (e.g. +94771234567).');
      return;
    }

    if (cooldownSeconds > 0) {
      setBannerError(
        `Please wait ${formatCountdown(cooldownSeconds)} before requesting a new code.`
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const response = await provider.requestOtp(targetPhone);
      setNormalizedPhone(targetPhone);
      setOtpInput('');
      setStep('OTP');
      const retryAfter =
        Number.isFinite(response.retryAfterSeconds) && response.retryAfterSeconds >= 0
          ? response.retryAfterSeconds
          : DEFAULT_RESEND_SECONDS;
      setCooldownSeconds(retryAfter);
    } catch (error) {
      setBannerError(mapSafeError(error, 'Could not send verification code. Please try again.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [
    cooldownSeconds,
    defaultCallingCode,
    isOffline,
    mapSafeError,
    normalizedPhone,
    phoneInput,
    provider,
    step,
  ]);

  const handleVerifyOtp = useCallback(async () => {
    if (submittingRef.current) {
      return;
    }
    setFieldError(null);
    setBannerError(null);

    if (isOffline) {
      setBannerError('You are offline. Connect to the internet to verify your code.');
      return;
    }

    if (!normalizedPhone) {
      setStep('PHONE');
      return;
    }

    if (!isCompleteOtp(otpInput)) {
      setFieldError(`Enter the ${OTP_LENGTH}-digit verification code.`);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await provider.verifyOtp(normalizedPhone, otpInput);
      onVerified?.(normalizedPhone);
    } catch (error) {
      setBannerError(mapSafeError(error, 'Could not verify code. Please try again.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [isOffline, mapSafeError, normalizedPhone, onVerified, otpInput, provider]);

  const handleEditPhone = useCallback(() => {
    if (submittingRef.current) {
      return;
    }
    setStep('PHONE');
    setOtpInput('');
    setFieldError(null);
    setBannerError(null);
  }, []);

  return (
    <ScreenContainer testID={testID}>
      <View style={[styles.container, { gap: layout.spacing.lg }]}>
        {isOffline ? (
          <OfflineBanner message="Offline — connect to verify your phone number" />
        ) : null}

        <View style={{ gap: layout.spacing.xs }}>
          <Text accessibilityRole="header" style={[typography.h1, { color: colors.text.primary }]}>
            {step === 'PHONE' ? 'Enter your phone number' : 'Enter verification code'}
          </Text>
          <Text style={[typography.body, { color: colors.text.muted }]}>
            {step === 'PHONE'
              ? `Default country code ${defaultCallingCode}. Use international format (+...) for other regions.`
              : `Enter the ${OTP_LENGTH}-digit code sent to ${normalizedPhone ? maskPhoneForDisplay(normalizedPhone) : 'your phone'}.`}
          </Text>
        </View>

        {bannerError ? <ErrorBanner message={bannerError} /> : null}

        {step === 'PHONE' ? (
          <View key="phone-step" style={{ gap: layout.spacing.md }}>
            <TextField
              testID="phone-input"
              label="Phone number"
              accessibilityLabel="Phone number"
              placeholder={`${defaultCallingCode} 77 123 4567`}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              value={phoneInput}
              onChangeText={(text) => {
                setPhoneInput(text);
                if (fieldError) setFieldError(null);
              }}
              errorText={fieldError}
              disabled={submitting}
            />
            <Button
              testID="send-otp-button"
              label="Send code"
              accessibilityLabel="Send verification code"
              loading={submitting}
              disabled={isOffline || cooldownSeconds > 0}
              onPress={handleRequestOtp}
            />
            {cooldownSeconds > 0 ? (
              <Text
                accessibilityLiveRegion="polite"
                style={[typography.caption, { color: colors.text.muted }]}
              >
                {`You can request another code in ${formatCountdown(cooldownSeconds)}.`}
              </Text>
            ) : null}
          </View>
        ) : (
          <View key="otp-step" style={{ gap: layout.spacing.md }}>
            <TextField
              testID="otp-input"
              label="6-digit verification code"
              accessibilityLabel="6-digit verification code"
              placeholder="000000"
              keyboardType="number-pad"
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              maxLength={OTP_LENGTH}
              value={otpInput}
              onChangeText={(text) => {
                setOtpInput(sanitizeOtpInput(text));
                if (fieldError) setFieldError(null);
              }}
              errorText={fieldError}
              disabled={submitting}
            />
            <Button
              testID="verify-otp-button"
              label="Verify code"
              accessibilityLabel="Verify code"
              loading={submitting}
              disabled={isOffline}
              onPress={handleVerifyOtp}
            />
            <Button
              testID="resend-otp-button"
              variant="secondary"
              label={
                cooldownSeconds > 0
                  ? `Resend code (${formatCountdown(cooldownSeconds)})`
                  : 'Resend code'
              }
              accessibilityLabel={
                cooldownSeconds > 0
                  ? `Resend code available in ${formatCountdown(cooldownSeconds)}`
                  : 'Resend verification code'
              }
              disabled={isOffline || cooldownSeconds > 0 || submitting}
              onPress={handleRequestOtp}
            />
            <Button
              testID="edit-phone-button"
              variant="ghost"
              label="Change phone number"
              accessibilityLabel="Change phone number"
              disabled={submitting}
              onPress={handleEditPhone}
            />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    justifyContent: 'center',
  },
});
