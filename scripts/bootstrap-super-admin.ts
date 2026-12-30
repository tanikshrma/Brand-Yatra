/**
 * One-time secure bootstrap script for the first verified Brand Yatra super admin.
 *
 * Usage (with ADC or FIREBASE_SERVICE_ACCOUNT_KEY set in environment):
 *   npx tsx scripts/bootstrap-super-admin.ts
 *
 * Environment variables (all required unless using ADC):
 *   FIREBASE_PROJECT_ID=brand-yatra
 *   FIREBASE_DATABASE_ID=(default)
 *   ADMIN_BOOTSTRAP_EMAIL=<verified-owner-email>
 *   FIREBASE_SERVICE_ACCOUNT_KEY=<service account JSON or base64 JSON> (or GOOGLE_APPLICATION_CREDENTIALS)
 */
import 'dotenv/config';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function parseServiceAccountFromEnv(rawInput: string): ServiceAccount & {
  projectId: string;
} {
  let candidate = rawInput.trim();
  let parsed: unknown;

  try {
    parsed = JSON.parse(candidate);
    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
  } catch {
    if (
      (candidate.startsWith('"') && candidate.endsWith('"')) ||
      (candidate.startsWith("'") && candidate.endsWith("'"))
    ) {
      candidate = candidate.slice(1, -1).trim();
      parsed = JSON.parse(candidate);
      if (typeof parsed === 'string') parsed = JSON.parse(parsed);
    } else {
      const decoded = Buffer.from(candidate, 'base64').toString('utf8').trim();
      parsed = JSON.parse(decoded);
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY must decode to a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  const projectId = typeof obj.project_id === 'string' ? obj.project_id.trim() : '';
  const clientEmail = typeof obj.client_email === 'string' ? obj.client_email.trim() : '';
  const rawPrivateKey = typeof obj.private_key === 'string' ? obj.private_key : '';
  const privateKey = rawPrivateKey
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n');

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_KEY must include project_id, client_email, and private_key.'
    );
  }

  return { projectId, clientEmail, privateKey };
}

async function main() {
  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const databaseId = (process.env.FIREBASE_DATABASE_ID || '(default)').trim();
  const bootstrapEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || '')
    .trim()
    .toLowerCase();

  if (!projectId || !bootstrapEmail) {
    throw new Error(
      'FIREBASE_PROJECT_ID and ADMIN_BOOTSTRAP_EMAIL must be set in the environment.'
    );
  }

  const app =
    getApps().length > 0
      ? getApps()[0]
      : (() => {
          const rawSa = (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim();
          if (rawSa) {
            const serviceAccount = parseServiceAccountFromEnv(rawSa);
            if (serviceAccount.projectId !== projectId) {
              throw new Error(
                `FIREBASE_SERVICE_ACCOUNT_KEY project (${serviceAccount.projectId}) does not match FIREBASE_PROJECT_ID (${projectId}).`
              );
            }
            return initializeApp({
              credential: cert(serviceAccount),
              projectId,
            });
          }
          return initializeApp({ projectId });
        })();

  const auth = getAuth(app);
  const firestore =
    databaseId && databaseId !== '(default)'
      ? getFirestore(app, databaseId)
      : getFirestore(app);

  const user = await auth.getUserByEmail(bootstrapEmail);
  if (!user.emailVerified) {
    throw new Error(
      `Refusing bootstrap: ${bootstrapEmail} is not email-verified yet. Verify the email in Firebase Auth first.`
    );
  }

  const existingSupers = await firestore
    .collection('admins')
    .where('role', '==', 'super_admin')
    .limit(10)
    .get();
  const conflict = existingSupers.docs.find(
    (d) => d.id !== user.uid && d.data()?.active === true
  );
  if (conflict) {
    throw new Error(
      `Refusing bootstrap: active super_admin already exists (uid=${conflict.id}).`
    );
  }

  const nextClaims = {
    ...(user.customClaims || {}),
    admin: true,
    role: 'super_admin',
  };
  await auth.setCustomUserClaims(user.uid, nextClaims);

  const adminRef = firestore.doc(`admins/${user.uid}`);
  const snap = await adminRef.get();
  const displayName = (user.displayName || 'Brand Yatra Super Admin').slice(0, 120);

  if (snap.exists) {
    await adminRef.update({
      email: bootstrapEmail,
      displayName,
      role: 'super_admin',
      active: true,
      addedBy: 'cli_bootstrap',
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    await adminRef.set({
      uid: user.uid,
      email: bootstrapEmail,
      displayName,
      role: 'super_admin',
      active: true,
      addedBy: 'cli_bootstrap',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  process.stdout.write(
    `Bootstrapped super_admin successfully for ${bootstrapEmail} (uid=${user.uid}) on ${projectId}/${databaseId}.\n` +
      'Sign out and sign back in (or click "I\'ve Verified My Email") to refresh your ID token with the new custom claims.\n'
  );
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
