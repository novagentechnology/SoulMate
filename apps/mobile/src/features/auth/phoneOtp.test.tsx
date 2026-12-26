import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { ApiError } from '../../core/api';
import { ThemeProvider } from '../../design-system';
import { createFakeOtpProvider } from './fixtures/authFixtures';
import {
  PhoneOtpScreen,
  formatCountdown,
  maskPhoneForDisplay,
  normalizePhoneToE164,
  sanitizeOtpInput,
} from './index';

const TEST_SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

async function renderWithTheme(ui: React.ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <ThemeProvider initialPreference="light">{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('phoneOtpValidation (MOB-010)', () => {
  it('normalizes local, formatted, and international phone numbers to E.164', () => {
    expect(normalizePhoneToE164('077 123-4567', '+94')).toEqual({
      ok: true,
      phoneE164: '+94771234567',
    });
    expect(normalizePhoneToE164('+1 (415) 555-2671', '+94')).toEqual({
      ok: true,
      phoneE164: '+14155552671',
    });
    expect(normalizePhoneToE164('0044 7700 900077', '+94')).toEqual({
      ok: true,
      phoneE164: '+447700900077',
    });
    expect(normalizePhoneToE164('abc', '+94')).toEqual({ ok: false, phoneE164: null });
    expect(normalizePhoneToE164('', '+94')).toEqual({ ok: false, phoneE164: null });
  });

  it('sanitizes OTP digits, formats countdowns, and masks phone numbers', () => {
    expect(sanitizeOtpInput('12a-34 5678')).toBe('123456');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(-5)).toBe('00:00');
    expect(maskPhoneForDisplay('+94771234567')).toBe('+947••••67');
  });
});

describe('PhoneOtpScreen (MOB-010)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('rejects invalid phone numbers without calling provider', async () => {
    const onRequest = jest.fn();
    const provider = createFakeOtpProvider({ onRequest });

    const { getByTestId, getByRole } = await renderWithTheme(
      <PhoneOtpScreen provider={provider} />
    );
    await fireEvent.changeText(getByTestId('phone-input'), '123');
    await fireEvent.press(getByTestId('send-otp-button'));

    await waitFor(() => {
      expect(getByRole('alert')).toBeTruthy();
    });
    expect(onRequest).not.toHaveBeenCalled();
  });

  it('suppresses duplicate submit, ticks fake countdown, verifies OTP, and logs zero PII', async () => {
    const secretPhone = '+94771234567';
    const secretOtp = '482910';
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    let resolveRequest: ((v: { status: string; retryAfterSeconds: number }) => void) | undefined;
    const onRequest = jest.fn(
      () =>
        new Promise<{ status: string; retryAfterSeconds: number }>((resolve) => {
          resolveRequest = resolve;
        })
    );
    const onVerify = jest.fn(async () => undefined);
    const onVerified = jest.fn();

    const provider = createFakeOtpProvider({ onRequest, onVerify });
    const { getByTestId, getByRole, queryByTestId } = await renderWithTheme(
      <PhoneOtpScreen provider={provider} onVerified={onVerified} />
    );

    await fireEvent.changeText(getByTestId('phone-input'), '077 123 4567');
    await fireEvent.press(getByTestId('send-otp-button'));
    await fireEvent.press(getByTestId('send-otp-button'));
    expect(onRequest).toHaveBeenCalledTimes(1);
    expect(onRequest).toHaveBeenCalledWith(secretPhone);

    await act(async () => {
      resolveRequest?.({ status: 'ACCEPTED', retryAfterSeconds: 3 });
    });

    expect(getByTestId('otp-input')).toBeTruthy();
    expect(getByTestId('resend-otp-button').props.accessibilityState?.disabled).toBe(true);

    // Invalid short OTP is rejected
    await fireEvent.changeText(getByTestId('otp-input'), '12ab3');
    await fireEvent.press(getByTestId('verify-otp-button'));
    await waitFor(() => {
      expect(getByRole('alert')).toBeTruthy();
    });
    expect(onVerify).not.toHaveBeenCalled();

    // Advance fake clock so resend unlocks
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(getByTestId('resend-otp-button').props.accessibilityState?.disabled).toBe(false);

    // Valid OTP verifies cleanly
    await fireEvent.changeText(getByTestId('otp-input'), secretOtp);
    await fireEvent.press(getByTestId('verify-otp-button'));
    await waitFor(() => {
      expect(onVerify).toHaveBeenCalledWith(secretPhone, secretOtp);
      expect(onVerified).toHaveBeenCalledWith(secretPhone);
    });

    // Edit phone clears OTP and returns to PHONE step
    await fireEvent.press(getByTestId('edit-phone-button'));
    expect(queryByTestId('phone-input')).toBeTruthy();

    // Zero console leaks of phone number or OTP
    const allLogs = JSON.stringify([logSpy.mock.calls, warnSpy.mock.calls, errSpy.mock.calls]);
    expect(allLogs).not.toContain(secretPhone);
    expect(allLogs).not.toContain(secretOtp);
  });

  it('handles HTTP 429 rate-limit retryAfterSeconds and offline state cleanly', async () => {
    const provider = createFakeOtpProvider({
      onRequest: async () => {
        throw new ApiError({
          kind: 'RATE_LIMITED',
          message: 'Rate limited',
          status: 429,
          code: 'RATE_LIMITED',
          retryAfterSeconds: 45,
        });
      },
    });

    const { getByTestId, getByText, rerender } = await renderWithTheme(
      <PhoneOtpScreen provider={provider} />
    );

    await fireEvent.changeText(getByTestId('phone-input'), '+94771234567');
    await fireEvent.press(getByTestId('send-otp-button'));

    await waitFor(() => {
      expect(getByText(/00:45/)).toBeTruthy();
    });
    expect(getByTestId('send-otp-button').props.accessibilityState?.disabled).toBe(true);

    await rerender(
      <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
        <ThemeProvider initialPreference="light">
          <PhoneOtpScreen provider={provider} isOffline />
        </ThemeProvider>
      </SafeAreaProvider>
    );
    expect(getByText(/Offline — connect to verify your phone number/)).toBeTruthy();
    expect(getByTestId('send-otp-button').props.accessibilityState?.disabled).toBe(true);
  });
});
