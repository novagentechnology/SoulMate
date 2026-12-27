export { AuthSessionService, deriveAccountScope } from './authSessionService';
export type {
  ActiveAuthSession,
  AuthSessionRestoreResult,
  AuthSessionServiceOptions,
  AuthSessionStatus,
} from './authSessionService';

export { PhoneOtpScreen } from './PhoneOtpScreen';
export type { PhoneOtpProvider, PhoneOtpScreenProps, PhoneOtpStep } from './PhoneOtpScreen';

export {
  COUNTRY_CALLING_OPTIONS,
  DEFAULT_RESEND_SECONDS,
  OTP_LENGTH,
  formatCountdown,
  isCompleteOtp,
  maskPhoneForDisplay,
  normalizePhoneToE164,
  sanitizeOtpInput,
} from './phoneOtpValidation';
export type { CountryCallingOption, PhoneParseResult } from './phoneOtpValidation';
