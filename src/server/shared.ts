import fs from 'fs';
import path from 'path';
import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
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

let cachedMeta: CachedFirebaseMeta | null = null;
let adminAppInstance: App | null = null;

function readAppletConfigMeta(): { projectId: string; databaseId: string } {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      return {
        projectId: parsed.projectId || '',
        databaseId: parsed.firestoreDatabaseId || '(default)',
      };
    }
  } catch {
    /* Fallback to environment variables */
  }
  return { projectId: '', databaseId: '(default)' };
}

const DEFAULT_ADMIN_BOOTSTRAP_EMAIL = 'tanik.creativemonk@gmail.com';

export function getFirebaseServerMeta(): CachedFirebaseMeta {
  if (cachedMeta) return cachedMeta;
  const fallback = readAppletConfigMeta();
  const envProjectId =
    (process.env.FIREBASE_PROJECT_ID || '').trim() ||
    (process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const hasEnvConfig = Boolean(
    envProjectId && envProjectId !== 'remixed-project-id'
  );
  const projectId = hasEnvConfig ? envProjectId : fallback.projectId;
  const databaseId = hasEnvConfig
    ? (process.env.FIREBASE_DATABASE_ID || '').trim() ||
      (process.env.VITE_FIREBASE_DATABASE_ID || '').trim() ||
      '(default)'
    : fallback.databaseId || '(default)';
  const bootstrapEmail = (
    process.env.ADMIN_BOOTSTRAP_EMAIL || DEFAULT_ADMIN_BOOTSTRAP_EMAIL
  )
    .trim()
    .toLowerCase();
  const hasServiceAccount = Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim()
  );

  cachedMeta = {
    projectId,
    databaseId,
    bootstrapEmail,
    hasServiceAccount,
  };
  return cachedMeta;
}

function getFirestoreForAdmin(app: App, databaseId: string) {
  return databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);
}

function isValidFirebaseUid(uid: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(uid);
}

function getOrInitAdminApp(): App | null {
  if (adminAppInstance) return adminAppInstance;
  const meta = getFirebaseServerMeta();
  if (!meta.projectId) return null;

  const existing = getApps();
  if (existing.length > 0) {
    adminAppInstance = existing[0];
    return adminAppInstance;
  }

  const rawSa = (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim();
  if (rawSa) {
    try {
      const parsed = JSON.parse(rawSa);
      adminAppInstance = initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || meta.projectId,
      });
      return adminAppInstance;
    } catch {
      /* Fallback to ADC / projectId-only init */
    }
  }

  adminAppInstance = initializeApp({ projectId: meta.projectId });
  return adminAppInstance;
}

function isIamOrCredentialError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  return (
    code === '7' ||
    code.includes('permission-denied') ||
    code.includes('insufficient-permission') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Could not load the default credentials') ||
    msg.includes('insufficient authentication scopes') ||
    msg.includes('Credential implementation provided')
  );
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
    uid?: string;
    email?: string;
    emailVerified?: boolean;
    role?: string;
    claimsVerified?: boolean;
    adminVerified?: boolean;
    needsBootstrap?: boolean;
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
        message: 'Missing or invalid Authorization Bearer token.',
      },
    };
  }

  const token = headerStr.slice('Bearer '.length).trim();
  if (!token) {
    return {
      statusCode: 401,
      payload: { ok: false, message: 'Empty Firebase ID token.' },
    };
  }

  const app = getOrInitAdminApp();
  if (!app) {
    return {
      statusCode: 500,
      payload: { ok: false, message: 'Firebase project configuration not found.' },
    };
  }

  try {
    const decoded = await getAuth(app).verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    const meta = getFirebaseServerMeta();

    if (!decoded.email_verified || !email) {
      return {
        statusCode: 403,
        payload: {
          ok: false,
          uid: decoded.uid,
          email,
          emailVerified: false,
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
    let firestoreChecked = false;

    try {
      const firestore = getFirestoreForAdmin(app, meta.databaseId);
      const adminSnap = await firestore.doc(`admins/${decoded.uid}`).get();
      firestoreChecked = true;
      if (adminSnap.exists) {
        const data = adminSnap.data();
        if (data?.active === true) {
          role =
            data.role === 'super_admin' || data.role === 'editor'
              ? String(data.role)
              : role;
          adminVerified = true;
        } else {
          deactivated = true;
          adminVerified = false;
          claimsVerified = false;
        }
      }
    } catch {
      /* No server IAM/service account access for Firestore lookup; rely on verified custom claims below */
    }

    if (deactivated) {
      return {
        statusCode: 403,
        payload: {
          ok: false,
          uid: decoded.uid,
          email,
          emailVerified: true,
          message: 'This administrator account has been deactivated.',
        },
      };
    }

    if (!adminVerified) {
      const isBootstrapCandidate = email === meta.bootstrapEmail;
      return {
        statusCode: 403,
        payload: {
          ok: false,
          uid: decoded.uid,
          email,
          emailVerified: true,
          claimsVerified: false,
          adminVerified: false,
          needsBootstrap: isBootstrapCandidate,
          projectId: meta.projectId,
          databaseId: meta.databaseId,
          message: isBootstrapCandidate
            ? `Super admin custom claims have not been assigned yet. Run server-side bootstrap to activate ${meta.bootstrapEmail}.`
            : firestoreChecked
              ? 'Signed-in user does not have an active administrator profile or custom claims.'
              : 'Administrator custom claims are missing on this token. Ask a Super Admin to authorize and sync your role.',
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
        role: role || 'editor',
        claimsVerified,
        adminVerified: true,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: claimsVerified
          ? `Server verified custom claims (${role}) for ${email} (${meta.projectId} / ${meta.databaseId}).`
          : `Server verified active admin profile (${role}) for ${email} (${meta.projectId} / ${meta.databaseId}).`,
      },
    };
  } catch {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        message: 'Invalid or expired Firebase ID token.',
      },
    };
  }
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
        message: 'Missing or invalid Authorization Bearer token.',
      },
    };
  }

  const token = headerStr.slice('Bearer '.length).trim();
  if (!token) {
    return {
      statusCode: 401,
      payload: { ok: false, message: 'Empty Firebase ID token.' },
    };
  }

  const app = getOrInitAdminApp();
  if (!app) {
    return {
      statusCode: 500,
      payload: { ok: false, message: 'Firebase project configuration not found.' },
    };
  }

  const meta = getFirebaseServerMeta();
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(token);
  } catch {
    return {
      statusCode: 401,
      payload: { ok: false, message: 'Invalid or expired Firebase ID token.' },
    };
  }

  const email = (decoded.email || '').trim().toLowerCase();
  if (!decoded.email_verified || !email) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        message:
          'Email verification is required before bootstrapping the super administrator.',
      },
    };
  }

  if (email !== meta.bootstrapEmail) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        message: 'Only the configured ADMIN_BOOTSTRAP_EMAIL account can run bootstrap.',
      },
    };
  }

  try {
    const authAdmin = getAuth(app);
    const firestore = getFirestoreForAdmin(app, meta.databaseId);

    const existingSuperAdmins = await firestore
      .collection('admins')
      .where('role', '==', 'super_admin')
      .limit(10)
      .get();

    const conflictingActiveSuperAdmin = existingSuperAdmins.docs.find(
      (d) => d.id !== decoded.uid && d.data()?.active === true
    );
    if (conflictingActiveSuperAdmin) {
      return {
        statusCode: 409,
        payload: {
          ok: false,
          message:
            'A different super administrator is already active. Ask that Super Admin to manage additional accounts.',
        },
      };
    }

    const userRecord = await authAdmin.getUser(decoded.uid);
    const nextClaims = {
      ...(userRecord.customClaims || {}),
      admin: true,
      role: 'super_admin',
    };
    await authAdmin.setCustomUserClaims(decoded.uid, nextClaims);

    const adminRef = firestore.doc(`admins/${decoded.uid}`);
    const adminSnap = await adminRef.get();
    const displayName = (
      userRecord.displayName ||
      (typeof decoded.name === 'string' ? decoded.name : '') ||
      'Brand Yatra Super Admin'
    ).slice(0, 120);

    if (adminSnap.exists) {
      await adminRef.update({
        email,
        displayName,
        role: 'super_admin',
        active: true,
        addedBy: 'server_bootstrap',
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      await adminRef.set({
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

    return {
      statusCode: 200,
      payload: {
        ok: true,
        uid: decoded.uid,
        email,
        role: 'super_admin',
        claimsAssigned: true,
        projectId: meta.projectId,
        databaseId: meta.databaseId,
        message: `Assigned super_admin custom claims and Firestore profile for ${email}. Refreshing security token.`,
      },
    };
  } catch (err) {
    if (isIamOrCredentialError(err)) {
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
        message: 'Failed to assign bootstrap super administrator custom claims.',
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
        message: 'Missing or invalid Authorization Bearer token.',
      },
    };
  }

  const token = headerStr.slice('Bearer '.length).trim();
  if (!token) {
    return {
      statusCode: 401,
      payload: { ok: false, message: 'Empty Firebase ID token.' },
    };
  }

  const app = getOrInitAdminApp();
  if (!app) {
    return {
      statusCode: 500,
      payload: { ok: false, message: 'Firebase project configuration not found.' },
    };
  }

  const meta = getFirebaseServerMeta();
  let decoded;
  try {
    decoded = await getAuth(app).verifyIdToken(token);
  } catch {
    return {
      statusCode: 401,
      payload: { ok: false, message: 'Invalid or expired Firebase ID token.' },
    };
  }

  if (!decoded.email_verified || !decoded.email) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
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
      payload: { ok: false, message: 'Invalid target Firebase UID.' },
    };
  }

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
            message: 'Only active Super Administrators can sync another user’s claims.',
          },
        };
      }
    }

    const targetSnap = await firestore.doc(`admins/${requestedUid}`).get();
    const targetUser = await authAdmin.getUser(requestedUid);
    const existingClaims = { ...(targetUser.customClaims || {}) };

    if (!targetSnap.exists || targetSnap.data()?.active !== true) {
      if (isSelfSync) {
        return {
          statusCode: 403,
          payload: {
            ok: false,
            message: 'No active administrator record found for this account.',
          },
        };
      }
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

    const targetData = targetSnap.data();
    const role = targetData?.role === 'super_admin' ? 'super_admin' : 'editor';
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
    if (isIamOrCredentialError(err)) {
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
    return {
      statusCode: 500,
      payload: {
        ok: false,
        message: 'Failed to sync Firebase administrator custom claims.',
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
    const app = getOrInitAdminApp();
    if (app) {
      try {
        const firestore = getFirestore(app, meta.databaseId);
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

export async function buildSitemapXml(origin: string): Promise<string> {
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

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...allEntries.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXmlOrHtml(`${origin}${entry.path}`)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');
}
