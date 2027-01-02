import {
  bootstrapSuperAdmin,
  logServerAdminDiagnostic,
  resolveRequestOrigin,
  syncAdminClaims,
  verifyFirebaseBearerToken,
} from '../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
  url?: string;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

type AdminAction =
  | 'verify'
  | 'bootstrap'
  | 'claims'
  | 'seed'
  | 'invite'
  | 'invite-verify'
  | 'invite-accept'
  | 'invite-delete';

const ACTION_CONFIG: Record<
  AdminAction,
  { route: string; errorCode: string; errorMessage: string }
> = {
  verify: {
    route: '/api/admin/verify',
    errorCode: 'UNHANDLED_VERIFY_ERROR',
    errorMessage:
      'Unexpected server error while verifying administrator permissions. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  bootstrap: {
    route: '/api/admin/bootstrap',
    errorCode: 'UNHANDLED_BOOTSTRAP_ERROR',
    errorMessage:
      'Unexpected server error while bootstrapping super administrator. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  claims: {
    route: '/api/admin/claims',
    errorCode: 'UNHANDLED_CLAIMS_ERROR',
    errorMessage:
      'Unexpected server error while syncing administrator custom claims. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  seed: {
    route: '/api/admin/seed',
    errorCode: 'UNHANDLED_SEED_ERROR',
    errorMessage:
      'Unexpected server error while importing website data. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  invite: {
    route: '/api/admin/invite',
    errorCode: 'UNHANDLED_INVITE_ERROR',
    errorMessage:
      'Unexpected server error while sending administrator invitation. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  'invite-verify': {
    route: '/api/admin/invite-verify',
    errorCode: 'UNHANDLED_INVITE_VERIFY_ERROR',
    errorMessage:
      'Unexpected server error while verifying administrator invitation. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  'invite-accept': {
    route: '/api/admin/invite-accept',
    errorCode: 'UNHANDLED_INVITE_ACCEPT_ERROR',
    errorMessage:
      'Unexpected server error while accepting administrator invitation. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
  'invite-delete': {
    route: '/api/admin/invite-delete',
    errorCode: 'UNHANDLED_INVITE_DELETE_ERROR',
    errorMessage:
      'Unexpected server error while deleting administrator invitation. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
  },
};

function resolveAction(req: ServerlessRequest): string {
  const fromQuery = req.query?.action;
  if (typeof fromQuery === 'string' && fromQuery.trim()) {
    return fromQuery.trim().toLowerCase();
  }
  if (Array.isArray(fromQuery) && fromQuery[0]?.trim()) {
    return fromQuery[0].trim().toLowerCase();
  }
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const queryAction = parsed.searchParams.get('action');
      if (queryAction?.trim()) {
        return queryAction.trim().toLowerCase();
      }
      const match = parsed.pathname.match(/\/api\/admin\/([^/]+)\/?$/);
      if (match?.[1] && match[1] !== '[action]') {
        return decodeURIComponent(match[1]).trim().toLowerCase();
      }
    } catch {
      return '';
    }
  }
  return '';
}

function parseJsonBody(body: unknown): unknown {
  if (typeof body !== 'string') return body ?? {};
  try {
    return JSON.parse(body);
  } catch {
    return {};
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const action = resolveAction(req);
  if (!(action in ACTION_CONFIG)) {
    res.status(404).json({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Unknown admin API endpoint.',
    });
    return;
  }

  const typedAction = action as AdminAction;
  const config = ACTION_CONFIG[typedAction];

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed',
    });
    return;
  }

  try {
    const authHeader = req.headers?.authorization ?? req.headers?.Authorization;
    const body = parseJsonBody(req.body);

    let result: { statusCode: number; payload: Record<string, unknown> };
    switch (typedAction) {
      case 'verify':
        result = await verifyFirebaseBearerToken(authHeader);
        break;
      case 'bootstrap':
        result = await bootstrapSuperAdmin(authHeader);
        break;
      case 'claims':
        result = await syncAdminClaims(authHeader, body);
        break;
      case 'seed': {
        const { handleAdminSeedRequest } = await import('../src/server/seed.ts');
        result = await handleAdminSeedRequest(authHeader, body);
        break;
      }
      case 'invite': {
        const origin = resolveRequestOrigin({
          forwardedProto: req.headers?.['x-forwarded-proto'],
          hostHeader: req.headers?.host,
        });
        const { handleAdminInviteRequest } = await import('../src/server/invite.ts');
        result = await handleAdminInviteRequest(authHeader, body, origin);
        break;
      }
      case 'invite-verify': {
        const { handleAdminInviteVerifyRequest } = await import('../src/server/invite.ts');
        result = await handleAdminInviteVerifyRequest(body);
        break;
      }
      case 'invite-accept': {
        const { handleAdminInviteAcceptRequest } = await import('../src/server/invite.ts');
        result = await handleAdminInviteAcceptRequest(authHeader, body);
        break;
      }
      case 'invite-delete': {
        const { handleAdminInviteDeleteRequest } = await import('../src/server/invite.ts');
        result = await handleAdminInviteDeleteRequest(authHeader, body);
        break;
      }
    }

    res.status(result.statusCode).json(result.payload);
  } catch (err) {
    logServerAdminDiagnostic({
      route: config.route,
      stage: 'handler_exception',
      code: config.errorCode,
      error: err,
    });
    res.status(500).json({
      ok: false,
      code: config.errorCode,
      message: config.errorMessage,
    });
  }
}
