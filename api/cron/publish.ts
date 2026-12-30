import { handleScheduledPublishCron } from '../../src/server/cron.ts';
import { logServerAdminDiagnostic } from '../../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return;
  }

  try {
    const authHeader = req.headers.authorization ?? req.headers.Authorization;
    const result = await handleScheduledPublishCron(authHeader);
    res.status(result.statusCode).json(result.payload);
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/cron/publish',
      stage: 'handler_exception',
      code: 'UNHANDLED_CRON_ERROR',
      error: err,
    });
    res.status(500).json({
      ok: false,
      code: 'UNHANDLED_CRON_ERROR',
      message: 'Unexpected error while running scheduled publish job.',
    });
  }
}
