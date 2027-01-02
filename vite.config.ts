import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig, loadEnv} from 'vite';

const rootDir =
  typeof import.meta.dirname === 'string'
    ? import.meta.dirname
    : path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({mode}) => {
  // Load env values on the build side only; Vite's default envPrefix remains 'VITE_'
  // so no unprefixed server secrets are ever auto-exposed to client code.
  const env = loadEnv(mode, rootDir, '');
  const readEnv = (key: string) =>
    (process.env[key] ?? env[key] ?? '').trim();

  // Explicit allowlist of public Firebase Web SDK client fields ONLY.
  // Never include FIREBASE_SERVICE_ACCOUNT_KEY, ADMIN_BOOTSTRAP_EMAIL,
  // CLOUDINARY_API_SECRET, RESEND_API_KEY, or other server secrets here.
  const firebaseClientConfig = {
    apiKey: readEnv('FIREBASE_API_KEY'),
    authDomain: readEnv('FIREBASE_AUTH_DOMAIN'),
    projectId: readEnv('FIREBASE_PROJECT_ID'),
    storageBucket: readEnv('FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: readEnv('FIREBASE_MESSAGING_SENDER_ID'),
    appId: readEnv('FIREBASE_APP_ID'),
    measurementId: readEnv('FIREBASE_MEASUREMENT_ID'),
    databaseId: readEnv('FIREBASE_DATABASE_ID') || '(default)',
  };

  const PUBLIC_MEDIA_EXT_MIME: Record<string, { mime: string; resourceType: 'image' | 'video' }> = {
    '.jpg': { mime: 'image/jpeg', resourceType: 'image' },
    '.jpeg': { mime: 'image/jpeg', resourceType: 'image' },
    '.png': { mime: 'image/png', resourceType: 'image' },
    '.webp': { mime: 'image/webp', resourceType: 'image' },
    '.avif': { mime: 'image/avif', resourceType: 'image' },
    '.gif': { mime: 'image/gif', resourceType: 'image' },
    '.svg': { mime: 'image/svg+xml', resourceType: 'image' },
    '.mp4': { mime: 'video/mp4', resourceType: 'video' },
    '.webm': { mime: 'video/webm', resourceType: 'video' },
  };

  const scanPublicMediaAssets = () => {
    const publicDir = path.resolve(rootDir, 'public');
    const results: Array<{
      name: string;
      url: string;
      folder: string;
      contentType: string;
      resourceType: 'image' | 'video';
      sizeBytes: number;
      format: string;
    }> = [];
    const allowedRoots = ['assets/brandyatra', 'brand', 'images'];

    const walk = (absDir: string) => {
      if (!fs.existsSync(absDir)) return;
      for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
        const full = path.join(absDir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === 'aistudio') continue;
          walk(full);
          continue;
        }
        if (entry.name.startsWith('.')) continue;
        const ext = path.extname(entry.name).toLowerCase();
        const spec = PUBLIC_MEDIA_EXT_MIME[ext];
        if (!spec) continue;
        const rel = path.relative(publicDir, full).replace(/\\/g, '/');
        const encodedUrl = `/${rel.split('/').map((seg) => encodeURIComponent(seg)).join('/')}`;
        const folder = `public/${path.posix.dirname(rel)}`;
        const stats = fs.statSync(full);
        results.push({
          name: entry.name,
          url: encodedUrl,
          folder,
          contentType: spec.mime,
          resourceType: spec.resourceType,
          sizeBytes: stats.size,
          format: ext.slice(1),
        });
      }
    };

    for (const sub of allowedRoots) {
      walk(path.join(publicDir, sub));
    }
    return results.sort((a, b) => a.url.localeCompare(b.url));
  };

  const publicMediaAssets = scanPublicMediaAssets();

  return {
    define: {
      __FIREBASE_CLIENT_CONFIG__: JSON.stringify(firebaseClientConfig),
      __PUBLIC_MEDIA_ASSETS__: JSON.stringify(publicMediaAssets),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis')) {
              return 'vendor-motion';
            }
            if (id.includes('/src/data/services') || id.includes('/src/data/articles') || id.includes('/src/data/projects')) {
              return 'content-archive';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
