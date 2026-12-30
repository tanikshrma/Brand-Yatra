import { handleMediaSignedUrlRequest } from '../../src/server/cloudinary.ts';
import { logServerAdminDiagnostic } from '../../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return;
  }

  try {
    const authHeader = req.headers.authorization ?? req.headers.Authorization;
    const result = await handleMediaSignedUrlRequest(authHeader, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/media/signed-url',
      stage: 'handler_exception',
      code: 'UNHANDLED_MEDIA_SIGNED_URL_ERROR',
      error: err,
    });
    res.status(500).json({
      ok: false,
      code: 'UNHANDLED_MEDIA_SIGNED_URL_ERROR',
      message: 'Unexpected error while generating signed Cloudinary URL.',
    });
  }
}
