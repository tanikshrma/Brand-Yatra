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

const apiKey = (env.VITE_FIREBASE_API_KEY || '').trim();
const authDomain = (env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
const projectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();
const storageBucket = (env.VITE_FIREBASE_STORAGE_BUCKET || '').trim();
const messagingSenderId = (env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim();
const appId = (env.VITE_FIREBASE_APP_ID || '').trim();
const measurementId = (env.VITE_FIREBASE_MEASUREMENT_ID || '').trim();

export const resolvedDatabaseId =
  (env.VITE_FIREBASE_DATABASE_ID || '').trim() || '(default)';

export const missingFirebaseEnvVars: string[] = [
  ...(!apiKey ? ['VITE_FIREBASE_API_KEY'] : []),
  ...(!authDomain ? ['VITE_FIREBASE_AUTH_DOMAIN'] : []),
  ...(!projectId ? ['VITE_FIREBASE_PROJECT_ID'] : []),
  ...(!messagingSenderId ? ['VITE_FIREBASE_MESSAGING_SENDER_ID'] : []),
  ...(!appId ? ['VITE_FIREBASE_APP_ID'] : []),
];

export const isFirebaseConfigured = Boolean(apiKey && authDomain && projectId && appId);

export const firebaseConfigSource: 'env' | 'none' = isFirebaseConfigured
  ? 'env'
  : 'none';

const resolvedFirebaseConfig: FirebaseOptions = {
  apiKey,
  authDomain,
  projectId,
  ...(storageBucket ? { storageBucket } : {}),
  ...(messagingSenderId ? { messagingSenderId } : {}),
  ...(appId ? { appId } : {}),
  ...(measurementId ? { measurementId } : {}),
};

export const firebaseProjectMetadata = {
  projectId,
  authDomain,
  storageBucket,
  databaseId: resolvedDatabaseId,
  configSource: firebaseConfigSource,
};

const app = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(resolvedFirebaseConfig)
  : null;

export const auth: Auth | null = app ? getAuth(app) : null;

export const db: Firestore = app
  ? resolvedDatabaseId && resolvedDatabaseId !== '(default)'
    ? getFirestore(app, resolvedDatabaseId)
    : getFirestore(app)
  : ({} as unknown as Firestore);

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    const missing = missingFirebaseEnvVars.length
      ? missingFirebaseEnvVars.join(', ')
      : 'VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID';
    throw new Error(
      `Firebase Authentication is not configured in this build. Missing environment variable(s): ${missing}. Add them to Vercel Environment Variables and redeploy.`
    );
  }
  return auth;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export { EmailAuthProvider };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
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
