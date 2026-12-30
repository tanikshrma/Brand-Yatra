import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  getAuth,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const env =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env
    : ({} as Record<string, string | undefined>);

const envProjectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();
const hasEnvFirebaseConfig = Boolean(
  envProjectId && envProjectId !== 'remixed-project-id'
);

const hasAppletFallbackConfig = Boolean(
  firebaseAppletConfig.apiKey &&
    firebaseAppletConfig.projectId &&
    firebaseAppletConfig.projectId !== 'remixed-project-id'
);

export const firebaseConfigSource: 'env' | 'applet-config' | 'none' =
  hasEnvFirebaseConfig
    ? 'env'
    : hasAppletFallbackConfig
      ? 'applet-config'
      : 'none';

const resolvedFirebaseConfig: FirebaseOptions = hasEnvFirebaseConfig
  ? {
      apiKey: (env.VITE_FIREBASE_API_KEY || '').trim(),
      authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
      projectId: envProjectId,
      storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
      messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
      appId: (env.VITE_FIREBASE_APP_ID || '').trim(),
      ...(env.VITE_FIREBASE_MEASUREMENT_ID
        ? { measurementId: env.VITE_FIREBASE_MEASUREMENT_ID.trim() }
        : {}),
    }
  : hasAppletFallbackConfig
    ? {
        apiKey: firebaseAppletConfig.apiKey,
        authDomain: firebaseAppletConfig.authDomain,
        projectId: firebaseAppletConfig.projectId,
        storageBucket: firebaseAppletConfig.storageBucket,
        messagingSenderId: firebaseAppletConfig.messagingSenderId,
        appId: firebaseAppletConfig.appId,
        ...(firebaseAppletConfig.measurementId
          ? { measurementId: firebaseAppletConfig.measurementId }
          : {}),
      }
    : {};

export const resolvedDatabaseId = hasEnvFirebaseConfig
  ? (env.VITE_FIREBASE_DATABASE_ID || '').trim() || '(default)'
  : hasAppletFallbackConfig
    ? firebaseAppletConfig.firestoreDatabaseId || '(default)'
    : '(default)';

export const firebaseProjectMetadata = {
  projectId: resolvedFirebaseConfig.projectId || '',
  authDomain: resolvedFirebaseConfig.authDomain || '',
  storageBucket: resolvedFirebaseConfig.storageBucket || '',
  databaseId: resolvedDatabaseId,
  configSource: firebaseConfigSource,
};

export const isFirebaseConfigured = Boolean(
  resolvedFirebaseConfig.apiKey &&
    resolvedFirebaseConfig.projectId &&
    resolvedFirebaseConfig.projectId !== 'remixed-project-id'
);

const app = getApps().length ? getApp() : initializeApp(resolvedFirebaseConfig);

export const auth: Auth = getAuth(app);
export const db: Firestore =
  resolvedDatabaseId && resolvedDatabaseId !== '(default)'
    ? getFirestore(app, resolvedDatabaseId)
    : getFirestore(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export { EmailAuthProvider };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<boolean> {
  if (connectionTested || typeof window === 'undefined' || !isFirebaseConfigured) {
    return true;
  }
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client is offline).');
      return false;
    }
    return true;
  }
}
