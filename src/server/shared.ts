import { getApps, initializeApp, cert, type App, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { validateContactPayload } from '../data/contact.ts';
import { SERVICES_LIST } from '../data/services.ts';
import { getPublishedProjects } from '../data/projects.ts';
import { getPublishedArticles } from '../data/articles.ts';

interface RateBucket {
  count: number;
  resetAt: number;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const ipBuckets = new Map<string, RateBucket>();

interface CachedFirebaseMeta {
  projectId: string;
  databaseId: string;
  bootstrapEmail: string;
  hasServiceAccount: boolean;
}

let adminAppInstance: App | null = null;

export function getFirebaseServerMeta(): CachedFirebaseMeta {
  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const databaseId =
    (process.env.FIREBASE_DATABASE_ID || '').trim() || '(default)';
  const bootstrapEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || '')
    .trim()
    .toLowerCase();
  const hasServiceAccount = Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim()
  );

  return {
    projectId,
    databaseId,
    bootstrapEmail,
    hasServiceAccount,
  };
}

export function getFirestoreForAdmin(app: App, databaseId: string) {
  return databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);
}

function isValidFirebaseUid(uid: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(uid);
}

type AdminInitResult =
  | {
      ok: true;
      app: App;
      meta: CachedFirebaseMeta;
      credentialMode: 'service_account' | 'adc_or_project_id';
    }
  | {
      ok: false;
      statusCode: number;
      code:
        | 'FIREBASE_PROJECT_ID_MISSING'
        | 'FIREBASE_SERVICE_ACCOUNT_INVALID'
        | 'FIREBASE_PROJECT_MISMATCH'
        | 'FIREBASE_ADMIN_INIT_FAILED';
      message: string;
      meta: CachedFirebaseMeta;
    };

function sanitizeDiagMessage(input: unknown): string {
  const raw = input instanceof Error ? input.message : String(input || 'Unknown error');
  return raw
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED_PRIVATE_KEY]')
    .replace(/"private_key"\s*:\s*"[^"]*"/gi, '"private_key":"[REDACTED]"')
    .replace(/(api_secret|cloudinary_api_secret|cron_secret|resend_api_key|smtp_pass)\s*[=:]\s*[^\s&"',}]+/gi, '$1=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, '[REDACTED_JWT]')
    .slice(0, 300);
}

function getErrorCodeString(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code: unknown }).code || '');
  }
  return '';
}

export function logServerAdminDiagnostic(params: {
  route: string;
  stage: string;
  code: string;
  error?: unknown;
  meta?: Partial<CachedFirebaseMeta>;
  extra?: Record<string, string | number | boolean | undefined>;
}): void {
  const entry = {
    scope: 'brand-yatra-admin-api',
    route: params.route,
    stage: params.stage,
    code: params.code,
    projectId: params.meta?.projectId || undefined,
    databaseId: params.meta?.databaseId || undefined,
    hasServiceAccount: params.meta?.hasServiceAccount,
    errorCode: params.error ? getErrorCodeString(params.error) || undefined : undefined,
    errorName: params.error instanceof Error ? params.error.name : undefined,
    errorMessage: params.error ? sanitizeDiagMessage(params.error) : undefined,
    ...(params.extra || {}),
  };
  console.error(JSON.stringify(entry));
}

function parseServiceAccountKey(rawInput: string):
  | {
      ok: true;
      serviceAccount: ServiceAccount & {
        projectId: string;
        clientEmail: string;
        privateKey: string;
      };
      format: 'json' | 'quoted_json' | 'base64';
    }
  | { ok: false; reason: string } {
  let candidate = rawInput.trim();
  let format: 'json' | 'quoted_json' | 'base64' = 'json';
  let parsed: unknown;
  let parseSucceeded = false;

  /* Try direct JSON.parse first (handles standard JSON and JSON-stringified strings) */
  try {
    parsed = JSON.parse(candidate);
    if (typeof parsed === 'string') {
      parsed = JSON.parse(parsed);
      format = 'quoted_json';
    }
    parseSucceeded = true;
  } catch {
    /* Fall through to outer-quote stripping or base64 decoding */
  }

  if (
    !parseSucceeded &&
    ((candidate.startsWith('"') && candidate.endsWith('"')) ||
      (candidate.startsWith("'") && candidate.endsWith("'")))
  ) {
    candidate = candidate.slice(1, -1).trim();
    format = 'quoted_json';
    try {
      parsed = JSON.parse(candidate);
      if (typeof parsed === 'string') {
        parsed = JSON.parse(parsed);
      }
      parseSucceeded = true;
    } catch {
      /* Fall through to error or base64 decoding */
    }
  }

  if (!parseSucceeded) {
    if (!candidate.startsWith('{')) {
      try {
        const decoded = Buffer.from(candidate, 'base64').toString('utf8').trim();
        parsed = JSON.parse(decoded);
        format = 'base64';
        parseSucceeded = true;
      } catch {
        return {
          ok: false,
          reason:
            'FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON or base64-encoded JSON.',
        };
      }
    } else {
      return {
        ok: false,
        reason:
          'FIREBASE_SERVICE_ACCOUNT_KEY failed JSON parsing. Ensure it is valid single-line JSON with escaped \\n newlines in private_key.',
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      reason: 'FIREBASE_SERVICE_ACCOUNT_KEY must decode to a JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const projectId =
    typeof obj.project_id === 'string' ? obj.project_id.trim() : '';
  const clientEmail =
    typeof obj.client_email === 'string' ? obj.client_email.trim() : '';
  const rawPrivateKey =
    typeof obj.private_key === 'string' ? obj.private_key : '';
  const normalizedPrivateKey = rawPrivateKey
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n');

  if (!projectId || !clientEmail || !normalizedPrivateKey) {
    const missingFields = [
      ...(!projectId ? ['project_id'] : []),
      ...(!clientEmail ? ['client_email'] : []),
      ...(!normalizedPrivateKey ? ['private_key'] : []),
    ];
    return {
      ok: false,
      reason: `FIREBASE_SERVICE_ACCOUNT_KEY is missing required field(s): ${missingFields.join(', ')}.`,
    };
  }

  if (!normalizedPrivateKey.includes('BEGIN ') || !normalizedPrivateKey.includes('PRIVATE KEY')) {
    return {
      ok: false,
      reason:
        'FIREBASE_SERVICE_ACCOUNT_KEY.private_key is not a valid PEM private key.',
    };
  }

  return {
    ok: true,
    format,
    serviceAccount: {
      projectId,
      clientEmail,
      privateKey: normalizedPrivateKey,
    },
  };
}

export function resolveAdminApp(route: string): AdminInitResult {
  const meta = getFirebaseServerMeta();
  if (!meta.projectId) {
    logServerAdminDiagnostic({
      route,
      stage: 'config_check',
      code: 'FIREBASE_PROJECT_ID_MISSING',
      meta,
    });
    return {
      ok: false,
      statusCode: 503,
      code: 'FIREBASE_PROJECT_ID_MISSING',
      message:
        'Server Firebase configuration is missing FIREBASE_PROJECT_ID (expected brand-yatra). Add it to Vercel Environment Variables and redeploy.',
      meta,
    };
  }

  const rawSa = (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim();
  const parsedSa = rawSa ? parseServiceAccountKey(rawSa) : null;

  if (parsedSa && !parsedSa.ok) {
    logServerAdminDiagnostic({
      route,
      stage: 'parse_service_account',
      code: 'FIREBASE_SERVICE_ACCOUNT_INVALID',
      meta,
      extra: { detail: parsedSa.reason },
    });
    return {
      ok: false,
      statusCode: 503,
      code: 'FIREBASE_SERVICE_ACCOUNT_INVALID',
      message: parsedSa.reason,
      meta,
    };
  }

  if (
    parsedSa &&
    parsedSa.ok &&
    parsedSa.serviceAccount.projectId !== meta.projectId
  ) {
    logServerAdminDiagnostic({
      route,
      stage: 'project_match_check',
      code: 'FIREBASE_PROJECT_MISMATCH',
      meta,
      extra: { serviceAccountProjectId: parsedSa.serviceAccount.projectId },
    });
    return {
      ok: false,
      statusCode: 503,
      code: 'FIREBASE_PROJECT_MISMATCH',
      message: `FIREBASE_SERVICE_ACCOUNT_KEY belongs to project "${parsedSa.serviceAccount.projectId}", which does not match FIREBASE_PROJECT_ID "${meta.projectId}".`,
      meta,
    };
  }

  if (adminAppInstance) {
    return {
      ok: true,
      app: adminAppInstance,
      meta,
      credentialMode: parsedSa ? 'service_account' : 'adc_or_project_id',
    };
  }

  const existing = getApps();
  if (existing.length > 0) {
    adminAppInstance = existing[0];
    return {
      ok: true,
      app: adminAppInstance,
      meta,
      credentialMode: parsedSa ? 'service_account' : 'adc_or_project_id',
    };
  }

  try {
    if (parsedSa && parsedSa.ok) {
      adminAppInstance = initializeApp({
        credential: cert(parsedSa.serviceAccount),
        projectId: meta.projectId,
      });
      return {
        ok: true,
        app: adminAppInstance,
        meta,
        credentialMode: 'service_account',
      };
    }

    adminAppInstance = initializeApp({ projectId: meta.projectId });
    return {
      ok: true,
      app: adminAppInstance,
      meta,
      credentialMode: 'adc_or_project_id',
    };
  } catch (err) {
    logServerAdminDiagnostic({
      route,
      stage: 'initialize_app',
      code: 'FIREBASE_ADMIN_INIT_FAILED',
      error: err,
      meta,
      extra: { saFormat: parsedSa?.ok ? parsedSa.format : undefined },
    });
    return {
      ok: false,
      statusCode: 503,
      code: 'FIREBASE_ADMIN_INIT_FAILED',
      message:
        'Firebase Admin SDK initialization failed. Check FIREBASE_SERVICE_ACCOUNT_KEY and FIREBASE_PROJECT_ID in Vercel Environment Variables.',
      meta,
    };
  }
}

function isIamOrCredentialError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const code = getErrorCodeString(error);
  return (
    code === '7' ||
    code.includes('permission-denied') ||
    code.includes('insufficient-permission') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Could not load the default credentials') ||
    msg.includes('insufficient authentication scopes') ||
    msg.includes('Credential implementation provided') ||
    msg.includes('Unable to detect a Project Id')
  );
}

function classifyVerifyIdTokenError(
  error: unknown,
  meta: CachedFirebaseMeta
): { statusCode: number; code: string; message: string } {
  const errCode = getErrorCodeString(error);
  const rawMsg = error instanceof Error ? error.message : String(error || '');

  if (errCode === 'auth/id-token-expired') {
    return {
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
      message: 'Your Firebase ID token has expired. Please refresh your session or sign in again.',
    };
  }
  if (errCode === 'auth/id-token-revoked') {
    return {
      statusCode: 401,
      code: 'TOKEN_REVOKED',
      message: 'Your Firebase session has been revoked. Please sign in again.',
    };
  }
  if (
    rawMsg.includes('incorrect "aud"') ||
    rawMsg.includes('audience') ||
    (rawMsg.includes('project ID') && rawMsg.includes('Firebase ID token'))
  ) {
    return {
      statusCode: 401,
      code: 'TOKEN_AUDIENCE_MISMATCH',
      message: `Firebase ID token audience does not match server FIREBASE_PROJECT_ID ("${meta.projectId}"). Verify frontend and backend use the same Firebase project.`,
    };
  }
  if (isIamOrCredentialError(error)) {
    return {
      statusCode: 503,
      code: 'SERVER_IAM_REQUIRED',
      message:
        'Firebase Admin SDK lacks credentials or project ID to verify ID tokens. Configure FIREBASE_SERVICE_ACCOUNT_KEY and FIREBASE_PROJECT_ID in Vercel Environment Variables.',
    };
  }
  return {
    statusCode: 401,
    code: 'TOKEN_INVALID',
    message: 'Invalid or expired Firebase ID token.',
  };
}

export function extractClientIp(
  forwardedHeader: string | string[] | undefined,
  remoteAddress: string | undefined
): string {
  if (typeof forwardedHeader === 'string' && forwardedHeader.length > 0) {
    return forwardedHeader.split(',')[0].trim();
  }
  if (Array.isArray(forwardedHeader) && forwardedHeader.length > 0) {
    return forwardedHeader[0].split(',')[0].trim();
  }
  return remoteAddress || 'unknown';
}

export function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipBuckets.size > 500) {
    for (const [key, bucket] of ipBuckets.entries()) {
      if (bucket.resetAt <= now) ipBuckets.delete(key);
    }
  }

  const existing = ipBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }

  if (existing.count >= RATE_MAX_REQUESTS) {
    return true;
  }

  existing.count += 1;
  return false;
}

export function escapeXmlOrHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isPlaceholderEnvValue(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  const upper = trimmed.toUpperCase();
  return (
    upper.startsWith('YOUR_') ||
    upper.startsWith('MY_') ||
    upper === 'REPLACE_ME' ||
    upper.includes('XXXX')
  );
}

export function inspectEmailProviderConfig(): {
  configured: boolean;
  missingVars: string[];
  apiKey: string;
  toEmail: string;
  fromEmail: string;
} {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const toEmail = (process.env.CONTACT_TO_EMAIL || '').trim();
  const fromEmail = (process.env.CONTACT_FROM_EMAIL || '').trim();

  const missingVars: string[] = [];
  if (isPlaceholderEnvValue(apiKey)) missingVars.push('RESEND_API_KEY');
  if (isPlaceholderEnvValue(toEmail)) missingVars.push('CONTACT_TO_EMAIL');
  if (isPlaceholderEnvValue(fromEmail)) missingVars.push('CONTACT_FROM_EMAIL');

  return {
    configured: missingVars.length === 0,
    missingVars,
    apiKey,
    toEmail,
    fromEmail,
  };
}

export function resolveRequestOrigin(params: {
  forwardedProto?: string | string[];
  hostHeader?: string | string[];
  protocol?: string;
  fallbackPort?: number;
}): string {
  const configuredAppUrl = (process.env.APP_URL || '').trim();
  if (configuredAppUrl && !isPlaceholderEnvValue(configuredAppUrl)) {
    return configuredAppUrl.replace(/\/+$/, '');
  }

  const protoRaw = Array.isArray(params.forwardedProto)
    ? params.forwardedProto[0]
    : params.forwardedProto;
  const proto =
    typeof protoRaw === 'string' && protoRaw.length > 0
      ? protoRaw.split(',')[0].trim()
      : params.protocol || 'https';

  const hostRaw = Array.isArray(params.hostHeader)
    ? params.hostHeader[0]
    : params.hostHeader;
  const host =
    typeof hostRaw === 'string' && hostRaw.length > 0
      ? hostRaw
      : `localhost:${params.fallbackPort ?? 3000}`;

  return `${proto}://${host}`;
}

export async function verifyFirebaseBearerToken(
  authHeader: string | string[] | undefined
): Promise<{
  statusCode: number;
  payload: {
    ok: boolean;
    code?: string;
    uid?: string;
    email?: string;
    emailVerified?: boolean;
    role?: string;
    claimsVerified?: boolean;
    adminVerified?: boolean;
    needsBootstrap?: boolean;
    credentialMode?: 'service_account' | 'adc_or_project_id';
    projectId?: string;
    databaseId?: string;
    message: string;
  };
}> {
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'MISSING_AUTH_HEADER',
        message: 'Missing or invalid Authorization Bearer token.',
      },
    };
  }

  const token = headerStr.slice('Bearer '.length).trim();
  if (!token) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'EMPTY_TOKEN',
        message: 'Empty Firebase ID token.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/verify');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        projectId: init.meta.projectId || undefined,
        databaseId: init.meta.databaseId,
        message: init.message,
      },
    };
  }

  const { app, meta, credentialMode } = init;
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(token);
  } catch (err) {
    const classified = classifyVerifyIdTokenError(err, meta);
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'verify_id_token',
      code: classified.code,
      error: err,
      meta,
      extra: { credentialMode },
    });
    return {
      statusCode: classified.statusCode,
      payload: {
        ok: false,
        code: classified.code,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: classified.message,
      },
    };
  }

  const email = (decoded.email || '').toLowerCase();

  if (!decoded.email_verified || !email) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'EMAIL_UNVERIFIED',
        uid: decoded.uid,
        email,
        emailVerified: false,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: 'Firebase account email must be verified before accessing the CMS.',
      },
    };
  }

  const claimRole =
    decoded.admin === true &&
    (decoded.role === 'super_admin' || decoded.role === 'editor')
      ? String(decoded.role)
      : undefined;
  let role: string | undefined = claimRole;
  let claimsVerified = Boolean(claimRole);
  let adminVerified = Boolean(claimRole);
  let deactivated = false;
  let invalidRole = false;
  let uidMismatch = false;
  let firestoreChecked = false;
  let adminDocExists = false;
  let firestoreLookupCode: 'FIRESTORE_IAM_UNAVAILABLE' | 'FIRESTORE_LOOKUP_FAILED' | null = null;

  try {
    const firestore = getFirestoreForAdmin(app, meta.databaseId);
    const adminSnap = await firestore.doc(`admins/${decoded.uid}`).get();
    firestoreChecked = true;
    adminDocExists = adminSnap.exists;
    if (adminSnap.exists) {
      const data = adminSnap.data();
      const storedUid =
        typeof data?.uid === 'string' ? data.uid.trim() : '';
      if (storedUid && storedUid !== decoded.uid) {
        uidMismatch = true;
        adminVerified = false;
        claimsVerified = false;
      } else if (data?.active === true) {
        const docRole =
          data.role === 'super_admin' || data.role === 'editor'
            ? String(data.role)
            : undefined;
        if (docRole) {
          role = docRole;
          adminVerified = true;
        } else if (!claimRole) {
          invalidRole = true;
          adminVerified = false;
        }
      } else {
        deactivated = true;
        adminVerified = false;
        claimsVerified = false;
      }
    }
  } catch (err) {
    const lookupCode = isIamOrCredentialError(err)
      ? 'FIRESTORE_IAM_UNAVAILABLE'
      : 'FIRESTORE_LOOKUP_FAILED';
    firestoreLookupCode = lookupCode;
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'firestore_admin_lookup',
      code: lookupCode,
      error: err,
      meta,
      extra: {
        credentialMode,
        hasCustomClaim: Boolean(claimRole),
      },
    });
    /* Strict security: Firestore permission/IAM errors never grant admin access */
  }

  if (uidMismatch) {
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'admin_authorization_check',
      code: 'ADMIN_UID_MISMATCH',
      meta,
      extra: { uid: decoded.uid, credentialMode },
    });
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'ADMIN_UID_MISMATCH',
        uid: decoded.uid,
        email,
        emailVerified: true,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: 'Administrator profile UID does not match the signed-in Firebase Auth account.',
      },
    };
  }

  if (deactivated) {
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'admin_authorization_check',
      code: 'ADMIN_DEACTIVATED',
      meta,
      extra: { uid: decoded.uid, credentialMode },
    });
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'ADMIN_DEACTIVATED',
        uid: decoded.uid,
        email,
        emailVerified: true,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: 'This administrator account has been deactivated.',
      },
    };
  }

  if (invalidRole) {
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'admin_authorization_check',
      code: 'ADMIN_ROLE_INVALID',
      meta,
      extra: { uid: decoded.uid, credentialMode },
    });
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'ADMIN_ROLE_INVALID',
        uid: decoded.uid,
        email,
        emailVerified: true,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: 'Administrator profile is missing a valid role ("super_admin" or "editor").',
      },
    };
  }

  if (!adminVerified) {
    if (!firestoreChecked && firestoreLookupCode === 'FIRESTORE_IAM_UNAVAILABLE') {
      return {
        statusCode: 503,
        payload: {
          ok: false,
          code: 'FIRESTORE_IAM_UNAVAILABLE',
          uid: decoded.uid,
          email,
          emailVerified: true,
          claimsVerified: false,
          adminVerified: false,
          needsBootstrap: false,
          credentialMode,
          projectId: meta.projectId,
          databaseId: meta.databaseId,
          message:
            'Server Firebase Admin SDK lacks Firestore permissions. Configure a valid FIREBASE_SERVICE_ACCOUNT_KEY with Cloud Datastore User and Firebase Authentication Admin roles.',
        },
      };
    }

    const hasBootstrapEmailConfigured = Boolean(meta.bootstrapEmail);
    const emailMatchesBootstrap =
      hasBootstrapEmailConfigured && email === meta.bootstrapEmail;

    let otherActiveSuperAdminExists = false;
    if (emailMatchesBootstrap && firestoreChecked) {
      try {
        const firestore = getFirestoreForAdmin(app, meta.databaseId);
        const existingSupers = await firestore
          .collection('admins')
          .where('role', '==', 'super_admin')
          .limit(10)
          .get();
        otherActiveSuperAdminExists = existingSupers.docs.some(
          (d) => d.id !== decoded.uid && d.data()?.active === true
        );
      } catch {
        otherActiveSuperAdminExists = false;
      }
    }

    const isBootstrapCandidate =
      emailMatchesBootstrap && firestoreChecked && !otherActiveSuperAdminExists;
    const denialCode = isBootstrapCandidate
      ? 'BOOTSTRAP_REQUIRED'
      : otherActiveSuperAdminExists
        ? 'SUPER_ADMIN_EXISTS'
        : firestoreChecked
          ? 'ADMIN_NOT_AUTHORIZED'
          : 'ADMIN_CLAIMS_MISSING';
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'admin_authorization_check',
      code: denialCode,
      meta,
      extra: {
        uid: decoded.uid,
        credentialMode,
        firestoreChecked,
        adminDocExists,
        hasCustomClaim: Boolean(claimRole),
        hasBootstrapEmailConfigured,
        emailMatchesBootstrap,
        otherActiveSuperAdminExists,
      },
    });
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: denialCode,
        uid: decoded.uid,
        email,
        emailVerified: true,
        claimsVerified: false,
        adminVerified: false,
        needsBootstrap: isBootstrapCandidate,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: isBootstrapCandidate
          ? `Super admin account is ready to activate. Click "Activate Super Admin Account" to initialize ${email}.`
          : otherActiveSuperAdminExists
            ? 'An active Super Administrator already exists. Ask that Super Admin to invite your account from Admin Users & Roles.'
            : firestoreChecked
              ? 'Signed-in user does not have an active administrator profile or custom claims.'
              : 'Administrator custom claims are missing on this token. Ask a Super Admin to authorize and sync your role.',
      },
    };
  }

  if (!role) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'ADMIN_ROLE_INVALID',
        uid: decoded.uid,
        email,
        emailVerified: true,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: 'Administrator account is missing a valid role.',
      },
    };
  }

  return {
    statusCode: 200,
    payload: {
      ok: true,
      uid: decoded.uid,
      email,
      emailVerified: true,
      role,
      claimsVerified,
      adminVerified: true,
      credentialMode,
      projectId: meta.projectId,
      databaseId: meta.databaseId,
      message: claimsVerified
        ? `Server verified custom claims (${role}) for ${email} (${meta.projectId} / ${meta.databaseId}).`
        : `Server verified active admin profile (${role}) for ${email} (${meta.projectId} / ${meta.databaseId}).`,
    },
  };
}

export async function requireVerifiedAdmin(
  authHeader: string | string[] | undefined,
  options: {
    requiredRole?: 'super_admin' | 'editor';
    route: string;
  }
): Promise<
  | {
      ok: true;
      uid: string;
      email: string;
      role: 'super_admin' | 'editor';
      projectId: string;
      databaseId: string;
      claimsVerified: boolean;
    }
  | {
      ok: false;
      statusCode: number;
      payload: Record<string, unknown>;
    }
> {
  const result = await verifyFirebaseBearerToken(authHeader);
  if (!result.payload.ok || result.statusCode !== 200) {
    return {
      ok: false,
      statusCode: result.statusCode,
      payload: result.payload,
    };
  }

  const role =
    result.payload.role === 'super_admin' || result.payload.role === 'editor'
      ? result.payload.role
      : null;
  if (!role || !result.payload.uid || !result.payload.email) {
    return {
      ok: false,
      statusCode: 403,
      payload: {
        ok: false,
        code: 'ADMIN_ROLE_INVALID',
        message: 'Verified administrator session is missing a valid role.',
      },
    };
  }

  if (options.requiredRole === 'super_admin' && role !== 'super_admin') {
    logServerAdminDiagnostic({
      route: options.route,
      stage: 'rbac_check',
      code: 'SUPER_ADMIN_REQUIRED',
      extra: { uid: result.payload.uid, role },
    });
    return {
      ok: false,
      statusCode: 403,
      payload: {
        ok: false,
        code: 'SUPER_ADMIN_REQUIRED',
        message: 'This action requires a Super Administrator account.',
      },
    };
  }

  return {
    ok: true,
    uid: result.payload.uid,
    email: result.payload.email,
    role,
    projectId: result.payload.projectId || '',
    databaseId: result.payload.databaseId || '(default)',
    claimsVerified: Boolean(result.payload.claimsVerified),
  };
}

export async function bootstrapSuperAdmin(
  authHeader: string | string[] | undefined
): Promise<{
  statusCode: number;
  payload: Record<string, unknown>;
}> {
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'MISSING_AUTH_HEADER',
        message: 'Missing or invalid Authorization Bearer token.',
      },
    };
  }

  const token = headerStr.slice('Bearer '.length).trim();
  if (!token) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'EMPTY_TOKEN',
        message: 'Empty Firebase ID token.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/bootstrap');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        projectId: init.meta.projectId || undefined,
        databaseId: init.meta.databaseId,
        message: init.message,
      },
    };
  }

  const { app, meta, credentialMode } = init;
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(token);
  } catch (err) {
    const classified = classifyVerifyIdTokenError(err, meta);
    logServerAdminDiagnostic({
      route: '/api/admin/bootstrap',
      stage: 'verify_id_token',
      code: classified.code,
      error: err,
      meta,
      extra: { credentialMode },
    });
    return {
      statusCode: classified.statusCode,
      payload: {
        ok: false,
        code: classified.code,
        message: classified.message,
      },
    };
  }

  const email = (decoded.email || '').trim().toLowerCase();
  if (!decoded.email_verified || !email) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'EMAIL_UNVERIFIED',
        message:
          'Email verification is required before bootstrapping the super administrator.',
      },
    };
  }

  if (!meta.bootstrapEmail) {
    logServerAdminDiagnostic({
      route: '/api/admin/bootstrap',
      stage: 'config_check',
      code: 'BOOTSTRAP_EMAIL_NOT_CONFIGURED',
      meta,
      extra: { credentialMode },
    });
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'BOOTSTRAP_EMAIL_NOT_CONFIGURED',
        message:
          'Server environment variable ADMIN_BOOTSTRAP_EMAIL is not configured. Set it on the server to authorize the initial super administrator.',
      },
    };
  }

  if (email !== meta.bootstrapEmail) {
    logServerAdminDiagnostic({
      route: '/api/admin/bootstrap',
      stage: 'bootstrap_email_check',
      code: 'BOOTSTRAP_EMAIL_MISMATCH',
      meta,
      extra: { uid: decoded.uid, credentialMode },
    });
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'BOOTSTRAP_EMAIL_MISMATCH',
        message: 'Only the configured ADMIN_BOOTSTRAP_EMAIL account can run bootstrap.',
      },
    };
  }

  let stage = 'bootstrap_firestore_query';
  try {
    const authAdmin = getAuth(app);
    const firestore = getFirestoreForAdmin(app, meta.databaseId);

    const userRecord = await authAdmin.getUser(decoded.uid);
    const displayName = (
      userRecord.displayName ||
      (typeof decoded.name === 'string' ? decoded.name : '') ||
      'Brand Yatra Super Admin'
    ).slice(0, 120);

    stage = 'bootstrap_firestore_transaction';
    const superAdminConflict = await firestore.runTransaction(async (tx) => {
      const superQuery = firestore
        .collection('admins')
        .where('role', '==', 'super_admin')
        .limit(10);
      const existingSuperAdmins = await tx.get(superQuery);
      const conflicting = existingSuperAdmins.docs.find(
        (d) => d.id !== decoded.uid && d.data()?.active === true
      );
      if (conflicting) {
        return true;
      }

      const adminRef = firestore.doc(`admins/${decoded.uid}`);
      const adminSnap = await tx.get(adminRef);
      if (adminSnap.exists) {
        tx.update(adminRef, {
          email,
          displayName,
          role: 'super_admin',
          active: true,
          addedBy: 'server_bootstrap',
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        tx.set(adminRef, {
          uid: decoded.uid,
          email,
          displayName,
          role: 'super_admin',
          active: true,
          addedBy: 'server_bootstrap',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      const logRef = firestore.collection('activity_logs').doc();
      tx.set(logRef, {
        actorUid: decoded.uid,
        actorEmail: email,
        actorRole: 'super_admin',
        action: 'activate',
        entityType: 'admin',
        entityId: decoded.uid,
        summary: `One-time server bootstrap activated super_admin for ${email}.`,
        timestamp: FieldValue.serverTimestamp(),
      });

      return false;
    });

    if (superAdminConflict) {
      return {
        statusCode: 409,
        payload: {
          ok: false,
          code: 'SUPER_ADMIN_EXISTS',
          message:
            'A different super administrator is already active. Ask that Super Admin to manage additional accounts.',
        },
      };
    }

    stage = 'set_custom_claims';
    const nextClaims = {
      ...(userRecord.customClaims || {}),
      admin: true,
      role: 'super_admin',
    };
    await authAdmin.setCustomUserClaims(decoded.uid, nextClaims);

    return {
      statusCode: 200,
      payload: {
        ok: true,
        uid: decoded.uid,
        email,
        role: 'super_admin',
        claimsAssigned: true,
        credentialMode,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: `Assigned super_admin custom claims and Firestore profile for ${email}. Refreshing security token.`,
      },
    };
  } catch (err) {
    const iamError = isIamOrCredentialError(err);
    const code = iamError ? 'SERVER_IAM_REQUIRED' : 'BOOTSTRAP_FAILED';
    logServerAdminDiagnostic({
      route: '/api/admin/bootstrap',
      stage,
      code,
      error: err,
      meta,
      extra: { credentialMode },
    });
    if (iamError) {
      return {
        statusCode: 503,
        payload: {
          ok: false,
          code: 'SERVER_IAM_REQUIRED',
          message:
            'Server-side custom claim assignment requires Firebase Admin IAM access (set FIREBASE_SERVICE_ACCOUNT_KEY on Vercel/local, or run scripts/bootstrap-super-admin.ts locally).',
        },
      };
    }
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'BOOTSTRAP_FAILED',
        message: `Failed to assign bootstrap super administrator custom claims during stage "${stage}". Inspect Vercel Function Logs for scope "brand-yatra-admin-api".`,
      },
    };
  }
}

export async function syncAdminClaims(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{
  statusCode: number;
  payload: Record<string, unknown>;
}> {
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'MISSING_AUTH_HEADER',
        message: 'Missing or invalid Authorization Bearer token.',
      },
    };
  }

  const token = headerStr.slice('Bearer '.length).trim();
  if (!token) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'EMPTY_TOKEN',
        message: 'Empty Firebase ID token.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/claims');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        projectId: init.meta.projectId || undefined,
        databaseId: init.meta.databaseId,
        message: init.message,
      },
    };
  }

  const { app, meta, credentialMode } = init;
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(token);
  } catch (err) {
    const classified = classifyVerifyIdTokenError(err, meta);
    logServerAdminDiagnostic({
      route: '/api/admin/claims',
      stage: 'verify_id_token',
      code: classified.code,
      error: err,
      meta,
      extra: { credentialMode },
    });
    return {
      statusCode: classified.statusCode,
      payload: {
        ok: false,
        code: classified.code,
        message: classified.message,
      },
    };
  }

  if (!decoded.email_verified || !decoded.email) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'EMAIL_UNVERIFIED',
        message: 'Email address must be verified before syncing administrator claims.',
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const requestedUid =
    typeof bodyObj.uid === 'string' && bodyObj.uid.trim()
      ? bodyObj.uid.trim()
      : decoded.uid;

  if (!isValidFirebaseUid(requestedUid)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_UID',
        message: 'Invalid target Firebase UID.',
      },
    };
  }

  let stage = 'caller_lookup';
  try {
    const authAdmin = getAuth(app);
    const firestore = getFirestoreForAdmin(app, meta.databaseId);

    const isSelfSync = requestedUid === decoded.uid;
    if (!isSelfSync) {
      const callerHasSuperClaim =
        decoded.admin === true && decoded.role === 'super_admin';
      const callerSnap = await firestore.doc(`admins/${decoded.uid}`).get();
      const callerIsActiveSuper =
        callerSnap.exists &&
        callerSnap.data()?.active === true &&
        callerSnap.data()?.role === 'super_admin';
      const callerDeactivated =
        callerSnap.exists && callerSnap.data()?.active !== true;

      if (callerDeactivated || (!callerHasSuperClaim && !callerIsActiveSuper)) {
        return {
          statusCode: 403,
          payload: {
            ok: false,
            code: 'SUPER_ADMIN_REQUIRED',
            message: 'Only active Super Administrators can sync another user’s claims.',
          },
        };
      }
    }

    stage = 'target_lookup';
    const targetSnap = await firestore.doc(`admins/${requestedUid}`).get();
    stage = 'target_get_user';
    const targetUser = await authAdmin.getUser(requestedUid);
    const existingClaims = { ...(targetUser.customClaims || {}) };

    if (!targetSnap.exists || targetSnap.data()?.active !== true) {
      if (isSelfSync) {
        return {
          statusCode: 403,
          payload: {
            ok: false,
            code: 'ADMIN_NOT_FOUND',
            message: 'No active administrator record found for this account.',
          },
        };
      }
      stage = 'revoke_claims';
      delete existingClaims.role;
      await authAdmin.setCustomUserClaims(requestedUid, {
        ...existingClaims,
        admin: false,
      });
      await authAdmin.revokeRefreshTokens(requestedUid);
      return {
        statusCode: 200,
        payload: {
          ok: true,
          uid: requestedUid,
          admin: false,
          role: null,
          message: 'Revoked administrator custom claims and active refresh tokens.',
        },
      };
    }

    stage = 'set_custom_claims';
    const targetData = targetSnap.data();
    const storedTargetUid =
      typeof targetData?.uid === 'string' ? targetData.uid.trim() : '';
    if (storedTargetUid && storedTargetUid !== requestedUid) {
      return {
        statusCode: 403,
        payload: {
          ok: false,
          code: 'ADMIN_UID_MISMATCH',
          message: 'Administrator profile UID does not match the target Firebase Auth UID.',
        },
      };
    }
    const role =
      targetData?.role === 'super_admin' || targetData?.role === 'editor'
        ? targetData.role
        : null;
    if (!role) {
      return {
        statusCode: 403,
        payload: {
          ok: false,
          code: 'ADMIN_ROLE_INVALID',
          message: 'Administrator profile is missing a valid role ("super_admin" or "editor").',
        },
      };
    }
    await authAdmin.setCustomUserClaims(requestedUid, {
      ...existingClaims,
      admin: true,
      role,
    });

    return {
      statusCode: 200,
      payload: {
        ok: true,
        uid: requestedUid,
        admin: true,
        role,
        message: `Synced custom claims (admin: true, role: ${role}) for UID ${requestedUid}.`,
      },
    };
  } catch (err) {
    const errCode = getErrorCodeString(err);
    const iamError = isIamOrCredentialError(err);
    const code = iamError
      ? 'SERVER_IAM_REQUIRED'
      : errCode === 'auth/user-not-found'
        ? 'ADMIN_NOT_FOUND'
        : 'CLAIMS_SYNC_FAILED';
    logServerAdminDiagnostic({
      route: '/api/admin/claims',
      stage,
      code,
      error: err,
      meta,
      extra: { credentialMode },
    });
    if (iamError) {
      return {
        statusCode: 503,
        payload: {
          ok: false,
          code: 'SERVER_IAM_REQUIRED',
          message:
            'Syncing Firebase custom claims requires server-side Firebase Admin IAM access (FIREBASE_SERVICE_ACCOUNT_KEY or preview service account IAM roles).',
        },
      };
    }
    if (errCode === 'auth/user-not-found') {
      return {
        statusCode: 404,
        payload: {
          ok: false,
          code: 'ADMIN_NOT_FOUND',
          message: 'Target Firebase Authentication user was not found.',
        },
      };
    }
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'CLAIMS_SYNC_FAILED',
        message: `Failed to sync Firebase administrator custom claims during stage "${stage}". Inspect Vercel Function Logs for scope "brand-yatra-admin-api".`,
      },
    };
  }
}

export async function handleContactRequest(
  rawBody: unknown,
  clientIp: string
): Promise<{
  statusCode: number;
  payload: Record<string, unknown>;
}> {
  if (isRateLimited(clientIp)) {
    return {
      statusCode: 429,
      payload: {
        ok: false,
        code: 'RATE_LIMITED',
        message:
          'Too many inquiry attempts from this connection. Please wait a few minutes or email us directly.',
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};

  const validation = validateContactPayload(bodyObj);

  if (validation.isSpamHoneypot) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'SPAM_REJECTED',
        message:
          "We couldn't send your inquiry right now. Please try again or contact us by email.",
      },
    };
  }

  if (!validation.valid || !validation.sanitized) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Please review the highlighted fields and try again.',
        fieldErrors: validation.errors,
      },
    };
  }

  const inquiry = validation.sanitized;
  const source =
    bodyObj.source === 'lets_talk_modal' ? 'lets_talk_modal' : 'contact_page';

  const emailConfig = inspectEmailProviderConfig();
  let emailDelivered = false;
  let resendId: string | undefined;

  if (emailConfig.configured) {
    const subject = `New Project Inquiry: ${inquiry.service} — ${inquiry.fullName}`;

    const plainTextBody = [
      'New Project Inquiry — Brand Yatra Website',
      '-----------------------------------------',
      `Full Name: ${inquiry.fullName}`,
      `Email: ${inquiry.email}`,
      `Phone: ${inquiry.phone || 'Not provided'}`,
      `Company / Brand: ${inquiry.company || 'Not provided'}`,
      `Primary Service: ${inquiry.service}`,
      `Estimated Budget: ${inquiry.budget || 'Not specified'}`,
      'Privacy Consent: Confirmed',
      '',
      'Project Details:',
      inquiry.projectDetails,
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; background: #0D0D0D; color: #FFFFFF; padding: 32px; max-width: 640px;">
        <p style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #F8C311; margin: 0 0 8px;">
          Brand Yatra · Project Inquiry
        </p>
        <h1 style="font-size: 22px; margin: 0 0 24px; color: #FFFFFF;">
          ${escapeXmlOrHtml(inquiry.fullName)} — ${escapeXmlOrHtml(inquiry.service)}
        </h1>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #A8A8A8; width: 160px;">Full Name</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${escapeXmlOrHtml(inquiry.fullName)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #A8A8A8;">Email Address</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${escapeXmlOrHtml(inquiry.email)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #A8A8A8;">Phone Number</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${escapeXmlOrHtml(inquiry.phone || 'Not provided')}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #A8A8A8;">Company / Brand</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${escapeXmlOrHtml(inquiry.company || 'Not provided')}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #A8A8A8;">Service Interested In</td>
            <td style="padding: 8px 0; color: #F8C311; font-weight: 600;">${escapeXmlOrHtml(inquiry.service)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #A8A8A8;">Estimated Budget</td>
            <td style="padding: 8px 0; color: #FFFFFF;">${escapeXmlOrHtml(inquiry.budget || 'Not specified')}</td>
          </tr>
        </table>
        <div style="border-top: 1px solid rgba(255,255,255,0.14); padding-top: 16px;">
          <p style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.1em; color: #A8A8A8; margin: 0 0 8px;">
            Project Details
          </p>
          <p style="font-size: 15px; line-height: 1.65; color: #FFFFFF; white-space: pre-wrap; margin: 0;">${escapeXmlOrHtml(inquiry.projectDetails)}</p>
        </div>
      </div>
    `;

    try {
      const providerResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${emailConfig.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailConfig.fromEmail,
          to: [emailConfig.toEmail],
          reply_to: inquiry.email,
          subject,
          text: plainTextBody,
          html: htmlBody,
        }),
      });

      const providerPayload = (await providerResponse.json().catch(() => null)) as {
        id?: string;
      } | null;

      if (providerResponse.ok && providerPayload?.id) {
        emailDelivered = true;
        resendId = providerPayload.id;
      }
    } catch {
      /* Preserve inquiry persistence even if email provider temporarily errors */
    }
  }

  let serverPersisted = false;
  let leadId: string | undefined;
  const meta = getFirebaseServerMeta();
  if (meta.hasServiceAccount) {
    const init = resolveAdminApp('/api/contact');
    if (init.ok) {
      try {
        const firestore = getFirestoreForAdmin(init.app, meta.databaseId);
        leadId = `lead-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await firestore.doc(`leads/${leadId}`).set({
          fullName: inquiry.fullName.slice(0, 120),
          email: inquiry.email.toLowerCase().slice(0, 160),
          phone: (inquiry.phone || '').slice(0, 30),
          company: (inquiry.company || '').slice(0, 120),
          service: inquiry.service.slice(0, 80),
          budget: (inquiry.budget || '').slice(0, 80),
          projectDetails: inquiry.projectDetails.slice(0, 4000),
          privacyConsent: true,
          source,
          status: 'new',
          notes: '',
          emailDelivered,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        serverPersisted = true;
      } catch {
        serverPersisted = false;
      }
    }
  }

  /* If Resend was explicitly configured AND both email delivery and server persistence failed, return 502 */
  if (emailConfig.configured && !emailDelivered && !serverPersisted) {
    return {
      statusCode: 502,
      payload: {
        ok: false,
        code: 'DELIVERY_FAILED',
        message:
          "We couldn't send your inquiry right now. Please try again or contact us by email.",
      },
    };
  }

  return {
    statusCode: 200,
    payload: {
      ok: true,
      id: resendId || leadId,
      emailConfigured: emailConfig.configured,
      emailDelivered,
      serverPersisted,
      message:
        'Thank you! Your inquiry has been received. Our team will be in touch.',
    },
  };
}

export function buildRobotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n');
}

async function fetchPublishedIdsFromFirestoreRest(
  collectionName: string
): Promise<string[] | null> {
  const meta = getFirebaseServerMeta();
  if (!meta.projectId) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      meta.projectId
    )}/databases/${encodeURIComponent(
      meta.databaseId
    )}/documents:runQuery`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collectionName }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'published' },
            },
          },
          select: {
            fields: [{ fieldPath: '__name__' }],
          },
          limit: 150,
        },
      }),
    });

    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ document?: { name?: string } }>;
    const ids = rows
      .map((row) => row.document?.name?.split('/').pop())
      .filter((id): id is string => Boolean(id));
    return ids.length > 0 ? ids : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const SITEMAP_CACHE_TTL_MS = 60_000;
const sitemapCache = new Map<string, { expiresAt: number; xml: string }>();

export function clearSitemapCache(): void {
  sitemapCache.clear();
}

export async function buildSitemapXml(origin: string): Promise<string> {
  const cached = sitemapCache.get(origin);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.xml;
  }

  const staticRoutes: Array<{ path: string; priority: string; changefreq: string }> = [
    { path: '/', priority: '1.0', changefreq: 'weekly' },
    { path: '/about', priority: '0.8', changefreq: 'monthly' },
    { path: '/process', priority: '0.8', changefreq: 'monthly' },
    { path: '/work', priority: '0.9', changefreq: 'weekly' },
    { path: '/insights', priority: '0.9', changefreq: 'weekly' },
    { path: '/contact', priority: '0.9', changefreq: 'monthly' },
    { path: '/privacy-policy', priority: '0.4', changefreq: 'yearly' },
    { path: '/terms', priority: '0.4', changefreq: 'yearly' },
    { path: '/cookie-policy', priority: '0.4', changefreq: 'yearly' },
  ];

  const [cmsServiceIds, cmsProjectIds, cmsArticleIds] = await Promise.all([
    fetchPublishedIdsFromFirestoreRest('services'),
    fetchPublishedIdsFromFirestoreRest('projects'),
    fetchPublishedIdsFromFirestoreRest('articles'),
  ]);

  const serviceSlugs = cmsServiceIds || SERVICES_LIST.map((s) => s.slug);
  const projectSlugs =
    cmsProjectIds || getPublishedProjects().map((p) => p.slug);
  const articleSlugs =
    cmsArticleIds || getPublishedArticles().map((a) => a.slug);

  const allEntries = [
    ...staticRoutes,
    ...serviceSlugs.map((slug) => ({
      path: `/services/${slug}`,
      priority: '0.85',
      changefreq: 'monthly',
    })),
    ...projectSlugs.map((slug) => ({
      path: `/work/${slug}`,
      priority: '0.8',
      changefreq: 'monthly',
    })),
    ...articleSlugs.map((slug) => ({
      path: `/insights/${slug}`,
      priority: '0.75',
      changefreq: 'monthly',
    })),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...allEntries.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXmlOrHtml(`${origin}${entry.path}`)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');

  sitemapCache.set(origin, { expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS, xml });
  return xml;
}
