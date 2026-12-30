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

  return {
    define: {
      __FIREBASE_CLIENT_CONFIG__: JSON.stringify(firebaseClientConfig),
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
