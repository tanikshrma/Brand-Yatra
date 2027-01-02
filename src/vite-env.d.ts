/// <reference types="vite/client" />

interface FirebaseClientEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
  databaseId: string;
}

interface PublicMediaAssetManifestEntry {
  name: string;
  url: string;
  folder: string;
  contentType: string;
  resourceType: 'image' | 'video';
  sizeBytes: number;
  format: string;
}

declare const __FIREBASE_CLIENT_CONFIG__: FirebaseClientEnvConfig;
declare const __PUBLIC_MEDIA_ASSETS__: PublicMediaAssetManifestEntry[];
