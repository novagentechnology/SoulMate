export { SoulMateApiClient } from './apiClient';
export type { FetchLike, RequestOptions, SoulMateApiClientOptions } from './apiClient';

export { ApiError, classifyHttpStatus, isApiError, parseRetryAfterSeconds } from './apiErrors';
export type { ApiErrorKind, ApiErrorOptions } from './apiErrors';

export type {
  AuthTokenResponse,
  ClientPlatform,
  ErrorResponse,
  OtpRequest,
  OtpRequestResponse,
  OtpVerifyRequest,
  RefreshTokenRequest,
  ThemePreference,
  UpdateProfileRequest,
  UserProfile,
  UserSettings,
  VisibilityScope,
} from './apiTypes';

export {
  E164_PHONE_REGEX,
  SIX_DIGIT_OTP_REGEX,
  USERNAME_REGEX,
  isValidE164Phone,
  isValidSixDigitOtp,
  parseAuthTokenResponse,
  parseErrorResponse,
  parseOtpRequestResponse,
  parseUserProfile,
  parseUserSettings,
} from './contractValidators';

export { emitApiLog, redactValue } from './redactedLogger';
export type { ApiLogEntry, ApiLogLevel, ApiLogSink } from './redactedLogger';
