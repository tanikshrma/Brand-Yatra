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

declare const __FIREBASE_CLIENT_CONFIG__: FirebaseClientEnvConfig;
