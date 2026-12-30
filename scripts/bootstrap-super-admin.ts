/**
 * One-time secure bootstrap script for the first verified Brand Yatra super admin.
 *
 * Usage (with ADC or FIREBASE_SERVICE_ACCOUNT_KEY set in environment):
 *   npx tsx scripts/bootstrap-super-admin.ts
 *
 * Environment variables:
 *   FIREBASE_PROJECT_ID=brand-yatra
 *   FIREBASE_DATABASE_ID=(default)
 *   ADMIN_BOOTSTRAP_EMAIL=tanik.creativemonk@gmail.com
 *   FIREBASE_SERVICE_ACCOUNT_KEY=<service account JSON> (or GOOGLE_APPLICATION_CREDENTIALS)
 */
import 'dotenv/config';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

async function main() {
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    'brand-yatra'
  ).trim();
  const databaseId = (
    process.env.FIREBASE_DATABASE_ID ||
    process.env.VITE_FIREBASE_DATABASE_ID ||
    '(default)'
  ).trim();
  const bootstrapEmail = (
    process.env.ADMIN_BOOTSTRAP_EMAIL || 'tanik.creativemonk@gmail.com'
  )
    .trim()
    .toLowerCase();

  if (!projectId || !bootstrapEmail) {
    throw new Error('FIREBASE_PROJECT_ID and ADMIN_BOOTSTRAP_EMAIL are required.');
  }

  const app =
    getApps().length > 0
      ? getApps()[0]
      : (() => {
          const rawSa = (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim();
          if (rawSa) {
            const parsed = JSON.parse(rawSa);
            return initializeApp({
              credential: cert(parsed),
              projectId: parsed.project_id || projectId,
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
