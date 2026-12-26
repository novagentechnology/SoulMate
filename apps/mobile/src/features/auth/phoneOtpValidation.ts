import { isValidE164Phone, isValidSixDigitOtp } from '../../core/api';

export interface CountryCallingOption {
  readonly code: string;
  readonly callingCode: string;
  readonly label: string;
}

export const COUNTRY_CALLING_OPTIONS: readonly CountryCallingOption[] = [
  { code: 'LK', callingCode: '+94', label: 'Sri Lanka (+94)' },
  { code: 'IN', callingCode: '+91', label: 'India (+91)' },
  { code: 'US', callingCode: '+1', label: 'United States (+1)' },
  { code: 'GB', callingCode: '+44', label: 'United Kingdom (+44)' },
  { code: 'SG', callingCode: '+65', label: 'Singapore (+65)' },
  { code: 'AU', callingCode: '+61', label: 'Australia (+61)' },
  { code: 'AE', callingCode: '+971', label: 'UAE (+971)' },
  { code: 'DE', callingCode: '+49', label: 'Germany (+49)' },
  { code: 'FR', callingCode: '+33', label: 'France (+33)' },
  { code: 'JP', callingCode: '+81', label: 'Japan (+81)' },
];

export const DEFAULT_RESEND_SECONDS = 60;
export const OTP_LENGTH = 6;

export interface PhoneParseResult {
  readonly ok: boolean;
  readonly phoneE164: string | null;
}

/**
 * Normalizes local or international phone input to strict E.164 (`+[1-9]\d{6,14}`).
 * Strips visual separators (spaces, hyphens, parentheses). If input starts with `+`,
 * parses as international directly; otherwise prepends `defaultCallingCode` and removes
 * a single leading national trunk `0`. Never logs the input or output.
 */
export function normalizePhoneToE164(
  rawInput: string,
  defaultCallingCode: string = '+94'
): PhoneParseResult {
  const cleaned = rawInput.replace(/[\s\-()]/g, '').trim();
  if (!cleaned) {
    return { ok: false, phoneE164: null };
  }

  let candidate: string;
  if (cleaned.startsWith('+')) {
    candidate = cleaned;
  } else if (cleaned.startsWith('00')) {
    candidate = `+${cleaned.slice(2)}`;
  } else {
    const digitsOnly = cleaned.replace(/^0/, '');
    const normalizedPrefix = defaultCallingCode.startsWith('+')
      ? defaultCallingCode
      : `+${defaultCallingCode}`;
    candidate = `${normalizedPrefix}${digitsOnly}`;
  }

  if (!isValidE164Phone(candidate)) {
    return { ok: false, phoneE164: null };
  }
  return { ok: true, phoneE164: candidate };
}

/**
 * Keeps only ASCII digits and caps length at 6 characters for OTP entry.
 */
export function sanitizeOtpInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export function isCompleteOtp(otp: string): boolean {
  return isValidSixDigitOtp(otp);
}

/**
 * Formats remaining resend cooldown seconds as `MM:SS`.
 */
export function formatCountdown(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Masks an E.164 number for UI confirmation without displaying the full digit string.
 */
export function maskPhoneForDisplay(phoneE164: string): string {
  if (phoneE164.length <= 6) {
    return phoneE164;
  }
  const head = phoneE164.slice(0, 4);
  const tail = phoneE164.slice(-2);
  return `${head}••••${tail}`;
}
