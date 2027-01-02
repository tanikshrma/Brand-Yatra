import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import {
  getFirebaseServerMeta,
  getFirestoreForAdmin,
  isPlaceholderEnvValue,
  logServerAdminDiagnostic,
  requireVerifiedAdmin,
  resolveAdminApp,
} from './shared.ts';

export const ALLOWED_MEDIA_FOLDERS = [
  'brand-yatra',
  'brand-yatra/home',
  'brand-yatra/about',
  'brand-yatra/services',
  'brand-yatra/projects',
  'brand-yatra/articles',
  'brand-yatra/clients',
  'brand-yatra/testimonials',
  'brand-yatra/media',
  'brand-yatra/seo',
] as const;

export type AllowedMediaFolder = (typeof ALLOWED_MEDIA_FOLDERS)[number];
export type CloudinaryResourceType = 'image' | 'video' | 'raw' | 'auto';
export type CloudinaryUploadType = 'upload' | 'private' | 'authenticated';

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
]);

const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm']);
const ALLOWED_RAW_MIME = new Set(['application/pdf']);

const ALLOWED_FORMATS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'avif',
  'gif',
  'svg',
  'pdf',
  'mp4',
  'webm',
]);

export const MAX_IMAGE_OR_RAW_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

export interface CloudinaryConfigInspection {
  configured: boolean;
  missingVars: string[];
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

export function inspectCloudinaryConfig(): CloudinaryConfigInspection {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  const missingVars: string[] = [];
  if (isPlaceholderEnvValue(cloudName)) missingVars.push('CLOUDINARY_CLOUD_NAME');
  if (isPlaceholderEnvValue(apiKey)) missingVars.push('CLOUDINARY_API_KEY');
  if (isPlaceholderEnvValue(apiSecret)) missingVars.push('CLOUDINARY_API_SECRET');

  return {
    configured: missingVars.length === 0,
    missingVars,
    cloudName,
    apiKey,
    apiSecret,
  };
}

export function getMediaStatusPayload(): {
  ok: true;
  configured: boolean;
  missingVars: string[];
} {
  const cfg = inspectCloudinaryConfig();
  return {
    ok: true,
    configured: cfg.configured,
    missingVars: cfg.missingVars,
  };
}

export function validateMediaFolder(
  input: unknown
): { ok: true; folder: AllowedMediaFolder } | { ok: false; message: string } {
  const raw = typeof input === 'string' ? input.trim() : '';
  if (!raw) {
    return { ok: true, folder: 'brand-yatra/media' };
  }
  if (
    raw.includes('..') ||
    raw.includes('\\') ||
    raw.startsWith('/') ||
    raw.endsWith('/') ||
    raw.includes('//')
  ) {
    return { ok: false, message: 'Invalid upload folder path.' };
  }
  if (!(ALLOWED_MEDIA_FOLDERS as readonly string[]).includes(raw)) {
    return {
      ok: false,
      message: `Upload folder "${raw}" is not allowed. Allowed folders: ${ALLOWED_MEDIA_FOLDERS.join(', ')}.`,
    };
  }
  return { ok: true, folder: raw as AllowedMediaFolder };
}

export function validatePublicId(
  input: unknown
): { ok: true; publicId: string } | { ok: false; message: string } {
  const raw = typeof input === 'string' ? input.trim() : '';
  if (!raw) {
    return { ok: false, message: 'Missing Cloudinary publicId.' };
  }
  if (
    raw.length > 260 ||
    raw.includes('..') ||
    raw.includes('\\') ||
    raw.startsWith('/') ||
    raw.endsWith('/') ||
    raw.includes('//') ||
    !/^[a-zA-Z0-9/_-]+$/.test(raw)
  ) {
    return { ok: false, message: 'Invalid Cloudinary publicId format.' };
  }
  if (!raw.startsWith('brand-yatra/')) {
    return {
      ok: false,
      message: 'Cloudinary operations are restricted to assets under "brand-yatra/".',
    };
  }
  return { ok: true, publicId: raw };
}

export interface ValidatedUploadDescriptor {
  folder: AllowedMediaFolder;
  resourceType: 'image' | 'video' | 'raw';
  uploadType: CloudinaryUploadType;
  contentType: string;
  sizeBytes: number;
  maxBytes: number;
}

export function validateUploadDescriptor(
  rawBody: unknown
): { ok: true; data: ValidatedUploadDescriptor } | { ok: false; code: string; message: string } {
  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};

  const folderResult = validateMediaFolder(body.folder);
  if (!folderResult.ok) {
    return { ok: false, code: 'INVALID_FOLDER', message: folderResult.message };
  }

  const contentType =
    typeof body.contentType === 'string' ? body.contentType.trim().toLowerCase() : '';
  const requestedResourceType =
    typeof body.resourceType === 'string' ? body.resourceType.trim().toLowerCase() : '';
  const sizeBytes =
    typeof body.sizeBytes === 'number' && Number.isFinite(body.sizeBytes)
      ? Math.floor(body.sizeBytes)
      : NaN;

  let resolvedResourceType: 'image' | 'video' | 'raw' | null = null;
  if (ALLOWED_IMAGE_MIME.has(contentType)) {
    resolvedResourceType = 'image';
  } else if (ALLOWED_VIDEO_MIME.has(contentType)) {
    resolvedResourceType = 'video';
  } else if (ALLOWED_RAW_MIME.has(contentType)) {
    resolvedResourceType = 'raw';
  }

  if (!resolvedResourceType) {
    return {
      ok: false,
      code: 'UNSUPPORTED_FILE_TYPE',
      message:
        'Unsupported file type. Allowed: JPEG, PNG, WebP, AVIF, GIF, SVG, PDF, MP4, and WebM.',
    };
  }

  if (
    requestedResourceType &&
    requestedResourceType !== 'auto' &&
    requestedResourceType !== resolvedResourceType
  ) {
    return {
      ok: false,
      code: 'RESOURCE_TYPE_MISMATCH',
      message: `Requested resourceType "${requestedResourceType}" does not match contentType "${contentType}".`,
    };
  }

  const maxBytes =
    resolvedResourceType === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_OR_RAW_BYTES;
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return {
      ok: false,
      code: 'INVALID_FILE_SIZE',
      message: 'A positive numeric sizeBytes value is required.',
    };
  }
  if (sizeBytes > maxBytes) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: `File size exceeds the ${Math.round(maxBytes / (1024 * 1024))}MB limit for ${resolvedResourceType} uploads.`,
    };
  }

  const uploadTypeRaw =
    typeof body.uploadType === 'string' ? body.uploadType.trim().toLowerCase() : 'upload';
  if (
    uploadTypeRaw !== 'upload' &&
    uploadTypeRaw !== 'private' &&
    uploadTypeRaw !== 'authenticated'
  ) {
    return {
      ok: false,
      code: 'INVALID_UPLOAD_TYPE',
      message: 'uploadType must be "upload", "private", or "authenticated".',
    };
  }

  return {
    ok: true,
    data: {
      folder: folderResult.folder,
      resourceType: resolvedResourceType,
      uploadType: uploadTypeRaw,
      contentType,
      sizeBytes,
      maxBytes,
    },
  };
}

export function signCloudinaryParams(
  params: Record<string, string | number | boolean | undefined>,
  apiSecret: string
): string {
  const canonical = Object.keys(params)
    .filter((key) => {
      const val = params[key];
      return val !== undefined && val !== null && String(val) !== '';
    })
    .sort()
    .map((key) => `${key}=${String(params[key])}`)
    .join('&');

  return crypto
    .createHash('sha1')
    .update(`${canonical}${apiSecret}`, 'utf8')
    .digest('hex');
}

function buildBasicAuthHeader(apiKey: string, apiSecret: string): string {
  return `Basic ${Buffer.from(`${apiKey}:${apiSecret}`, 'utf8').toString('base64')}`;
}

export async function handleMediaSignRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authResult = await requireVerifiedAdmin(authHeader, {
    route: '/api/media/sign',
  });
  if (!authResult.ok) {
    return { statusCode: authResult.statusCode, payload: authResult.payload };
  }

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured on the server. Missing environment variable(s): ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  const validated = validateUploadDescriptor(rawBody);
  if (!validated.ok) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: validated.code,
        message: validated.message,
      },
    };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const { folder, resourceType, uploadType, maxBytes } = validated.data;
  const paramsToSign: Record<string, string | number> = {
    folder,
    timestamp,
    type: uploadType,
  };
  const signature = signCloudinaryParams(paramsToSign, cfg.apiSecret);

  return {
    statusCode: 200,
    payload: {
      ok: true,
      cloudName: cfg.cloudName,
      apiKey: cfg.apiKey,
      timestamp,
      signature,
      folder,
      resourceType,
      uploadType,
      maxBytes,
      uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/upload`,
    },
  };
}

export async function handleMediaDeleteRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  /* Per Phase 2 RBAC Decision 2: permanent deletion is strictly super_admin ONLY. */
  const authResult = await requireVerifiedAdmin(authHeader, {
    requiredRole: 'super_admin',
    route: '/api/media/delete',
  });
  if (!authResult.ok) {
    return { statusCode: authResult.statusCode, payload: authResult.payload };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const publicIdResult = validatePublicId(body.publicId);
  if (!publicIdResult.ok) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_PUBLIC_ID',
        message: publicIdResult.message,
      },
    };
  }

  const resourceTypeRaw =
    typeof body.resourceType === 'string' ? body.resourceType.trim().toLowerCase() : 'image';
  const resourceType: 'image' | 'video' | 'raw' =
    resourceTypeRaw === 'video' || resourceTypeRaw === 'raw' ? resourceTypeRaw : 'image';
  const uploadTypeRaw =
    typeof body.uploadType === 'string' ? body.uploadType.trim().toLowerCase() : 'upload';
  const uploadType: CloudinaryUploadType =
    uploadTypeRaw === 'private' || uploadTypeRaw === 'authenticated'
      ? uploadTypeRaw
      : 'upload';
  const mediaId =
    typeof body.mediaId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(body.mediaId.trim())
      ? body.mediaId.trim()
      : '';

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured on the server. Missing environment variable(s): ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  if (mediaId) {
    const initCheck = resolveAdminApp('/api/media/delete');
    if (initCheck.ok) {
      try {
        const meta = getFirebaseServerMeta();
        const firestore = getFirestoreForAdmin(initCheck.app, meta.databaseId);
        const snap = await firestore.doc(`media/${mediaId}`).get();
        if (snap.exists) {
          const storedId = String(snap.data()?.cloudinaryPublicId || snap.data()?.storagePath || '').trim();
          if (storedId && storedId !== publicIdResult.publicId) {
            return {
              statusCode: 400,
              payload: {
                ok: false,
                code: 'MEDIA_ID_MISMATCH',
                message: 'Provided mediaId does not match the specified Cloudinary publicId.',
              },
            };
          }
        }
      } catch (err) {
        logServerAdminDiagnostic({
          route: '/api/media/delete',
          stage: 'firestore_media_verify',
          code: 'MEDIA_VERIFY_LOOKUP_FAILED',
          error: err,
          extra: { mediaId },
        });
      }
    }
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    {
      invalidate: 'true',
      public_id: publicIdResult.publicId,
      timestamp,
      type: uploadType,
    },
    cfg.apiSecret
  );

  let cloudinaryResult = 'unknown';
  try {
    const form = new URLSearchParams({
      public_id: publicIdResult.publicId,
      api_key: cfg.apiKey,
      timestamp: String(timestamp),
      type: uploadType,
      invalidate: 'true',
      signature,
    });

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );

    const payload = (await response.json().catch(() => null)) as {
      result?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      logServerAdminDiagnostic({
        route: '/api/media/delete',
        stage: 'cloudinary_destroy',
        code: 'CLOUDINARY_DELETE_FAILED',
        extra: { status: response.status, publicId: publicIdResult.publicId },
      });
      return {
        statusCode: 502,
        payload: {
          ok: false,
          code: 'CLOUDINARY_DELETE_FAILED',
          message: payload?.error?.message || 'Cloudinary asset deletion failed.',
        },
      };
    }

    cloudinaryResult = payload?.result || 'ok';
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/media/delete',
      stage: 'cloudinary_destroy',
      code: 'CLOUDINARY_REQUEST_ERROR',
      error: err,
    });
    return {
      statusCode: 502,
      payload: {
        ok: false,
        code: 'CLOUDINARY_REQUEST_ERROR',
        message: 'Failed to communicate with Cloudinary destroy API.',
      },
    };
  }

  let metadataDeleted = false;
  if (mediaId) {
    const init = resolveAdminApp('/api/media/delete');
    if (init.ok) {
      try {
        const meta = getFirebaseServerMeta();
        const firestore = getFirestoreForAdmin(init.app, meta.databaseId);
        await firestore.doc(`media/${mediaId}`).delete();
        await firestore.collection('activity_logs').add({
          actorUid: authResult.uid,
          actorEmail: authResult.email,
          actorRole: authResult.role,
          action: 'media_delete',
          entityType: 'media',
          entityId: mediaId,
          summary: `Deleted Cloudinary asset "${publicIdResult.publicId}" (${cloudinaryResult}).`,
          timestamp: FieldValue.serverTimestamp(),
        });
        metadataDeleted = true;
      } catch (err) {
        logServerAdminDiagnostic({
          route: '/api/media/delete',
          stage: 'firestore_metadata_delete',
          code: 'MEDIA_METADATA_SYNC_FAILED',
          error: err,
          extra: { mediaId },
        });
      }
    }
  }

  return {
    statusCode: 200,
    payload: {
      ok: true,
      publicId: publicIdResult.publicId,
      result: cloudinaryResult,
      metadataDeleted,
    },
  };
}

export async function handleMediaVisibilityRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authResult = await requireVerifiedAdmin(authHeader, {
    route: '/api/media/visibility',
  });
  if (!authResult.ok) {
    return { statusCode: authResult.statusCode, payload: authResult.payload };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const publicIdResult = validatePublicId(body.publicId);
  if (!publicIdResult.ok) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_PUBLIC_ID',
        message: publicIdResult.message,
      },
    };
  }

  const targetVisibility =
    body.visibility === 'published' || body.visibility === 'draft'
      ? body.visibility
      : null;
  if (!targetVisibility) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_VISIBILITY',
        message: 'visibility must be "published" or "draft".',
      },
    };
  }

  const fromTypeRaw =
    typeof body.fromType === 'string' ? body.fromType.trim().toLowerCase() : '';
  const fromType: CloudinaryUploadType =
    fromTypeRaw === 'upload' || fromTypeRaw === 'private' || fromTypeRaw === 'authenticated'
      ? fromTypeRaw
      : targetVisibility === 'published'
        ? 'authenticated'
        : 'upload';
  const toType: CloudinaryUploadType =
    targetVisibility === 'published' ? 'upload' : 'authenticated';

  if (fromType === toType) {
    return {
      statusCode: 200,
      payload: {
        ok: true,
        publicId: publicIdResult.publicId,
        visibility: targetVisibility,
        cloudinaryType: toType,
        changed: false,
      },
    };
  }

  const resourceTypeRaw =
    typeof body.resourceType === 'string' ? body.resourceType.trim().toLowerCase() : 'image';
  const resourceType: 'image' | 'video' | 'raw' =
    resourceTypeRaw === 'video' || resourceTypeRaw === 'raw' ? resourceTypeRaw : 'image';
  const mediaId =
    typeof body.mediaId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(body.mediaId.trim())
      ? body.mediaId.trim()
      : '';

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured on the server. Missing environment variable(s): ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  if (mediaId) {
    const initCheck = resolveAdminApp('/api/media/visibility');
    if (initCheck.ok) {
      try {
        const meta = getFirebaseServerMeta();
        const firestore = getFirestoreForAdmin(initCheck.app, meta.databaseId);
        const snap = await firestore.doc(`media/${mediaId}`).get();
        if (snap.exists) {
          const storedId = String(snap.data()?.cloudinaryPublicId || snap.data()?.storagePath || '').trim();
          if (storedId && storedId !== publicIdResult.publicId) {
            return {
              statusCode: 400,
              payload: {
                ok: false,
                code: 'MEDIA_ID_MISMATCH',
                message: 'Provided mediaId does not match the specified Cloudinary publicId.',
              },
            };
          }
        }
      } catch (err) {
        logServerAdminDiagnostic({
          route: '/api/media/visibility',
          stage: 'firestore_media_verify',
          code: 'MEDIA_VERIFY_LOOKUP_FAILED',
          error: err,
          extra: { mediaId },
        });
      }
    }
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    {
      from_public_id: publicIdResult.publicId,
      invalidate: 'true',
      timestamp,
      to_public_id: publicIdResult.publicId,
      to_type: toType,
      type: fromType,
    },
    cfg.apiSecret
  );

  let secureUrl: string | undefined;
  try {
    const form = new URLSearchParams({
      from_public_id: publicIdResult.publicId,
      to_public_id: publicIdResult.publicId,
      type: fromType,
      to_type: toType,
      invalidate: 'true',
      api_key: cfg.apiKey,
      timestamp: String(timestamp),
      signature,
    });

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/rename`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );

    const payload = (await response.json().catch(() => null)) as {
      secure_url?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok) {
      logServerAdminDiagnostic({
        route: '/api/media/visibility',
        stage: 'cloudinary_rename',
        code: 'CLOUDINARY_VISIBILITY_FAILED',
        extra: { status: response.status, publicId: publicIdResult.publicId },
      });
      return {
        statusCode: 502,
        payload: {
          ok: false,
          code: 'CLOUDINARY_VISIBILITY_FAILED',
          message: payload?.error?.message || 'Failed to update Cloudinary asset visibility.',
        },
      };
    }

    secureUrl = payload?.secure_url;
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/media/visibility',
      stage: 'cloudinary_rename',
      code: 'CLOUDINARY_REQUEST_ERROR',
      error: err,
    });
    return {
      statusCode: 502,
      payload: {
        ok: false,
        code: 'CLOUDINARY_REQUEST_ERROR',
        message: 'Failed to communicate with Cloudinary rename API.',
      },
    };
  }

  if (mediaId) {
    const init = resolveAdminApp('/api/media/visibility');
    if (init.ok) {
      try {
        const meta = getFirebaseServerMeta();
        const firestore = getFirestoreForAdmin(init.app, meta.databaseId);
        await firestore.doc(`media/${mediaId}`).update({
          visibility: targetVisibility,
          cloudinaryType: toType,
          ...(secureUrl ? { url: secureUrl } : {}),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } catch (err) {
        logServerAdminDiagnostic({
          route: '/api/media/visibility',
          stage: 'firestore_metadata_update',
          code: 'MEDIA_METADATA_SYNC_FAILED',
          error: err,
          extra: { mediaId },
        });
      }
    }
  }

  return {
    statusCode: 200,
    payload: {
      ok: true,
      publicId: publicIdResult.publicId,
      visibility: targetVisibility,
      cloudinaryType: toType,
      ...(secureUrl ? { url: secureUrl } : {}),
      changed: true,
    },
  };
}

export async function handleMediaSignedUrlRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authResult = await requireVerifiedAdmin(authHeader, {
    route: '/api/media/signed-url',
  });
  if (!authResult.ok) {
    return { statusCode: authResult.statusCode, payload: authResult.payload };
  }

  const body =
    rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, unknown>) : {};
  const publicIdResult = validatePublicId(body.publicId);
  if (!publicIdResult.ok) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_PUBLIC_ID',
        message: publicIdResult.message,
      },
    };
  }

  const formatRaw =
    typeof body.format === 'string' ? body.format.trim().toLowerCase().replace(/^\./, '') : '';
  if (formatRaw && !ALLOWED_FORMATS.has(formatRaw)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_FORMAT',
        message: `Unsupported format "${formatRaw}".`,
      },
    };
  }

  const resourceTypeRaw =
    typeof body.resourceType === 'string' ? body.resourceType.trim().toLowerCase() : 'image';
  const resourceType: 'image' | 'video' | 'raw' =
    resourceTypeRaw === 'video' || resourceTypeRaw === 'raw' ? resourceTypeRaw : 'image';
  const uploadTypeRaw =
    typeof body.uploadType === 'string' ? body.uploadType.trim().toLowerCase() : 'authenticated';
  const uploadType: CloudinaryUploadType =
    uploadTypeRaw === 'upload' || uploadTypeRaw === 'private' ? uploadTypeRaw : 'authenticated';

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured on the server. Missing environment variable(s): ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  const ttlSecondsRaw =
    typeof body.ttlSeconds === 'number' && Number.isFinite(body.ttlSeconds)
      ? Math.floor(body.ttlSeconds)
      : 300;
  const ttlSeconds = Math.min(Math.max(ttlSecondsRaw, 60), 3600);
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;

  const signatureParams: Record<string, string | number> = {
    expires_at: expiresAt,
    public_id: publicIdResult.publicId,
    timestamp: Math.floor(Date.now() / 1000),
    type: uploadType,
    ...(formatRaw ? { format: formatRaw } : {}),
  };
  const signature = signCloudinaryParams(signatureParams, cfg.apiSecret);

  const queryParams = new URLSearchParams({
    public_id: publicIdResult.publicId,
    type: uploadType,
    api_key: cfg.apiKey,
    timestamp: String(signatureParams.timestamp),
    expires_at: String(expiresAt),
    signature,
    ...(formatRaw ? { format: formatRaw } : {}),
  });

  /* Return a short-lived signed download URL generated via Cloudinary secret (never exposing secret itself) */
  const signedUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/download?${queryParams.toString()}`;

  return {
    statusCode: 200,
    payload: {
      ok: true,
      signedUrl,
      expiresAt,
      ttlSeconds,
      publicId: publicIdResult.publicId,
      resourceType,
      uploadType,
    },
  };
}

export interface ListedCloudinaryResource {
  publicId: string;
  secureUrl: string;
  resourceType: 'image' | 'video' | 'raw';
  uploadType: CloudinaryUploadType;
  folder: string;
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  createdAtMs: number;
  contentType: string;
  filename: string;
}

const FORMAT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  pdf: 'application/pdf',
};

function inferMimeFromResource(resourceType: 'image' | 'video' | 'raw', format: string): string {
  const f = format.toLowerCase();
  if (FORMAT_TO_MIME[f]) return FORMAT_TO_MIME[f];
  if (resourceType === 'video') return 'video/mp4';
  if (resourceType === 'raw') return 'application/octet-stream';
  return 'image/jpeg';
}

function inferFolderAndFilename(publicId: string, format: string, assetFolder?: string): {
  folder: string;
  filename: string;
} {
  const slashIdx = publicId.lastIndexOf('/');
  const derivedFolder = slashIdx > 0 ? publicId.slice(0, slashIdx) : 'cloudinary';
  const baseName = slashIdx >= 0 ? publicId.slice(slashIdx + 1) : publicId;
  const folder = (assetFolder && assetFolder.trim()) || derivedFolder;
  const ext = format.trim().toLowerCase();
  const hasExt = ext && baseName.toLowerCase().endsWith(`.${ext}`);
  const filename = ext && !hasExt ? `${baseName}.${ext}` : baseName;
  return { folder, filename: filename.slice(0, 160) };
}

export async function handleMediaListRequest(
  authHeader: string | string[] | undefined
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authResult = await requireVerifiedAdmin(authHeader, {
    route: '/api/media/list',
  });
  if (!authResult.ok) {
    return { statusCode: authResult.statusCode, payload: authResult.payload };
  }

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 200,
      payload: {
        ok: true,
        configured: false,
        missingVars: cfg.missingVars,
        resources: [],
      },
    };
  }

  const targets: Array<{ resourceType: 'image' | 'video' | 'raw'; uploadType: CloudinaryUploadType }> = [
    { resourceType: 'image', uploadType: 'upload' },
    { resourceType: 'image', uploadType: 'authenticated' },
    { resourceType: 'video', uploadType: 'upload' },
    { resourceType: 'raw', uploadType: 'upload' },
  ];

  const authBasic = buildBasicAuthHeader(cfg.apiKey, cfg.apiSecret);
  const resources: ListedCloudinaryResource[] = [];
  const warnings: string[] = [];

  for (const target of targets) {
    let nextCursor: string | undefined;
    for (let page = 0; page < 3; page += 1) {
      const qs = new URLSearchParams({ max_results: '100' });
      if (nextCursor) qs.set('next_cursor', nextCursor);

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/resources/${target.resourceType}/${target.uploadType}?${qs.toString()}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8_000);
      try {
        const res = await fetch(endpoint, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            Authorization: authBasic,
            Accept: 'application/json',
          },
        });
        if (!res.ok) {
          /* Non-fatal: e.g. authenticated/video/raw resource types may be empty or restricted */
          if (res.status !== 404) {
            warnings.push(`${target.resourceType}/${target.uploadType}: HTTP ${res.status}`);
          }
          break;
        }
        const data = (await res.json().catch(() => null)) as {
          resources?: Array<{
            public_id?: string;
            secure_url?: string;
            url?: string;
            resource_type?: string;
            type?: string;
            format?: string;
            bytes?: number;
            width?: number;
            height?: number;
            created_at?: string;
            asset_folder?: string;
            folder?: string;
          }>;
          next_cursor?: string;
        } | null;

        const batch = Array.isArray(data?.resources) ? data.resources : [];
        for (const r of batch) {
          const publicId = typeof r.public_id === 'string' ? r.public_id.trim() : '';
          const rawUrl =
            typeof r.secure_url === 'string' && r.secure_url.trim()
              ? r.secure_url.trim()
              : typeof r.url === 'string'
                ? r.url.trim().replace(/^http:\/\//i, 'https://')
                : '';
          if (!publicId || !rawUrl) continue;

          const format = typeof r.format === 'string' ? r.format.trim().toLowerCase() : '';
          const { folder, filename } = inferFolderAndFilename(
            publicId,
            format,
            r.asset_folder || r.folder
          );
          const createdAtMs = r.created_at ? Date.parse(r.created_at) : 0;

          resources.push({
            publicId,
            secureUrl: rawUrl,
            resourceType: target.resourceType,
            uploadType: target.uploadType,
            folder,
            format,
            bytes: typeof r.bytes === 'number' && Number.isFinite(r.bytes) ? r.bytes : 0,
            width: typeof r.width === 'number' && r.width > 0 ? r.width : undefined,
            height: typeof r.height === 'number' && r.height > 0 ? r.height : undefined,
            createdAtMs: Number.isFinite(createdAtMs) ? createdAtMs : 0,
            contentType: inferMimeFromResource(target.resourceType, format),
            filename,
          });
        }

        nextCursor = typeof data?.next_cursor === 'string' && data.next_cursor.trim()
          ? data.next_cursor.trim()
          : undefined;
        if (!nextCursor) break;
      } catch (err) {
        logServerAdminDiagnostic({
          route: '/api/media/list',
          stage: 'cloudinary_list',
          code: 'CLOUDINARY_LIST_ERROR',
          error: err,
          extra: {
            resourceType: target.resourceType,
            uploadType: target.uploadType,
          },
        });
        warnings.push(`${target.resourceType}/${target.uploadType}: request failed`);
        break;
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  return {
    statusCode: 200,
    payload: {
      ok: true,
      configured: true,
      resources,
      ...(warnings.length > 0 ? { warnings } : {}),
    },
  };
}
