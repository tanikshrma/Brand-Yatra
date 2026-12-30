export const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB (Cloudinary Free Tier image limit)

export const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/svg+xml',
  'image/avif',
  'image/gif',
]);

export const DEFAULT_MEDIA_FOLDERS = [
  'general',
  'home',
  'services',
  'work',
  'clients',
  'insights',
] as const;

export function isCloudinaryUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return /^https:\/\/res\.cloudinary\.com\//.test(url);
}

function isSvgUrl(url: string): boolean {
  return /\.svg(?:[?#]|$)/i.test(url);
}

export function getOptimizedImageUrl(
  url: string,
  options?: {
    width?: number;
    height?: number;
    quality?: 'auto' | number;
    format?: 'auto' | 'webp' | 'avif';
    crop?: 'limit' | 'fill' | 'scale' | 'fit';
  }
): string {
  if (!url || !isCloudinaryUrl(url) || isSvgUrl(url)) {
    return url;
  }

  /* Leave private/authenticated signed URLs untouched so their signature stays valid */
  if (/\/image\/(private|authenticated)\/s--[^/]+--/.test(url)) {
    return url;
  }

  const marker = '/image/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;

  const parts: string[] = [];
  parts.push(`f_${options?.format || 'auto'}`);
  parts.push(`q_${options?.quality ?? 'auto'}`);
  if (options?.width && options.width > 0) {
    parts.push(`w_${Math.round(options.width)}`);
  }
  if (options?.height && options.height > 0) {
    parts.push(`h_${Math.round(options.height)}`);
  }
  if (options?.crop || options?.width || options?.height) {
    parts.push(`c_${options?.crop || 'limit'}`);
  }
  const transform = parts.join(',');

  const prefix = url.slice(0, idx + marker.length);
  const rest = url.slice(idx + marker.length);

  /* Replace existing leading f_auto/q_auto transform segment if present */
  const versionMatch = rest.match(/(v\d+\/.*)$/);
  if (versionMatch && !rest.startsWith('v')) {
    return `${prefix}${transform}/${versionMatch[1]}`;
  }
  return `${prefix}${transform}/${rest}`;
}

export function getResponsiveSrcSet(
  url: string,
  widths: number[] = [480, 768, 1280, 1920]
): string | undefined {
  if (!url || !isCloudinaryUrl(url) || isSvgUrl(url)) {
    return undefined;
  }
  if (/\/image\/(private|authenticated)\/s--[^/]+--/.test(url)) {
    return undefined;
  }
  return widths
    .map((w) => `${getOptimizedImageUrl(url, { width: w, crop: 'limit' })} ${w}w`)
    .join(', ');
}
