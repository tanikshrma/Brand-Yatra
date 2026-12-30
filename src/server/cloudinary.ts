import crypto from 'crypto';
import { verifyFirebaseBearerToken } from './shared.ts';

const MAX_CLOUDINARY_BYTES = 10 * 1024 * 1024;
const ALLOWED_FORMATS = ['webp', 'jpg', 'jpeg', 'png', 'svg', 'avif', 'gif'];
const CLOUDINARY_ROOT_PREFIX = 'brand-yatra';

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  configured: boolean;
  missingVars: string[];
}

export function inspectCloudinaryConfig(): CloudinaryConfig {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  const missingVars: string[] = [];
  if (!cloudName) missingVars.push('CLOUDINARY_CLOUD_NAME');
  if (!apiKey) missingVars.push('CLOUDINARY_API_KEY');
  if (!apiSecret) missingVars.push('CLOUDINARY_API_SECRET');

  return {
    cloudName,
    apiKey,
    apiSecret,
    configured: missingVars.length === 0,
    missingVars,
  };
}

function sanitizeSegment(raw: string, fallback = 'general'): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function isValidCloudinaryPublicId(publicId: string): boolean {
  if (!publicId || publicId.length > 300) return false;
  if (!publicId.startsWith(`${CLOUDINARY_ROOT_PREFIX}/`)) return false;
  return /^[a-zA-Z0-9/_-]+$/.test(publicId) && !publicId.includes('..');
}

function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto
    .createHash('sha1')
    .update(`${sorted}${apiSecret}`)
    .digest('hex');
}

export function buildSignedDeliveryUrl(params: {
  cloudName: string;
  apiSecret: string;
  publicId: string;
  format?: string;
  type: 'upload' | 'private' | 'authenticated';
  version?: string | number;
}): string {
  const ext = (params.format || '').replace(/^\./, '').toLowerCase();
  const fileSuffix = ext ? `${params.publicId}.${ext}` : params.publicId;
  const versionPart = params.version ? `v${params.version}/` : '';

  if (params.type === 'upload') {
    const isSvg = ext === 'svg';
    const transform = isSvg ? '' : 'f_auto,q_auto/';
    return `https://res.cloudinary.com/${encodeURIComponent(
      params.cloudName
    )}/image/upload/${transform}${versionPart}${fileSuffix}`;
  }

  /* Private / Authenticated Cloudinary URL signature (SHA-1 base64url first 8 chars) */
  const toSign = `${fileSuffix}${params.apiSecret}`;
  const sig = crypto
    .createHash('sha1')
    .update(toSign)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .slice(0, 8);

  return `https://res.cloudinary.com/${encodeURIComponent(
    params.cloudName
  )}/image/${params.type}/s--${sig}--/${versionPart}${fileSuffix}`;
}

export function getMediaStatusPayload() {
  const cfg = inspectCloudinaryConfig();
  return {
    provider: 'cloudinary',
    configured: cfg.configured,
    missingVars: cfg.missingVars,
    maxBytes: MAX_CLOUDINARY_BYTES,
    allowedFormats: ALLOWED_FORMATS,
  };
}

export async function handleMediaSignRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authCheck = await verifyFirebaseBearerToken(authHeader);
  if (authCheck.statusCode !== 200 || !authCheck.payload.ok) {
    return {
      statusCode: authCheck.statusCode,
      payload: authCheck.payload as Record<string, unknown>,
    };
  }

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured. Missing server env vars: ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const visibility = bodyObj.visibility === 'draft' ? 'draft' : 'published';
  const safeFolder = sanitizeSegment(
    typeof bodyObj.folder === 'string' ? bodyObj.folder : 'general'
  );
  const fullFolder = `${CLOUDINARY_ROOT_PREFIX}/${visibility}/${safeFolder}`;
  const deliveryType = visibility === 'draft' ? 'private' : 'upload';
  const overwrite = Boolean(bodyObj.overwrite);
  const requestedPublicId =
    typeof bodyObj.publicId === 'string' ? bodyObj.publicId.trim() : '';

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign: Record<string, string | number> = {
    allowed_formats: ALLOWED_FORMATS.join(','),
    timestamp,
    type: deliveryType,
  };

  if (overwrite && isValidCloudinaryPublicId(requestedPublicId)) {
    paramsToSign.public_id = requestedPublicId;
    paramsToSign.overwrite = 'true';
    paramsToSign.invalidate = 'true';
  } else {
    const baseName = sanitizeSegment(
      typeof bodyObj.fileName === 'string'
        ? bodyObj.fileName.replace(/\.[^/.]+$/, '')
        : 'asset',
      'asset'
    );
    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    paramsToSign.folder = fullFolder;
    paramsToSign.public_id = `${uniqueSuffix}-${baseName}`;
  }

  const signature = signCloudinaryParams(paramsToSign, cfg.apiSecret);

  return {
    statusCode: 200,
    payload: {
      ok: true,
      cloudName: cfg.cloudName,
      apiKey: cfg.apiKey,
      signature,
      timestamp,
      folder: paramsToSign.folder || undefined,
      publicId: paramsToSign.public_id,
      type: deliveryType,
      overwrite: paramsToSign.overwrite ? 'true' : undefined,
      invalidate: paramsToSign.invalidate ? 'true' : undefined,
      allowedFormats: paramsToSign.allowed_formats,
      uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cfg.cloudName
      )}/image/upload`,
      visibility,
      maxBytes: MAX_CLOUDINARY_BYTES,
    },
  };
}

export async function handleMediaSignedUrlRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authCheck = await verifyFirebaseBearerToken(authHeader);
  if (authCheck.statusCode !== 200 || !authCheck.payload.ok) {
    return {
      statusCode: authCheck.statusCode,
      payload: authCheck.payload as Record<string, unknown>,
    };
  }

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured. Missing: ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const publicId = typeof bodyObj.publicId === 'string' ? bodyObj.publicId.trim() : '';
  const type =
    bodyObj.type === 'private' || bodyObj.type === 'authenticated'
      ? bodyObj.type
      : 'upload';
  const format = typeof bodyObj.format === 'string' ? bodyObj.format.trim() : '';
  const version =
    typeof bodyObj.version === 'string' || typeof bodyObj.version === 'number'
      ? bodyObj.version
      : undefined;

  if (!isValidCloudinaryPublicId(publicId)) {
    return {
      statusCode: 400,
      payload: { ok: false, message: 'Invalid Cloudinary public ID.' },
    };
  }

  const url = buildSignedDeliveryUrl({
    cloudName: cfg.cloudName,
    apiSecret: cfg.apiSecret,
    publicId,
    format,
    type,
    version,
  });

  return {
    statusCode: 200,
    payload: { ok: true, url, publicId, type },
  };
}

export async function handleMediaVisibilityRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authCheck = await verifyFirebaseBearerToken(authHeader);
  if (authCheck.statusCode !== 200 || !authCheck.payload.ok) {
    return {
      statusCode: authCheck.statusCode,
      payload: authCheck.payload as Record<string, unknown>,
    };
  }

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured. Missing: ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const publicId = typeof bodyObj.publicId === 'string' ? bodyObj.publicId.trim() : '';
  const fromType =
    bodyObj.fromType === 'private' || bodyObj.fromType === 'authenticated'
      ? bodyObj.fromType
      : 'upload';
  const toVisibility = bodyObj.toVisibility === 'draft' ? 'draft' : 'published';
  const toType = toVisibility === 'draft' ? 'private' : 'upload';
  const folder = sanitizeSegment(
    typeof bodyObj.folder === 'string' ? bodyObj.folder : 'general'
  );
  const format = typeof bodyObj.format === 'string' ? bodyObj.format.trim() : '';

  if (!isValidCloudinaryPublicId(publicId)) {
    return {
      statusCode: 400,
      payload: { ok: false, message: 'Invalid Cloudinary public ID.' },
    };
  }

  const fileSlug = publicId.split('/').pop() || 'asset';
  const toPublicId = `${CLOUDINARY_ROOT_PREFIX}/${toVisibility}/${folder}/${fileSlug}`;

  if (toPublicId === publicId && fromType === toType) {
    return {
      statusCode: 200,
      payload: {
        ok: true,
        publicId,
        type: toType,
        visibility: toVisibility,
        url: buildSignedDeliveryUrl({
          cloudName: cfg.cloudName,
          apiSecret: cfg.apiSecret,
          publicId,
          format,
          type: toType,
        }),
      },
    };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signParams = {
    from_public_id: publicId,
    invalidate: 'true',
    overwrite: 'true',
    timestamp,
    to_public_id: toPublicId,
    to_type: toType,
    type: fromType,
  };
  const signature = signCloudinaryParams(signParams, cfg.apiSecret);

  const form = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(signParams).map(([k, v]) => [k, String(v)])
    ),
    api_key: cfg.apiKey,
    signature,
  });

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cfg.cloudName
      )}/image/rename`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );
    const data = (await res.json().catch(() => null)) as {
      public_id?: string;
      secure_url?: string;
      version?: number;
      format?: string;
      type?: string;
      error?: { message?: string };
    } | null;

    if (!res.ok || !data?.public_id) {
      return {
        statusCode: 502,
        payload: {
          ok: false,
          message:
            data?.error?.message ||
            'Cloudinary failed to update media visibility.',
        },
      };
    }

    const nextUrl = buildSignedDeliveryUrl({
      cloudName: cfg.cloudName,
      apiSecret: cfg.apiSecret,
      publicId: data.public_id,
      format: data.format || format,
      type: toType,
      version: data.version,
    });

    return {
      statusCode: 200,
      payload: {
        ok: true,
        publicId: data.public_id,
        type: toType,
        visibility: toVisibility,
        url: nextUrl,
        format: data.format || format,
      },
    };
  } catch {
    return {
      statusCode: 502,
      payload: {
        ok: false,
        message: 'Network error while communicating with Cloudinary.',
      },
    };
  }
}

export async function handleMediaDeleteRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authCheck = await verifyFirebaseBearerToken(authHeader);
  if (authCheck.statusCode !== 200 || !authCheck.payload.ok) {
    return {
      statusCode: authCheck.statusCode,
      payload: authCheck.payload as Record<string, unknown>,
    };
  }

  const cfg = inspectCloudinaryConfig();
  if (!cfg.configured) {
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'CLOUDINARY_NOT_CONFIGURED',
        missingVars: cfg.missingVars,
        message: `Cloudinary is not configured. Missing server env vars: ${cfg.missingVars.join(', ')}.`,
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const publicId = typeof bodyObj.publicId === 'string' ? bodyObj.publicId.trim() : '';
  const type =
    bodyObj.type === 'private' || bodyObj.type === 'authenticated'
      ? bodyObj.type
      : 'upload';

  if (!isValidCloudinaryPublicId(publicId)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        message: 'Invalid Cloudinary public ID. Only Brand Yatra CMS assets can be deleted.',
      },
    };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signParams = {
    invalidate: 'true',
    public_id: publicId,
    timestamp,
    type,
  };
  const signature = signCloudinaryParams(signParams, cfg.apiSecret);

  const form = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(signParams).map(([k, v]) => [k, String(v)])
    ),
    api_key: cfg.apiKey,
    signature,
  });

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cfg.cloudName
      )}/image/destroy`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      }
    );
    const data = (await res.json().catch(() => null)) as {
      result?: string;
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      return {
        statusCode: 502,
        payload: {
          ok: false,
          message:
            data?.error?.message || 'Failed to delete asset from Cloudinary.',
        },
      };
    }

    return {
      statusCode: 200,
      payload: {
        ok: true,
        result: data?.result || 'ok',
        publicId,
      },
    };
  } catch {
    return {
      statusCode: 502,
      payload: {
        ok: false,
        message: 'Network error while deleting asset from Cloudinary.',
      },
    };
  }
}
