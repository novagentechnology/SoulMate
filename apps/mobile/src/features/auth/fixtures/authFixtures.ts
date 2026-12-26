/**
 * TEST-ONLY AUTH PROVIDER FIXTURES — NEVER IMPORT IN PRODUCTION CODE.
 * No real SMS is sent and no real verification secrets exist here.
 */

import type { OtpRequestResponse } from '../../../core/api';
import type { PhoneOtpProvider } from '../PhoneOtpScreen';

export interface FakeOtpProviderOptions {
  readonly retryAfterSeconds?: number;
  readonly expectedOtp?: string;
  readonly onRequest?: (phoneE164: string) => Promise<OtpRequestResponse> | OtpRequestResponse;
  readonly onVerify?: (phoneE164: string, otp: string) => Promise<void> | void;
}

export function createFakeOtpProvider(options: FakeOtpProviderOptions = {}): PhoneOtpProvider {
  const retryAfter = options.retryAfterSeconds ?? 60;
  const expectedOtp = options.expectedOtp ?? '123456';

  return {
    async requestOtp(phoneE164: string) {
      if (options.onRequest) {
        return options.onRequest(phoneE164);
      }
      return { status: 'ACCEPTED', retryAfterSeconds: retryAfter };
    },
    async verifyOtp(phoneE164: string, otp: string) {
      if (options.onVerify) {
        return options.onVerify(phoneE164, otp);
      }
      if (otp !== expectedOtp) {
        throw new Error('Test fixture OTP mismatch');
      }
    },
  };
}
