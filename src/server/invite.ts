import crypto from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, type DocumentReference } from 'firebase-admin/firestore';
import { createTransport } from 'nodemailer';
import {
  escapeXmlOrHtml,
  getFirestoreForAdmin,
  isPlaceholderEnvValue,
  logServerAdminDiagnostic,
  requireVerifiedAdmin,
  resolveAdminApp,
} from './shared.ts';

const INVITE_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = new Set(['super_admin', 'editor']);
const SMTP_TIMEOUT_MS = 12_000;

export type InviteAdminRole = 'super_admin' | 'editor';

interface InviteEmailConfig {
  configured: boolean;
  missingVars: string[];
  invalidVars: string[];
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromEmail: string;
}

function parseBooleanEnv(raw: string): boolean | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return null;
}

export function inspectInviteEmailConfig(): InviteEmailConfig {
  const host = (process.env.SMTP_HOST || '').trim();
  const rawPort = (process.env.SMTP_PORT || '').trim();
  const rawSecure = (process.env.SMTP_SECURE || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const fromEmail = (process.env.CONTACT_FROM_EMAIL || '').trim();

  const missingVars: string[] = [];
  const invalidVars: string[] = [];

  if (isPlaceholderEnvValue(host)) missingVars.push('SMTP_HOST');
  if (isPlaceholderEnvValue(rawPort)) missingVars.push('SMTP_PORT');
  if (isPlaceholderEnvValue(user)) missingVars.push('SMTP_USER');
  if (isPlaceholderEnvValue(pass)) missingVars.push('SMTP_PASS');
  if (isPlaceholderEnvValue(fromEmail)) missingVars.push('CONTACT_FROM_EMAIL');

  let port = 587;
  if (!isPlaceholderEnvValue(rawPort)) {
    const parsedPort = Number(rawPort);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      invalidVars.push('SMTP_PORT');
    } else {
      port = parsedPort;
    }
  }

  let secure = port === 465;
  if (!isPlaceholderEnvValue(rawSecure)) {
    const parsedSecure = parseBooleanEnv(rawSecure);
    if (parsedSecure === null) {
      invalidVars.push('SMTP_SECURE');
    } else {
      secure = parsedSecure;
    }
  }

  return {
    configured: missingVars.length === 0 && invalidVars.length === 0,
    missingVars,
    invalidVars,
    host,
    port,
    secure,
    user,
    pass,
    fromEmail,
  };
}

function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(aHex) || !/^[a-f0-9]{64}$/i.test(bHex)) {
    return false;
  }
  const bufA = Buffer.from(aHex, 'hex');
  const bufB = Buffer.from(bHex, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractEmailDomain(email: string): string {
  const idx = email.lastIndexOf('@');
  return idx >= 0 ? email.slice(idx + 1).toLowerCase() : 'unknown';
}

function normalizeSafeOrigin(rawOrigin: string | undefined): string | null {
  if (!rawOrigin) return null;
  const trimmed = rawOrigin.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function sanitizeProviderError(raw: unknown, secretToRedact?: string): string {
  let text = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : '';
  if (secretToRedact && secretToRedact.length >= 4) {
    text = text.split(secretToRedact).join('[REDACTED_SMTP_PASS]');
    const compactSecret = secretToRedact.replace(/\s+/g, '');
    if (compactSecret.length >= 8 && compactSecret !== secretToRedact) {
      text = text.split(compactSecret).join('[REDACTED_SMTP_PASS]');
    }
  }
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/(smtp_pass|password)\s*[=:]\s*[^\s&"',}]+/gi, '$1=[REDACTED]')
    .replace(/AUTH\s+(PLAIN|LOGIN)\s+[^\r\n]+/gi, 'AUTH $1 [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, '[REDACTED_JWT]')
    .trim()
    .slice(0, 260);
}

function formatSmtpError(err: unknown, smtpPass: string): { code: string; message: string } {
  const errObj = err && typeof err === 'object' ? (err as { code?: unknown; responseCode?: unknown; command?: unknown; message?: unknown }) : {};
  const errCode = typeof errObj.code === 'string' ? errObj.code.toUpperCase() : '';
  const responseCode = typeof errObj.responseCode === 'number' ? errObj.responseCode : 0;
  const rawMessage = sanitizeProviderError(err, smtpPass);
  const lower = rawMessage.toLowerCase();

  if (errCode === 'EAUTH' || responseCode === 535 || responseCode === 534 || lower.includes('invalid login') || lower.includes('username and password not accepted')) {
    return {
      code: errCode || `SMTP_${responseCode || 'AUTH'}`,
      message: 'Gmail SMTP authentication failed. Verify SMTP_USER and ensure SMTP_PASS is a valid 16-character Gmail App Password (not your regular Gmail password).',
    };
  }
  if (errCode === 'ETIMEDOUT' || errCode === 'ESOCKETTIMEDOUT' || lower.includes('timed out')) {
    return {
      code: errCode || 'SMTP_TIMEOUT',
      message: 'Connection to the SMTP server timed out. Verify SMTP_HOST, SMTP_PORT, and SMTP_SECURE settings.',
    };
  }
  if (errCode === 'ECONNECTION' || errCode === 'ECONNREFUSED' || errCode === 'ENOTFOUND' || errCode === 'EDNS' || errCode === 'EHOSTUNREACH') {
    return {
      code: errCode,
      message: `Unable to connect to SMTP server (${errCode}). Verify SMTP_HOST and SMTP_PORT.`,
    };
  }
  if (errCode === 'EENVELOPE' || responseCode === 550 || responseCode === 553 || responseCode === 501) {
    return {
      code: errCode || `SMTP_${responseCode}`,
      message: `SMTP server rejected the sender or recipient address: ${rawMessage || 'Check CONTACT_FROM_EMAIL and recipient email.'}`,
    };
  }
  if (lower.includes('wrong version number') || lower.includes('ssl') || lower.includes('tls') || lower.includes('certificate')) {
    return {
      code: errCode || 'SMTP_TLS',
      message: 'SMTP TLS connection failed. For Gmail on port 587, set SMTP_SECURE=false (or use port 465 with SMTP_SECURE=true).',
    };
  }
  return {
    code: errCode || 'SMTP_ERROR',
    message: rawMessage || 'Unable to deliver email via Gmail SMTP.',
  };
}

function normalizeSmtpRecipients(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((entry) => {
      if (typeof entry === 'string') return entry.trim().toLowerCase();
      if (entry && typeof entry === 'object' && 'address' in entry && typeof (entry as { address: unknown }).address === 'string') {
        return (entry as { address: string }).address.trim().toLowerCase();
      }
      return '';
    })
    .filter(Boolean);
}

function buildFromAddress(fromEmail: string): string | { name: string; address: string } {
  const trimmed = fromEmail.trim();
  if (trimmed.includes('<') && trimmed.includes('>')) {
    return trimmed;
  }
  return { name: 'Brand Yatra Studio', address: trimmed };
}

function formatRoleLabel(role: InviteAdminRole): string {
  return role === 'super_admin' ? 'Super Admin' : 'Editor';
}

function formatRoleDescription(role: InviteAdminRole): string {
  return role === 'super_admin'
    ? 'Full access to website content, media, enquiries, permanent deletions, and administrator role management.'
    : 'Create, edit, save drafts, and publish website content, media, and enquiries.';
}

function buildInviteEmailContent(params: {
  displayName: string;
  invitedEmail: string;
  invitedByEmail: string;
  role: InviteAdminRole;
  inviteUrl: string;
  expiresAtIso: string;
}): { subject: string; text: string; html: string } {
  const roleLabel = formatRoleLabel(params.role);
  const roleDesc = formatRoleDescription(params.role);
  const expiryDisplay = new Date(params.expiresAtIso).toUTCString();
  const safeName = escapeXmlOrHtml(params.displayName);
  const safeInviter = escapeXmlOrHtml(params.invitedByEmail);
  const safeRole = escapeXmlOrHtml(roleLabel);
  const safeRoleDesc = escapeXmlOrHtml(roleDesc);
  const safeUrl = escapeXmlOrHtml(params.inviteUrl);
  const safeExpiry = escapeXmlOrHtml(expiryDisplay);
  const safeEmail = escapeXmlOrHtml(params.invitedEmail);

  const subject = `You're invited to Brand Yatra Studio Admin Console (${roleLabel})`;

  const text = [
    `Brand Yatra Studio — Administrator Invitation`,
    ``,
    `Hi ${params.displayName},`,
    ``,
    `${params.invitedByEmail} has invited you to join the Brand Yatra Studio Admin Console as ${roleLabel}.`,
    ``,
    `Assigned Role: ${roleLabel}`,
    `${roleDesc}`,
    ``,
    `To accept this invitation, open the secure link below using ${params.invitedEmail}:`,
    params.inviteUrl,
    ``,
    `If you are new, you can create your own password on the invitation page. If you already have a Brand Yatra Firebase or Google account with ${params.invitedEmail}, sign in with your existing credentials.`,
    `This secure invitation expires on ${expiryDisplay} (72 hours from now).`,
    `For your security, only a verified account matching ${params.invitedEmail} can accept it.`,
    ``,
    `If you weren't expecting this invitation, you can safely ignore this email.`,
    ``,
    `— Brand Yatra Studio`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeXmlOrHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#0D0D0D;color:#F5F5F5;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0D0D0D;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#141414;border:1px solid #262626;">
            <tr>
              <td style="padding:32px 32px 24px;border-bottom:1px solid #242424;">
                <p style="margin:0;font-size:11px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;color:#F8C311;">
                  Brand Yatra Studio
                </p>
                <h1 style="margin:10px 0 0;font-size:26px;font-weight:700;letter-spacing:0.02em;color:#FFFFFF;line-height:1.2;">
                  Admin Console Invitation
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px;">
                <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#E5E5E5;">
                  Hi <strong style="color:#FFFFFF;">${safeName}</strong>,
                </p>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#CFCFCF;">
                  <strong style="color:#FFFFFF;">${safeInviter}</strong> has invited you to manage website content, media, and enquiries in the <strong style="color:#FFFFFF;">Brand Yatra Studio Admin Console</strong>.
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#1A1A1A;border:1px solid #2A2A2A;margin:0 0 28px;">
                  <tr>
                    <td style="padding:18px 20px;">
                      <p style="margin:0 0 4px;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#A3A3A3;">
                        Assigned Role
                      </p>
                      <p style="margin:0 0 8px;font-size:17px;font-weight:700;color:#F8C311;">
                        ${safeRole}
                      </p>
                      <p style="margin:0;font-size:13px;line-height:1.55;color:#B8B8B8;">
                        ${safeRoleDesc}
                      </p>
                    </td>
                  </tr>
                </table>

                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="background-color:#F8C311;">
                      <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:700;color:#0D0D0D;text-decoration:none;letter-spacing:0.02em;">
                        Accept Invitation
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 8px;font-size:12px;line-height:1.55;color:#A3A3A3;">
                  Or copy and open this secure link in your browser:
                </p>
                <p style="margin:0 0 24px;font-size:12px;line-height:1.5;color:#F8C311;word-break:break-all;">
                  <a href="${safeUrl}" style="color:#F8C311;text-decoration:underline;">${safeUrl}</a>
                </p>

                <p style="margin:0;font-size:12px;line-height:1.6;color:#8C8C8C;border-top:1px solid #242424;padding-top:18px;">
                  Open this link to create your password (or sign in with your existing account) using <strong style="color:#CFCFCF;">${safeEmail}</strong>. This invitation expires on <strong style="color:#CFCFCF;">${safeExpiry}</strong>. If you were not expecting this email, you can safely ignore it.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px;background-color:#101010;border-top:1px solid #222222;text-align:center;">
                <p style="margin:0;font-size:11px;color:#737373;letter-spacing:0.04em;">
                  Brand Yatra Studio · Authorized Administrator Access
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

function getInviteExpiryMs(data: Record<string, unknown> | undefined): number {
  if (!data) return 0;
  if (typeof data.expiresAtMs === 'number' && Number.isFinite(data.expiresAtMs)) {
    return data.expiresAtMs;
  }
  const ts = data.expiresAt as { toMillis?: () => number } | undefined;
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return 0;
}

export async function handleAdminInviteRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown,
  requestOrigin?: string
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const caller = await requireVerifiedAdmin(authHeader, {
    requiredRole: 'super_admin',
    route: '/api/admin/invite',
  });
  if (!caller.ok) {
    return { statusCode: caller.statusCode, payload: caller.payload };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const displayName =
    typeof bodyObj.displayName === 'string' ? bodyObj.displayName.trim() : '';
  const emailKey =
    typeof bodyObj.email === 'string' ? bodyObj.email.trim().toLowerCase() : '';
  const rawRole = typeof bodyObj.role === 'string' ? bodyObj.role.trim() : 'editor';

  if (displayName.length < 1 || displayName.length > 120) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_DISPLAY_NAME',
        message: 'Display name is required and must be between 1 and 120 characters.',
      },
    };
  }
  if (!emailKey || emailKey.length < 5 || emailKey.length > 180 || !EMAIL_REGEX.test(emailKey)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_EMAIL',
        message: 'Please enter a valid email address.',
      },
    };
  }
  if (!VALID_ROLES.has(rawRole)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_ROLE',
        message: 'Role must be "editor" or "super_admin".',
      },
    };
  }
  const role = rawRole as InviteAdminRole;

  if (emailKey === caller.email.toLowerCase()) {
    return {
      statusCode: 409,
      payload: {
        ok: false,
        code: 'ADMIN_ALREADY_EXISTS',
        message: 'You are already an active administrator.',
      },
    };
  }

  const emailConfig = inspectInviteEmailConfig();
  if (!emailConfig.configured) {
    const configIssues: string[] = [];
    if (emailConfig.missingVars.length > 0) {
      configIssues.push(`missing: ${emailConfig.missingVars.join(', ')}`);
    }
    if (emailConfig.invalidVars.length > 0) {
      configIssues.push(`invalid: ${emailConfig.invalidVars.join(', ')}`);
    }
    logServerAdminDiagnostic({
      route: '/api/admin/invite',
      stage: 'email_config_check',
      code: 'EMAIL_NOT_CONFIGURED',
      extra: {
        missingVars: emailConfig.missingVars.join(',') || undefined,
        invalidVars: emailConfig.invalidVars.join(',') || undefined,
        recipientDomain: extractEmailDomain(emailKey),
      },
    });
    return {
      statusCode: 503,
      payload: {
        ok: false,
        code: 'EMAIL_NOT_CONFIGURED',
        missingVars: emailConfig.missingVars,
        invalidVars: emailConfig.invalidVars,
        message: `Invitation email cannot be sent because server SMTP configuration is incomplete (${configIssues.join('; ')}). Configure them in your environment and redeploy.`,
      },
    };
  }

  const safeOrigin = normalizeSafeOrigin(requestOrigin);
  if (!safeOrigin) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite',
      stage: 'origin_check',
      code: 'APP_URL_INVALID',
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'APP_URL_INVALID',
        message: 'Unable to determine a valid application URL for the invitation link. Set APP_URL in your server environment variables.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/invite');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        message: init.message,
      },
    };
  }

  const firestore = getFirestoreForAdmin(init.app, init.meta.databaseId);
  const nowMs = Date.now();
  const expiresAtMs = nowMs + INVITE_TTL_MS;
  const expiresAtIso = new Date(expiresAtMs).toISOString();

  /* Prevent duplicate active admins (case-insensitive) or duplicate active pending invites */
  let staleInviteRefsToRemove: DocumentReference[] = [];
  try {
    const existingAdminsSnap = await firestore.collection('admins').limit(200).get();
    const activeAdmin = existingAdminsSnap.docs.find((d) => {
      const data = d.data();
      const docEmail = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
      return docEmail === emailKey && data?.active === true;
    });
    if (activeAdmin) {
      return {
        statusCode: 409,
        payload: {
          ok: false,
          code: 'ADMIN_ALREADY_EXISTS',
          message: `${emailKey} already has an active administrator account (${String(activeAdmin.data()?.role || 'admin')}). Manage their role in the table instead.`,
        },
      };
    }

    const existingInviteRefs = await findMatchingInviteRefs(firestore, emailKey);
    const existingInviteSnaps = await Promise.all(existingInviteRefs.map((ref) => ref.get()));
    for (const existingInviteSnap of existingInviteSnaps) {
      if (!existingInviteSnap.exists) continue;
      const existingData = existingInviteSnap.data();
      const status =
        typeof existingData?.status === 'string'
          ? existingData.status.trim().toLowerCase()
          : '';
      const existingExpiry = getInviteExpiryMs(existingData);

      if (status === 'accepted' || existingData?.acceptedByUid || existingData?.acceptedAt) {
        return {
          statusCode: 409,
          payload: {
            ok: false,
            code: 'INVITE_ALREADY_ACCEPTED',
            message: `The invitation for ${emailKey} has already been accepted. Delete the old record before resending if the administrator was removed.`,
          },
        };
      }

      if (existingData?.active === true && status === 'pending' && existingExpiry > nowMs) {
        return {
          statusCode: 409,
          payload: {
            ok: false,
            code: 'INVITE_ALREADY_PENDING',
            expiresAtMs: existingExpiry,
            message: `A pending invitation was already sent to ${emailKey} and expires on ${new Date(existingExpiry).toUTCString()}. Delete it before resending.`,
          },
        };
      }

      if (existingInviteSnap.ref.path !== `adminInvites/${emailKey}`) {
        staleInviteRefsToRemove.push(existingInviteSnap.ref);
      }
    }
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite',
      stage: 'duplicate_check',
      code: 'INVITE_CHECK_FAILED',
      error: err,
      meta: init.meta,
      extra: { recipientDomain: extractEmailDomain(emailKey) },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'INVITE_CHECK_FAILED',
        message: 'Could not verify existing administrator invitations. Please check server logs and try again.',
      },
    };
  }

  /* Generate cryptographically secure single-use invite token; only SHA-256 hash is persisted */
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashInviteToken(rawToken);
  const inviteUrl = `${safeOrigin}/admin?invite=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(emailKey)}`;

  const emailContent = buildInviteEmailContent({
    displayName,
    invitedEmail: emailKey,
    invitedByEmail: caller.email,
    role,
    inviteUrl,
    expiresAtIso,
  });

  /* Deliver email via Gmail SMTP FIRST; only persist pending invite & return success after SMTP confirms */
  let emailMessageId = '';
  const transporter = createTransport({
    host: emailConfig.host,
    port: emailConfig.port,
    secure: emailConfig.secure,
    requireTLS: !emailConfig.secure && emailConfig.port === 587,
    auth: {
      user: emailConfig.user,
      pass: emailConfig.pass,
    },
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
    tls: {
      minVersion: 'TLSv1.2',
    },
  });

  try {
    const info = await transporter.sendMail({
      from: buildFromAddress(emailConfig.fromEmail),
      to: emailKey,
      replyTo: caller.email,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
    });

    const accepted = normalizeSmtpRecipients(info.accepted);
    const rejected = normalizeSmtpRecipients(info.rejected);
    const rawMessageId = typeof info.messageId === 'string' ? info.messageId.trim() : '';

    if (!rawMessageId || !accepted.includes(emailKey) || rejected.includes(emailKey)) {
      const detail = rejected.includes(emailKey)
        ? `SMTP server rejected recipient ${emailKey}.`
        : 'SMTP server did not confirm acceptance of the invitation email.';
      logServerAdminDiagnostic({
        route: '/api/admin/invite',
        stage: 'send_invite_email',
        code: 'INVITE_EMAIL_FAILED',
        meta: init.meta,
        extra: {
          recipientDomain: extractEmailDomain(emailKey),
          acceptedCount: accepted.length,
          rejectedCount: rejected.length,
          hasMessageId: Boolean(rawMessageId),
          smtpHost: emailConfig.host,
          smtpPort: emailConfig.port,
          smtpSecure: emailConfig.secure,
          role,
        },
      });
      return {
        statusCode: 502,
        payload: {
          ok: false,
          code: 'INVITE_EMAIL_FAILED',
          message: `Failed to deliver invitation email: ${detail}`,
        },
      };
    }

    emailMessageId = rawMessageId;
  } catch (err) {
    const formatted = formatSmtpError(err, emailConfig.pass);
    logServerAdminDiagnostic({
      route: '/api/admin/invite',
      stage: 'send_invite_email',
      code: 'INVITE_EMAIL_FAILED',
      extra: {
        recipientDomain: extractEmailDomain(emailKey),
        smtpErrorCode: formatted.code,
        smtpHost: emailConfig.host,
        smtpPort: emailConfig.port,
        smtpSecure: emailConfig.secure,
        detail: formatted.message,
        role,
      },
    });
    return {
      statusCode: 502,
      payload: {
        ok: false,
        code: 'INVITE_EMAIL_FAILED',
        smtpCode: formatted.code,
        message: `Failed to deliver invitation email: ${formatted.message}`,
      },
    };
  } finally {
    transporter.close();
  }

  /* Email delivery confirmed — atomically persist hashed invitation, clean stale legacy docs, and log audit entry */
  try {
    const inviteRef = firestore.doc(`adminInvites/${emailKey}`);
    const existingSnap = await inviteRef.get();
    const baseData = {
      email: emailKey,
      displayName,
      role,
      active: true,
      invitedBy: caller.email,
      status: 'pending',
      tokenHash,
      expiresAtMs,
      expiresAt: Timestamp.fromMillis(expiresAtMs),
      emailMessageId,
      emailDelivered: true,
      updatedAt: FieldValue.serverTimestamp(),
    };

    const batch = firestore.batch();
    if (existingSnap.exists) {
      batch.set(
        inviteRef,
        {
          ...baseData,
          createdAt: existingSnap.data()?.createdAt || FieldValue.serverTimestamp(),
        },
        { merge: false }
      );
    } else {
      batch.set(inviteRef, {
        ...baseData,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    for (const staleRef of staleInviteRefsToRemove) {
      if (staleRef.path !== inviteRef.path) {
        batch.delete(staleRef);
      }
    }

    const logRef = firestore.collection('activity_logs').doc();
    batch.set(logRef, {
      actorUid: caller.uid,
      actorEmail: caller.email,
      actorRole: caller.role,
      action: 'invite',
      entityType: 'admin_invite',
      entityId: emailKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
      summary: `Sent ${formatRoleLabel(role)} invitation email to ${emailKey} (messageId=${emailMessageId}).`,
      timestamp: FieldValue.serverTimestamp(),
    });
    await batch.commit();

    console.info(
      JSON.stringify({
        scope: 'brand-yatra-admin-api',
        route: '/api/admin/invite',
        stage: 'invite_sent',
        status: 'delivered',
        recipientDomain: extractEmailDomain(emailKey),
        role,
        emailMessageId,
        expiresAtIso,
      })
    );

    return {
      statusCode: 200,
      payload: {
        ok: true,
        email: emailKey,
        displayName,
        role,
        status: 'pending',
        expiresAtMs,
        emailDelivered: true,
        emailMessageId,
        message: `Invitation email sent to ${emailKey} as ${formatRoleLabel(role)}.`,
      },
    };
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite',
      stage: 'persist_invite',
      code: 'INVITE_PERSIST_FAILED',
      error: err,
      meta: init.meta,
      extra: {
        recipientDomain: extractEmailDomain(emailKey),
        emailMessageId,
        role,
      },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'INVITE_PERSIST_FAILED',
        emailMessageId,
        message:
          'Invitation email was sent, but saving the invitation record failed. Please check server logs before resending.',
      },
    };
  }
}

export async function handleAdminInviteVerifyRequest(
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const rawInviteToken =
    typeof bodyObj.token === 'string' ? bodyObj.token.trim() : '';
  const bodyEmail =
    typeof bodyObj.email === 'string' ? bodyObj.email.trim().toLowerCase() : '';

  if (!rawInviteToken || rawInviteToken.length < 16 || rawInviteToken.length > 256) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVITE_TOKEN_INVALID',
        message: 'This invitation link is invalid or incomplete.',
      },
    };
  }

  if (bodyEmail && (!EMAIL_REGEX.test(bodyEmail) || !isSafeInviteDocId(bodyEmail))) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_EMAIL',
        message: 'This invitation link contains an invalid email address.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/invite-verify');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        message: init.message,
      },
    };
  }

  const { app, meta } = init;
  const firestore = getFirestoreForAdmin(app, meta.databaseId);
  const presentedHash = hashInviteToken(rawInviteToken);

  try {
    let inviteSnaps;
    if (bodyEmail) {
      const refs = await findMatchingInviteRefs(firestore, bodyEmail);
      inviteSnaps = await Promise.all(refs.map((ref) => ref.get()));
    } else {
      const allSnap = await firestore.collection('adminInvites').limit(200).get();
      inviteSnaps = allSnap.docs;
    }

    const existingSnaps = inviteSnaps.filter((s) => s.exists);
    const matchingHashSnap = existingSnaps.find((snap) => {
      const d = snap.data() || {};
      const stored = typeof d.tokenHash === 'string' ? d.tokenHash : '';
      return stored && timingSafeHexEqual(stored, presentedHash);
    });

    if (!matchingHashSnap) {
      if (bodyEmail && existingSnaps.length > 0) {
        const hasAccepted = existingSnaps.some((s) => {
          const d = s.data() || {};
          const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
          return st === 'accepted' || Boolean(d.acceptedByUid) || Boolean(d.acceptedAt);
        });
        if (hasAccepted) {
          return {
            statusCode: 409,
            payload: {
              ok: false,
              code: 'INVITE_ALREADY_ACCEPTED',
              message: 'This invitation link has already been used. Sign in to the Admin Console with your account.',
            },
          };
        }
        const hasExpired = existingSnaps.some((s) => {
          const d = s.data() || {};
          const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
          return st === 'expired';
        });
        if (hasExpired) {
          return {
            statusCode: 410,
            payload: {
              ok: false,
              code: 'INVITE_EXPIRED',
              message: 'This invitation link has expired. Ask the Super Admin to send a fresh invitation.',
            },
          };
        }
        const hasRevoked = existingSnaps.some((s) => {
          const d = s.data() || {};
          const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
          return st === 'revoked' || d.active === false;
        });
        if (hasRevoked) {
          return {
            statusCode: 403,
            payload: {
              ok: false,
              code: 'INVITE_REVOKED',
              message: 'This invitation is no longer active. Ask the Super Admin to send a new invitation.',
            },
          };
        }
        return {
          statusCode: 403,
          payload: {
            ok: false,
            code: 'INVITE_TOKEN_INVALID',
            message: 'This invitation link is invalid or has been replaced by a newer invitation.',
          },
        };
      }
      return {
        statusCode: 404,
        payload: {
          ok: false,
          code: 'INVITE_NOT_FOUND',
          message: 'This invitation link is invalid, expired, or has been deleted by the Super Admin.',
        },
      };
    }

    const invite = matchingHashSnap.data() || {};
    const inviteEmail = (
      typeof invite.email === 'string' && invite.email.trim()
        ? invite.email
        : matchingHashSnap.id
    )
      .trim()
      .toLowerCase();

    if (bodyEmail && bodyEmail !== inviteEmail) {
      return {
        statusCode: 403,
        payload: {
          ok: false,
          code: 'INVITE_TOKEN_INVALID',
          message: 'This invitation link does not match the email address provided.',
        },
      };
    }

    const status = typeof invite.status === 'string' ? invite.status.trim().toLowerCase() : '';
    if (status === 'accepted' || invite.acceptedByUid || invite.acceptedAt) {
      return {
        statusCode: 409,
        payload: {
          ok: false,
          code: 'INVITE_ALREADY_ACCEPTED',
          message: 'This invitation link has already been used. Sign in to the Admin Console with your account.',
        },
      };
    }

    if (invite.active !== true || status === 'revoked') {
      return {
        statusCode: 403,
        payload: {
          ok: false,
          code: 'INVITE_REVOKED',
          message: 'This invitation is no longer active. Ask the Super Admin to send a new invitation.',
        },
      };
    }

    const nowMs = Date.now();
    const expiresAtMs = getInviteExpiryMs(invite);
    if (!expiresAtMs || expiresAtMs <= nowMs) {
      await matchingHashSnap.ref.update({
        active: false,
        status: 'expired',
        updatedAt: FieldValue.serverTimestamp(),
      });
      return {
        statusCode: 410,
        payload: {
          ok: false,
          code: 'INVITE_EXPIRED',
          message: 'This invitation link has expired. Ask the Super Admin to send a fresh invitation.',
        },
      };
    }

    const inviteRole =
      invite.role === 'super_admin' || invite.role === 'editor'
        ? (invite.role as InviteAdminRole)
        : null;
    if (!inviteRole) {
      return {
        statusCode: 400,
        payload: {
          ok: false,
          code: 'INVALID_ROLE',
          message: 'This invitation is missing a valid administrator role.',
        },
      };
    }

    /* Check account existence ONLY after the invite token hash has been cryptographically verified */
    let accountExists: boolean | null = null;
    let hasPasswordProvider = false;
    let hasGoogleProvider = false;
    try {
      const userRecord = await getAuth(app).getUserByEmail(inviteEmail);
      accountExists = true;
      const providers = userRecord.providerData.map((p) => p.providerId);
      hasPasswordProvider = providers.includes('password');
      hasGoogleProvider = providers.includes('google.com');
    } catch (lookupErr) {
      const errCode =
        lookupErr && typeof lookupErr === 'object' && 'code' in lookupErr
          ? String((lookupErr as { code?: unknown }).code || '')
          : '';
      if (errCode === 'auth/user-not-found') {
        accountExists = false;
      } else {
        logServerAdminDiagnostic({
          route: '/api/admin/invite-verify',
          stage: 'auth_user_lookup',
          code: 'AUTH_LOOKUP_SKIPPED',
          error: lookupErr,
          meta,
          extra: { recipientDomain: extractEmailDomain(inviteEmail) },
        });
      }
    }

    const displayName = (
      typeof invite.displayName === 'string' && invite.displayName.trim()
        ? invite.displayName.trim()
        : inviteEmail
    ).slice(0, 120);

    return {
      statusCode: 200,
      payload: {
        ok: true,
        email: inviteEmail,
        displayName,
        role: inviteRole,
        roleLabel: formatRoleLabel(inviteRole),
        expiresAtMs,
        accountExists,
        hasPasswordProvider,
        hasGoogleProvider,
      },
    };
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite-verify',
      stage: 'verify_invite',
      code: 'INVITE_VERIFY_FAILED',
      error: err,
      meta,
      extra: { recipientDomain: bodyEmail ? extractEmailDomain(bodyEmail) : undefined },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'INVITE_VERIFY_FAILED',
        message: 'Unable to verify this invitation link right now. Please try again.',
      },
    };
  }
}

export async function handleAdminInviteAcceptRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'MISSING_AUTH_HEADER',
        message: 'Please sign in with the invited email address to accept this invitation.',
      },
    };
  }

  const idToken = headerStr.slice('Bearer '.length).trim();
  if (!idToken) {
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'EMPTY_TOKEN',
        message: 'Empty Firebase ID token.',
      },
    };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const rawInviteToken =
    typeof bodyObj.token === 'string' ? bodyObj.token.trim() : '';
  const bodyEmail =
    typeof bodyObj.email === 'string' ? bodyObj.email.trim().toLowerCase() : '';

  if (!rawInviteToken || rawInviteToken.length < 16 || rawInviteToken.length > 256) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVITE_TOKEN_INVALID',
        message: 'This invitation link is invalid or incomplete.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/invite-accept');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        message: init.message,
      },
    };
  }

  const { app, meta } = init;
  const authAdmin = getAuth(app);
  let decoded;
  try {
    decoded = await authAdmin.verifyIdToken(idToken);
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite-accept',
      stage: 'verify_id_token',
      code: 'TOKEN_INVALID',
      error: err,
      meta,
    });
    return {
      statusCode: 401,
      payload: {
        ok: false,
        code: 'TOKEN_INVALID',
        message: 'Your sign-in session is invalid or expired. Please sign in again.',
      },
    };
  }

  const verifiedEmail = (decoded.email || '').trim().toLowerCase();
  if (
    !verifiedEmail ||
    !EMAIL_REGEX.test(verifiedEmail) ||
    !isSafeInviteDocId(verifiedEmail)
  ) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'EMAIL_INVALID',
        message: 'Your authenticated account does not have a valid email address.',
      },
    };
  }

  if (bodyEmail && bodyEmail !== verifiedEmail) {
    return {
      statusCode: 403,
      payload: {
        ok: false,
        code: 'INVITE_EMAIL_MISMATCH',
        message: `This invitation was sent to ${bodyEmail}, but you are signed in as ${verifiedEmail}. Sign out and sign in with ${bodyEmail}.`,
      },
    };
  }

  const presentedHash = hashInviteToken(rawInviteToken);
  const firestore = getFirestoreForAdmin(app, meta.databaseId);

  let candidateRefs: DocumentReference[] = [];
  try {
    candidateRefs = await findMatchingInviteRefs(firestore, verifiedEmail);
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite-accept',
      stage: 'lookup_invites',
      code: 'INVITE_ACCEPT_FAILED',
      error: err,
      meta,
      extra: { recipientDomain: extractEmailDomain(verifiedEmail) },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'INVITE_ACCEPT_FAILED',
        message: 'Unable to locate your invitation record right now. Please try again.',
      },
    };
  }

  let acceptedRole: InviteAdminRole | null = null;
  let acceptedDisplayName = '';
  let acceptedAtMs = 0;

  try {
    const txOutcome = await firestore.runTransaction<
      | { ok: true; role: InviteAdminRole; displayName: string; acceptedAtMs: number; updatedInviteCount: number }
      | { ok: false; statusCode: number; code: string; message: string }
    >(async (tx) => {
      const refsByPath = new Map<string, DocumentReference>();
      const canonicalRef = firestore.doc(`adminInvites/${verifiedEmail}`);
      refsByPath.set(canonicalRef.path, canonicalRef);
      for (const ref of candidateRefs) {
        refsByPath.set(ref.path, ref);
      }

      /* Execute ALL reads strictly before ANY writes */
      const readRefs = Array.from(refsByPath.values());
      const inviteSnaps = await Promise.all(readRefs.map((ref) => tx.get(ref)));
      const adminRef = firestore.doc(`admins/${decoded.uid}`);
      const adminSnap = await tx.get(adminRef);
      const allAdminsSnap = await tx.get(firestore.collection('admins').limit(200));

      const existingSnaps = inviteSnaps.filter((s) => s.exists);
      if (existingSnaps.length === 0) {
        return {
          ok: false,
          statusCode: 404,
          code: 'INVITE_NOT_FOUND',
          message: `No active invitation was found for ${verifiedEmail}. Make sure you are signed in with the exact email address that received the invite.`,
        };
      }

      /* Prefer a matching pending/active invite whose token hash matches the link presented */
      const matchingPendingSnap = existingSnaps.find((snap) => {
        const d = snap.data() || {};
        const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
        const stored = typeof d.tokenHash === 'string' ? d.tokenHash : '';
        return d.active === true && st !== 'revoked' && st !== 'accepted' && stored && timingSafeHexEqual(stored, presentedHash);
      });

      const primarySnap =
        matchingPendingSnap ||
        existingSnaps.find((s) => s.ref.path === canonicalRef.path) ||
        existingSnaps[0];
      const inviteRef = primarySnap.ref;
      const invite = primarySnap.data() || {};
      const status = typeof invite.status === 'string' ? invite.status.trim().toLowerCase() : '';

      if (status === 'accepted' || invite.acceptedByUid || invite.acceptedAt) {
        if (!adminSnap.exists || adminSnap.data()?.active !== true) {
          return {
            ok: false,
            statusCode: 409,
            code: 'INVITE_ACCEPTED_MISSING_ADMIN',
            message:
              'This invitation was already marked accepted, but no active administrator profile exists for your account. Ask the Super Admin to delete the old invite and send a new one.',
          };
        }
        return {
          ok: false,
          statusCode: 409,
          code: 'INVITE_ALREADY_ACCEPTED',
          message: 'This invitation has already been accepted. Click "Re-check Permissions" to open the Admin Console.',
        };
      }

      if (invite.active !== true || status === 'revoked') {
        return {
          ok: false,
          statusCode: 403,
          code: 'INVITE_REVOKED',
          message: 'This invitation is no longer active. Ask the Super Admin to send a new invitation.',
        };
      }

      const storedHash = typeof invite.tokenHash === 'string' ? invite.tokenHash : '';
      if (!storedHash || !timingSafeHexEqual(storedHash, presentedHash)) {
        return {
          ok: false,
          statusCode: 403,
          code: 'INVITE_TOKEN_INVALID',
          message: 'This invitation link is invalid or has been replaced by a newer invitation.',
        };
      }

      const nowMs = Date.now();
      const expiresAtMs = getInviteExpiryMs(invite);
      if (!expiresAtMs || expiresAtMs <= nowMs) {
        tx.update(inviteRef, {
          active: false,
          status: 'expired',
          updatedAt: FieldValue.serverTimestamp(),
        });
        return {
          ok: false,
          statusCode: 410,
          code: 'INVITE_EXPIRED',
          message: 'This invitation link has expired. Ask the Super Admin to send a fresh invitation.',
        };
      }

      const inviteRole =
        invite.role === 'super_admin' || invite.role === 'editor'
          ? (invite.role as InviteAdminRole)
          : null;
      if (!inviteRole) {
        return {
          ok: false,
          statusCode: 400,
          code: 'INVALID_ROLE',
          message: 'This invitation is missing a valid administrator role.',
        };
      }

      if (adminSnap.exists && adminSnap.data()?.active === false) {
        return {
          ok: false,
          statusCode: 403,
          code: 'ADMIN_DEACTIVATED',
          message: 'This administrator account has been deactivated and cannot accept an invitation.',
        };
      }

      const duplicateAdmin = allAdminsSnap.docs.find((d) => {
        if (d.id === decoded.uid) return false;
        const data = d.data() || {};
        const docEmail = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
        return docEmail === verifiedEmail && data.active === true;
      });
      if (duplicateAdmin) {
        return {
          ok: false,
          statusCode: 409,
          code: 'ADMIN_ALREADY_EXISTS',
          message: `An active administrator record already exists for ${verifiedEmail}. Sign in with that account instead.`,
        };
      }

      const displayName = (
        (typeof invite.displayName === 'string' && invite.displayName.trim()) ||
        (typeof decoded.name === 'string' && decoded.name.trim()) ||
        'Brand Yatra Administrator'
      ).slice(0, 120);
      const addedBy =
        typeof invite.invitedBy === 'string' && invite.invitedBy.trim()
          ? invite.invitedBy.trim().slice(0, 180)
          : 'admin_invite';

      if (adminSnap.exists) {
        tx.update(adminRef, {
          uid: decoded.uid,
          email: verifiedEmail,
          displayName,
          role: inviteRole,
          active: true,
          addedBy,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        tx.set(adminRef, {
          uid: decoded.uid,
          email: verifiedEmail,
          displayName,
          role: inviteRole,
          active: true,
          addedBy,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      const acceptedUpdate = {
        active: false,
        status: 'accepted',
        acceptedByUid: decoded.uid,
        acceptedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        tokenHash: FieldValue.delete(),
      };
      let updatedInviteCount = 0;
      for (const snap of existingSnaps) {
        const d = snap.data() || {};
        const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
        if (
          snap.ref.path === inviteRef.path ||
          st !== 'accepted' ||
          d.active === true ||
          d.acceptedByUid !== decoded.uid ||
          !d.acceptedAt
        ) {
          tx.update(snap.ref, acceptedUpdate);
          updatedInviteCount += 1;
        }
      }

      const logRef = firestore.collection('activity_logs').doc();
      tx.set(logRef, {
        actorUid: decoded.uid,
        actorEmail: verifiedEmail,
        actorRole: inviteRole,
        action: 'activate',
        entityType: 'admin',
        entityId: decoded.uid,
        summary: `Accepted ${formatRoleLabel(inviteRole)} invitation from ${addedBy}.`,
        timestamp: FieldValue.serverTimestamp(),
      });

      return {
        ok: true,
        role: inviteRole,
        displayName,
        acceptedAtMs: nowMs,
        updatedInviteCount,
      };
    });

    if (!txOutcome.ok) {
      return {
        statusCode: txOutcome.statusCode,
        payload: {
          ok: false,
          code: txOutcome.code,
          message: txOutcome.message,
        },
      };
    }

    acceptedRole = txOutcome.role;
    acceptedDisplayName = txOutcome.displayName;
    acceptedAtMs = txOutcome.acceptedAtMs;
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite-accept',
      stage: 'accept_transaction',
      code: 'INVITE_ACCEPT_FAILED',
      error: err,
      meta,
      extra: { recipientDomain: extractEmailDomain(verifiedEmail) },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'INVITE_ACCEPT_FAILED',
        message: 'Unable to activate your administrator account right now. Please try again.',
      },
    };
  }

  /* Possession of the emailed single-use token + exact email match proves inbox ownership;
   * mark emailVerified true (if still false) and sync custom claims without touching password. */
  let claimsSynced = false;
  let emailVerifiedSynced = Boolean(decoded.email_verified);
  let claimsWarning: string | undefined;
  try {
    const userRecord = await authAdmin.getUser(decoded.uid);
    if (!userRecord.emailVerified) {
      await authAdmin.updateUser(decoded.uid, { emailVerified: true });
      emailVerifiedSynced = true;
    }
    await authAdmin.setCustomUserClaims(decoded.uid, {
      ...(userRecord.customClaims || {}),
      admin: true,
      role: acceptedRole,
    });
    claimsSynced = true;
  } catch (err) {
    claimsWarning =
      'Your admin account is active, but automatic custom-claim sync could not finish. A Super Admin can click "Sync Claims" if needed.';
    logServerAdminDiagnostic({
      route: '/api/admin/invite-accept',
      stage: 'set_custom_claims',
      code: 'CLAIMS_SYNC_WARNING',
      error: err,
      meta,
      extra: { recipientDomain: extractEmailDomain(verifiedEmail), role: acceptedRole },
    });
    /* Active Firestore admins/{uid} record still grants access via hasActiveAdminRecord() */
  }

  console.info(
    JSON.stringify({
      scope: 'brand-yatra-admin-api',
      route: '/api/admin/invite-accept',
      stage: 'invite_accepted',
      status: 'accepted',
      recipientDomain: extractEmailDomain(verifiedEmail),
      role: acceptedRole,
      emailVerifiedSynced,
      claimsSynced,
    })
  );

  return {
    statusCode: 200,
    payload: {
      ok: true,
      uid: decoded.uid,
      email: verifiedEmail,
      displayName: acceptedDisplayName,
      role: acceptedRole,
      inviteStatus: 'accepted',
      acceptedByUid: decoded.uid,
      acceptedAtMs,
      emailVerifiedSynced,
      claimsSynced,
      ...(claimsWarning ? { claimsWarning } : {}),
      message: `Invitation accepted! Your ${formatRoleLabel(acceptedRole)} access is now active.`,
    },
  };
}

function isSafeInviteDocId(docId: string): boolean {
  return (
    docId.length >= 1 &&
    docId.length <= 200 &&
    !docId.includes('/') &&
    !docId.includes('\\') &&
    !docId.includes('..') &&
    docId !== '.' &&
    !docId.includes('\0')
  );
}

/**
 * Finds all adminInvites document references matching a normalized email
 * (including legacy mixed-case document IDs or mixed-case email fields).
 */
async function findMatchingInviteRefs(
  firestore: ReturnType<typeof getFirestoreForAdmin>,
  emailKey: string,
  explicitDocId?: string
): Promise<DocumentReference[]> {
  const refsByPath = new Map<string, DocumentReference>();

  const canonicalRef = firestore.doc(`adminInvites/${emailKey}`);
  const canonicalSnap = await canonicalRef.get();
  if (canonicalSnap.exists) {
    refsByPath.set(canonicalRef.path, canonicalRef);
  }

  if (explicitDocId && explicitDocId !== emailKey && isSafeInviteDocId(explicitDocId)) {
    const explicitRef = firestore.doc(`adminInvites/${explicitDocId}`);
    const explicitSnap = await explicitRef.get();
    if (explicitSnap.exists) {
      const explicitData = explicitSnap.data() || {};
      const explicitEmail =
        typeof explicitData.email === 'string'
          ? explicitData.email.trim().toLowerCase()
          : explicitSnap.id.trim().toLowerCase();
      if (explicitEmail === emailKey || explicitSnap.id.trim().toLowerCase() === emailKey) {
        refsByPath.set(explicitRef.path, explicitRef);
      }
    }
  }

  /* Bounded scan catches legacy mixed-case IDs or email fields that exact-match queries miss */
  const allSnap = await firestore.collection('adminInvites').limit(200).get();
  for (const d of allSnap.docs) {
    const data = d.data() || {};
    const docEmail = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const idLower = d.id.trim().toLowerCase();
    if (docEmail === emailKey || idLower === emailKey) {
      refsByPath.set(d.ref.path, d.ref);
    }
  }

  return Array.from(refsByPath.values());
}

export async function handleAdminInviteDeleteRequest(
  authHeader: string | string[] | undefined,
  rawBody: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const caller = await requireVerifiedAdmin(authHeader, {
    requiredRole: 'super_admin',
    route: '/api/admin/invite-delete',
  });
  if (!caller.ok) {
    return { statusCode: caller.statusCode, payload: caller.payload };
  }

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const emailKey =
    typeof bodyObj.email === 'string' ? bodyObj.email.trim().toLowerCase() : '';
  const rawDocId =
    typeof bodyObj.docId === 'string' ? bodyObj.docId.trim() : '';

  if (!emailKey || emailKey.length < 5 || emailKey.length > 180 || !EMAIL_REGEX.test(emailKey)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_EMAIL',
        message: 'A valid invitation email address is required.',
      },
    };
  }

  if (rawDocId && !isSafeInviteDocId(rawDocId)) {
    return {
      statusCode: 400,
      payload: {
        ok: false,
        code: 'INVALID_INVITE_ID',
        message: 'Invalid invitation document identifier.',
      },
    };
  }

  const init = resolveAdminApp('/api/admin/invite-delete');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        message: init.message,
      },
    };
  }

  const firestore = getFirestoreForAdmin(init.app, init.meta.databaseId);

  try {
    const matchingRefs = await findMatchingInviteRefs(firestore, emailKey, rawDocId || undefined);

    if (matchingRefs.length === 0) {
      return {
        statusCode: 404,
        payload: {
          ok: false,
          code: 'INVITE_NOT_FOUND',
          message: `No invitation request was found for ${emailKey}.`,
        },
      };
    }

    /* Safety guard: never delete an accepted invitation tied to an active administrator */
    const matchingSnaps = await Promise.all(matchingRefs.map((ref) => ref.get()));
    const hasAcceptedInvite = matchingSnaps.some((snap) => {
      const d = snap.data() || {};
      const st = typeof d.status === 'string' ? d.status.trim().toLowerCase() : '';
      return st === 'accepted' || Boolean(d.acceptedByUid) || Boolean(d.acceptedAt);
    });
    if (hasAcceptedInvite) {
      const adminsSnap = await firestore.collection('admins').limit(200).get();
      const acceptedUids = new Set(
        matchingSnaps
          .map((snap) => snap.data()?.acceptedByUid)
          .filter((uid): uid is string => typeof uid === 'string' && uid.length > 0)
      );
      const activeAdminExists = adminsSnap.docs.some((d) => {
        const data = d.data() || {};
        const docEmail = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
        return data.active === true && (docEmail === emailKey || acceptedUids.has(d.id));
      });
      if (activeAdminExists) {
        return {
          statusCode: 409,
          payload: {
            ok: false,
            code: 'INVITE_ALREADY_ACCEPTED',
            message: `Cannot delete the accepted invitation for active administrator ${emailKey}. Manage the administrator account instead.`,
          },
        };
      }
    }

    const batch = firestore.batch();
    for (const ref of matchingRefs) {
      batch.delete(ref);
    }
    const logRef = firestore.collection('activity_logs').doc();
    batch.set(logRef, {
      actorUid: caller.uid,
      actorEmail: caller.email,
      actorRole: caller.role,
      action: 'delete',
      entityType: 'admin_invite',
      entityId: emailKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
      summary: `Deleted ${matchingRefs.length} invitation record(s) for ${emailKey}.`,
      timestamp: FieldValue.serverTimestamp(),
    });
    await batch.commit();

    console.info(
      JSON.stringify({
        scope: 'brand-yatra-admin-api',
        route: '/api/admin/invite-delete',
        stage: 'invite_deleted',
        status: 'deleted',
        recipientDomain: extractEmailDomain(emailKey),
        deletedCount: matchingRefs.length,
      })
    );

    return {
      statusCode: 200,
      payload: {
        ok: true,
        email: emailKey,
        deletedCount: matchingRefs.length,
        message: `Invitation request for ${emailKey} deleted.`,
      },
    };
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/invite-delete',
      stage: 'delete_invite',
      code: 'INVITE_DELETE_FAILED',
      error: err,
      meta: init.meta,
      extra: { recipientDomain: extractEmailDomain(emailKey) },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'INVITE_DELETE_FAILED',
        message: 'Unable to delete the invitation request right now. Please try again.',
      },
    };
  }
}
