export type MediaKind = 'image' | 'video' | 'document';

export type MediaPermissionStatus = 'granted' | 'limited' | 'denied' | 'revoked' | 'undetermined';

export const MEDIA_MAX_BYTES: Record<MediaKind, number> = {
  image: 15 * 1024 * 1024, // 15 MB
  video: 50 * 1024 * 1024, // 50 MB
  document: 25 * 1024 * 1024, // 25 MB
};

const ALLOWED_MIME_BY_KIND: Record<MediaKind, readonly string[]> = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
  document: [
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
};

/** Extensions blocked unconditionally regardless of declared MIME type. */
const BLOCKED_EXTENSIONS = new Set([
  'apk',
  'aab',
  'exe',
  'msi',
  'bat',
  'cmd',
  'ps1',
  'sh',
  'js',
  'mjs',
  'cjs',
  'jar',
  'dex',
  'so',
  'dll',
  'scr',
  'com',
]);

export interface MediaCandidate {
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
}

export type MediaValidationErrorCode =
  'INVALID_FILENAME' | 'BLOCKED_EXTENSION' | 'UNSUPPORTED_MIME' | 'INVALID_SIZE' | 'FILE_TOO_LARGE';

export type MediaValidationResult =
  | {
      readonly ok: true;
      readonly kind: MediaKind;
      readonly normalizedMimeType: string;
      readonly extension: string;
      readonly sizeBytes: number;
    }
  | {
      readonly ok: false;
      readonly code: MediaValidationErrorCode;
      readonly message: string;
    };

function extractLowerExtension(fileName: string): string | null {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === fileName.length - 1) {
    return null;
  }
  const ext = fileName.slice(lastDot + 1).toLowerCase();
  return /^[a-z0-9]{1,10}$/.test(ext) ? ext : null;
}

function classifyMimeKind(mimeType: string): MediaKind | null {
  for (const kind of ['image', 'video', 'document'] as const) {
    if (ALLOWED_MIME_BY_KIND[kind].includes(mimeType)) {
      return kind;
    }
  }
  return null;
}

/**
 * Validates a user-selected media item against SoulMate's least-risk MIME,
 * extension, and size policy BEFORE copying, decrypting, or queuing for upload.
 *
 * Explicitly blocks executable extensions (including double extensions like
 * `photo.jpg.apk`) and rejects zero/negative/oversized payloads.
 */
export function validateMediaCandidate(candidate: MediaCandidate): MediaValidationResult {
  const rawName = typeof candidate.fileName === 'string' ? candidate.fileName.trim() : '';
  if (
    rawName === '' ||
    rawName.length > 255 ||
    rawName.includes('/') ||
    rawName.includes('\\') ||
    rawName.includes('..') ||
    rawName.includes('\0')
  ) {
    return {
      ok: false,
      code: 'INVALID_FILENAME',
      message: 'Selected file name is invalid.',
    };
  }

  const ext = extractLowerExtension(rawName);
  if (!ext) {
    return {
      ok: false,
      code: 'UNSUPPORTED_MIME',
      message: 'Selected file must have a supported file extension.',
    };
  }

  if (BLOCKED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      code: 'BLOCKED_EXTENSION',
      message: 'Executable or script files cannot be attached.',
    };
  }

  const normalizedMimeType =
    typeof candidate.mimeType === 'string' ? candidate.mimeType.trim().toLowerCase() : '';
  const kind = classifyMimeKind(normalizedMimeType);
  if (!kind) {
    return {
      ok: false,
      code: 'UNSUPPORTED_MIME',
      message: 'Selected file type is not supported.',
    };
  }

  if (
    typeof candidate.sizeBytes !== 'number' ||
    !Number.isFinite(candidate.sizeBytes) ||
    candidate.sizeBytes <= 0
  ) {
    return {
      ok: false,
      code: 'INVALID_SIZE',
      message: 'Selected file size is invalid.',
    };
  }

  const maxBytes = MEDIA_MAX_BYTES[kind];
  if (candidate.sizeBytes > maxBytes) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: `Selected ${kind} exceeds the maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }

  return {
    ok: true,
    kind,
    normalizedMimeType,
    extension: ext,
    sizeBytes: candidate.sizeBytes,
  };
}

/**
 * Evaluates least-privilege media access state.
 * Android Photo Picker and Document Picker require no broad READ_EXTERNAL_STORAGE
 * permission; denied/revoked states guide users without escalating permissions.
 */
export function resolvePermissionOutcome(
  status: MediaPermissionStatus
):
  | { readonly allowed: true; readonly partialAccess: boolean }
  | { readonly allowed: false; readonly shouldShowRationale: boolean; readonly message: string } {
  if (status === 'granted') {
    return { allowed: true, partialAccess: false };
  }
  if (status === 'limited') {
    return { allowed: true, partialAccess: true };
  }
  if (status === 'revoked') {
    return {
      allowed: false,
      shouldShowRationale: true,
      message: 'Media access was revoked. Re-enable access in system settings to attach media.',
    };
  }
  if (status === 'denied') {
    return {
      allowed: false,
      shouldShowRationale: true,
      message: 'Media access was denied. You can still choose files with the system picker.',
    };
  }
  return {
    allowed: false,
    shouldShowRationale: true,
    message: 'Select only the media you want to share — SoulMate never scans your full gallery.',
  };
}
