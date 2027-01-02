import type { Auth } from 'firebase/auth';

export interface MediaSignResponse {
  ok: true;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: 'image' | 'video' | 'raw';
  uploadType: 'upload' | 'private' | 'authenticated';
  maxBytes: number;
  uploadUrl: string;
}

export interface UploadedCloudinaryAsset {
  publicId: string;
  secureUrl: string;
  resourceType: 'image' | 'video' | 'raw';
  uploadType: 'upload' | 'private' | 'authenticated';
  folder: string;
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  contentType: string;
  originalFilename: string;
}

const CLIENT_ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'video/mp4',
  'video/webm',
]);

async function getIdToken(authInstance: Auth | null): Promise<string> {
  const user = authInstance?.currentUser;
  if (!user) {
    throw new Error('You must be signed in as an administrator to manage media.');
  }
  return user.getIdToken();
}

export async function fetchMediaServiceStatus(): Promise<{
  configured: boolean;
  missingVars: string[];
}> {
  const res = await fetch('/api/media/status');
  const data = (await res.json().catch(() => null)) as {
    configured?: boolean;
    missingVars?: string[];
  } | null;
  return {
    configured: Boolean(data?.configured),
    missingVars: Array.isArray(data?.missingVars) ? data.missingVars : [],
  };
}

export interface ListedCloudinaryResource {
  publicId: string;
  secureUrl: string;
  resourceType: 'image' | 'video' | 'raw';
  uploadType: 'upload' | 'private' | 'authenticated';
  folder: string;
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  createdAtMs: number;
  contentType: string;
  filename: string;
}

export async function fetchCloudinaryResources(authInstance: Auth | null): Promise<{
  configured: boolean;
  resources: ListedCloudinaryResource[];
  warnings?: string[];
}> {
  const token = await getIdToken(authInstance);
  const res = await fetch('/api/media/list', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    configured?: boolean;
    resources?: ListedCloudinaryResource[];
    warnings?: string[];
    message?: string;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.message || `Unable to list Cloudinary assets (HTTP ${res.status}).`);
  }
  return {
    configured: Boolean(data.configured),
    resources: Array.isArray(data.resources) ? data.resources : [],
    warnings: Array.isArray(data.warnings) ? data.warnings : undefined,
  };
}

export async function uploadMediaWithSignature(params: {
  auth: Auth | null;
  file: File;
  folder?: string;
  visibility?: 'published' | 'draft';
}): Promise<UploadedCloudinaryAsset> {
  const { auth, file, folder = 'brand-yatra/media', visibility = 'published' } = params;

  const contentType = (file.type || '').toLowerCase();
  if (!CLIENT_ALLOWED_TYPES.has(contentType)) {
    throw new Error(
      'Unsupported file format. Please upload JPEG, PNG, WebP, AVIF, GIF, SVG, PDF, MP4, or WebM.'
    );
  }

  const maxBytes = contentType.startsWith('video/') ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(
      `File must be smaller than ${Math.round(maxBytes / (1024 * 1024))}MB.`
    );
  }

  const token = await getIdToken(auth);
  const signRes = await fetch('/api/media/sign', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      folder,
      contentType,
      sizeBytes: file.size,
      uploadType: visibility === 'draft' ? 'authenticated' : 'upload',
    }),
  });

  const signPayload = (await signRes.json().catch(() => null)) as
    | MediaSignResponse
    | { ok: false; message?: string }
    | null;

  if (!signRes.ok || !signPayload || !signPayload.ok) {
    throw new Error(
      (signPayload && 'message' in signPayload && signPayload.message) ||
        `Unable to sign upload request (HTTP ${signRes.status}).`
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signPayload.apiKey);
  formData.append('timestamp', String(signPayload.timestamp));
  formData.append('signature', signPayload.signature);
  formData.append('folder', signPayload.folder);
  formData.append('type', signPayload.uploadType);

  const uploadRes = await fetch(signPayload.uploadUrl, {
    method: 'POST',
    body: formData,
  });
  const uploadPayload = (await uploadRes.json().catch(() => null)) as {
    public_id?: string;
    secure_url?: string;
    resource_type?: string;
    type?: string;
    format?: string;
    bytes?: number;
    width?: number;
    height?: number;
    error?: { message?: string };
  } | null;

  if (!uploadRes.ok || !uploadPayload?.public_id || !uploadPayload?.secure_url) {
    throw new Error(
      uploadPayload?.error?.message || `Cloudinary upload failed (HTTP ${uploadRes.status}).`
    );
  }

  return {
    publicId: uploadPayload.public_id,
    secureUrl: uploadPayload.secure_url,
    resourceType: signPayload.resourceType,
    uploadType: signPayload.uploadType,
    folder: signPayload.folder,
    format: String(uploadPayload.format || ''),
    bytes: Number(uploadPayload.bytes || file.size),
    width: typeof uploadPayload.width === 'number' ? uploadPayload.width : undefined,
    height: typeof uploadPayload.height === 'number' ? uploadPayload.height : undefined,
    contentType,
    originalFilename: file.name,
  };
}

export async function deleteMediaAssetServer(params: {
  auth: Auth | null;
  publicId: string;
  resourceType?: 'image' | 'video' | 'raw';
  uploadType?: 'upload' | 'private' | 'authenticated';
  mediaId?: string;
}): Promise<{ ok: true; result: string; metadataDeleted: boolean }> {
  const token = await getIdToken(params.auth);
  const res = await fetch('/api/media/delete', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      publicId: params.publicId,
      resourceType: params.resourceType || 'image',
      uploadType: params.uploadType || 'upload',
      ...(params.mediaId ? { mediaId: params.mediaId } : {}),
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    result?: string;
    metadataDeleted?: boolean;
    message?: string;
  } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.message || `Failed to delete asset (HTTP ${res.status}).`);
  }
  return {
    ok: true,
    result: data.result || 'ok',
    metadataDeleted: Boolean(data.metadataDeleted),
  };
}
