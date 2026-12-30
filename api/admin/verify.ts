import {
  logServerAdminDiagnostic,
  verifyFirebaseBearerToken,
} from '../../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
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
    const authHeader =
      req.headers.authorization ?? req.headers.Authorization;
    const result = await verifyFirebaseBearerToken(authHeader);
    res.status(result.statusCode).json(result.payload);
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/verify',
      stage: 'handler_exception',
      code: 'UNHANDLED_VERIFY_ERROR',
      error: err,
    });
    res.status(500).json({
      ok: false,
      code: 'UNHANDLED_VERIFY_ERROR',
      message:
        'Unexpected server error while verifying administrator permissions. Inspect Vercel Function Logs for scope "brand-yatra-admin-api".',
    });
  }
}
