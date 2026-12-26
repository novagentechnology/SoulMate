import {
  type MediaCandidate,
  type MediaKind,
  type MediaPermissionStatus,
  resolvePermissionOutcome,
  validateMediaCandidate,
} from './mediaPolicy';

export interface TempFileStorePort {
  list(dirPath: string): Promise<readonly string[]>;
  delete(filePath: string): Promise<void>;
}

export interface MediaPickerSelection extends MediaCandidate {
  /** Temporary scoped local URI produced by picker or copy-into-cache step. */
  readonly tempUri: string;
}

export interface MediaPickerPort {
  getPermissionStatus(): Promise<MediaPermissionStatus>;
  pick(signal?: AbortSignal): Promise<MediaPickerSelection | null>;
}

export type MediaSelectionOutcome =
  | {
      readonly status: 'selected';
      readonly kind: MediaKind;
      readonly mimeType: string;
      readonly extension: string;
      readonly sizeBytes: number;
      readonly tempUri: string;
    }
  | { readonly status: 'cancelled' }
  | { readonly status: 'permission_denied'; readonly message: string }
  | { readonly status: 'rejected'; readonly code: string; readonly message: string };

const ACCOUNT_SCOPE_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

/**
 * Returns the isolated temporary media cache directory for a single account.
 * Rejects invalid or traversal-bearing scopes.
 */
export function buildAccountTempMediaDir(accountScope: string): string {
  if (typeof accountScope !== 'string' || !ACCOUNT_SCOPE_PATTERN.test(accountScope)) {
    throw new Error('Invalid accountScope for scoped temporary media directory.');
  }
  return `accounts/${accountScope}/media-temp`;
}

/**
 * Coordinates least-permission media selection with:
 * - pre-flight MIME/extension/size validation
 * - immediate temporary file deletion on validation failure or cancellation
 * - process-restart orphan sweeping for leftover temp files
 *
 * Performs NO uploads and requests NO broad storage permissions.
 */
export async function selectValidatedMedia(
  picker: MediaPickerPort,
  tempStore: TempFileStorePort,
  signal?: AbortSignal
): Promise<MediaSelectionOutcome> {
  if (signal?.aborted) {
    return { status: 'cancelled' };
  }

  const permStatus = await picker.getPermissionStatus();
  const perm = resolvePermissionOutcome(permStatus);
  if (!perm.allowed) {
    return { status: 'permission_denied', message: perm.message };
  }

  const selection = await picker.pick(signal);
  if (selection === null) {
    return { status: 'cancelled' };
  }

  if (signal?.aborted) {
    await tempStore.delete(selection.tempUri).catch(() => undefined);
    return { status: 'cancelled' };
  }

  const validation = validateMediaCandidate(selection);
  if (!validation.ok) {
    // Never retain rejected/unsupported/oversized temp files on disk.
    await tempStore.delete(selection.tempUri).catch(() => undefined);
    return { status: 'rejected', code: validation.code, message: validation.message };
  }

  return {
    status: 'selected',
    kind: validation.kind,
    mimeType: validation.normalizedMimeType,
    extension: validation.extension,
    sizeBytes: validation.sizeBytes,
    tempUri: selection.tempUri,
  };
}

/**
 * Sweeps orphaned temporary media drafts left in `accounts/<accountScope>/media-temp`
 * after OS process death, cancellation, or failed encryption. Returns deleted count.
 */
export async function sweepOrphanedTempFiles(
  accountScope: string,
  tempStore: TempFileStorePort
): Promise<number> {
  const dir = buildAccountTempMediaDir(accountScope);
  const files = await tempStore.list(dir);
  let deleted = 0;
  for (const filePath of files) {
    // Guard strictly so store adapters can never delete outside the account temp directory.
    if (!filePath.startsWith(`${dir}/`) || filePath.includes('..')) {
      continue;
    }
    await tempStore.delete(filePath);
    deleted += 1;
  }
  return deleted;
}
