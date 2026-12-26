import {
  buildAccountTempMediaDir,
  MEDIA_MAX_BYTES,
  type MediaPickerPort,
  resolvePermissionOutcome,
  selectValidatedMedia,
  sweepOrphanedTempFiles,
  type TempFileStorePort,
  validateMediaCandidate,
} from './index';

function createTempStore(initial: readonly string[] = []): TempFileStorePort & {
  readonly files: Set<string>;
  readonly deleted: string[];
} {
  const files = new Set(initial);
  const deleted: string[] = [];
  return {
    files,
    deleted,
    list: async (dir) => Array.from(files).filter((f) => f.startsWith(`${dir}/`)),
    delete: async (filePath) => {
      deleted.push(filePath);
      files.delete(filePath);
    },
  };
}

describe('Media policy & least-permission selection (MOB-032)', () => {
  it('accepts supported image, video, and document candidates within size limits', () => {
    expect(
      validateMediaCandidate({
        fileName: 'photo.JPG',
        mimeType: 'image/jpeg',
        sizeBytes: 1024 * 1024,
      })
    ).toEqual({
      ok: true,
      kind: 'image',
      normalizedMimeType: 'image/jpeg',
      extension: 'jpg',
      sizeBytes: 1024 * 1024,
    });

    expect(
      validateMediaCandidate({
        fileName: 'clip.mp4',
        mimeType: 'video/mp4',
        sizeBytes: MEDIA_MAX_BYTES.video,
      })
    ).toMatchObject({ ok: true, kind: 'video' });

    expect(
      validateMediaCandidate({
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 256,
      })
    ).toMatchObject({ ok: true, kind: 'document' });
  });

  it('rejects blocked executable extensions, double extensions, unsupported MIME, and oversized files', () => {
    expect(
      validateMediaCandidate({
        fileName: 'photo.jpg.apk',
        mimeType: 'image/jpeg',
        sizeBytes: 1000,
      })
    ).toMatchObject({ ok: false, code: 'BLOCKED_EXTENSION' });

    expect(
      validateMediaCandidate({
        fileName: 'installer.exe',
        mimeType: 'application/octet-stream',
        sizeBytes: 1000,
      })
    ).toMatchObject({ ok: false, code: 'BLOCKED_EXTENSION' });

    expect(
      validateMediaCandidate({
        fileName: '../escape.png',
        mimeType: 'image/png',
        sizeBytes: 1000,
      })
    ).toMatchObject({ ok: false, code: 'INVALID_FILENAME' });

    expect(
      validateMediaCandidate({
        fileName: 'huge.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: MEDIA_MAX_BYTES.image + 1,
      })
    ).toMatchObject({ ok: false, code: 'FILE_TOO_LARGE' });

    expect(
      validateMediaCandidate({
        fileName: 'empty.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 0,
      })
    ).toMatchObject({ ok: false, code: 'INVALID_SIZE' });

    expect(
      validateMediaCandidate({
        fileName: 'archive.zip',
        mimeType: 'application/zip',
        sizeBytes: 500,
      })
    ).toMatchObject({ ok: false, code: 'UNSUPPORTED_MIME' });
  });

  it('handles denied, revoked, limited, and undetermined permission outcomes without escalating', () => {
    expect(resolvePermissionOutcome('granted')).toEqual({ allowed: true, partialAccess: false });
    expect(resolvePermissionOutcome('limited')).toEqual({ allowed: true, partialAccess: true });
    expect(resolvePermissionOutcome('denied')).toMatchObject({
      allowed: false,
      shouldShowRationale: true,
    });
    expect(resolvePermissionOutcome('revoked')).toMatchObject({
      allowed: false,
      shouldShowRationale: true,
    });
    expect(resolvePermissionOutcome('undetermined')).toMatchObject({
      allowed: false,
      shouldShowRationale: true,
    });
  });

  it('cleans up temp files on rejected selection, abort/cancellation, and denies on revoked permission', async () => {
    const tempStore = createTempStore();

    const deniedPicker: MediaPickerPort = {
      getPermissionStatus: async () => 'revoked',
      pick: jest.fn(),
    };
    const denied = await selectValidatedMedia(deniedPicker, tempStore);
    expect(denied.status).toBe('permission_denied');
    expect(deniedPicker.pick).not.toHaveBeenCalled();

    const rejectedUri = 'accounts/acct_alpha1/media-temp/bad.apk';
    tempStore.files.add(rejectedUri);
    const badPicker: MediaPickerPort = {
      getPermissionStatus: async () => 'granted',
      pick: async () => ({
        fileName: 'bad.apk',
        mimeType: 'application/vnd.android.package-archive',
        sizeBytes: 1200,
        tempUri: rejectedUri,
      }),
    };
    const rejected = await selectValidatedMedia(badPicker, tempStore);
    expect(rejected).toMatchObject({ status: 'rejected', code: 'BLOCKED_EXTENSION' });
    expect(tempStore.deleted).toContain(rejectedUri);
    expect(tempStore.files.has(rejectedUri)).toBe(false);

    const controller = new AbortController();
    const cancelledUri = 'accounts/acct_alpha1/media-temp/cancel.jpg';
    tempStore.files.add(cancelledUri);
    const cancelPicker: MediaPickerPort = {
      getPermissionStatus: async () => 'granted',
      pick: async () => {
        controller.abort();
        return {
          fileName: 'cancel.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 1024,
          tempUri: cancelledUri,
        };
      },
    };
    const cancelled = await selectValidatedMedia(cancelPicker, tempStore, controller.signal);
    expect(cancelled).toEqual({ status: 'cancelled' });
    expect(tempStore.deleted).toContain(cancelledUri);
  });

  it('sweeps orphaned temp media files strictly within the account scope on restart', async () => {
    const alphaDir = buildAccountTempMediaDir('acct_alpha1');
    const tempStore = createTempStore([
      `${alphaDir}/orphan1.jpg`,
      `${alphaDir}/orphan2.pdf`,
      'accounts/acct_bravo2/media-temp/keep.jpg',
    ]);

    const removed = await sweepOrphanedTempFiles('acct_alpha1', tempStore);
    expect(removed).toBe(2);
    expect(tempStore.files.has(`${alphaDir}/orphan1.jpg`)).toBe(false);
    expect(tempStore.files.has(`${alphaDir}/orphan2.pdf`)).toBe(false);
    expect(tempStore.files.has('accounts/acct_bravo2/media-temp/keep.jpg')).toBe(true);
    expect(() => buildAccountTempMediaDir('../escape')).toThrow(/Invalid accountScope/);
  });
});
