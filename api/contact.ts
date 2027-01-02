import {
  extractClientIp,
  handleContactRequest,
  inspectEmailProviderConfig,
} from '../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

function isStatusRequest(req: ServerlessRequest): boolean {
  const action = req.query?.action;
  if (action === 'status' || (Array.isArray(action) && action[0] === 'status')) {
    return true;
  }
  if (req.url) {
    try {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      return pathname.endsWith('/api/contact/status') || pathname.endsWith('/contact/status');
    } catch {
      return false;
    }
  }
  return false;
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (isStatusRequest(req)) {
    if (req.method && req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      res.status(405).json({ ok: false, message: 'Method not allowed' });
      return;
    }
    const status = inspectEmailProviderConfig();
    res.status(200).json({
      emailConfigured: status.configured,
      missingVars: status.missingVars,
    });
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, message: 'Method not allowed' });
    return;
  }

  const clientIp = extractClientIp(
    req.headers['x-forwarded-for'],
    req.socket?.remoteAddress
  );

  let parsedBody = req.body;
  if (typeof parsedBody === 'string') {
    try {
      parsedBody = JSON.parse(parsedBody);
    } catch {
      parsedBody = {};
    }
  }

  const result = await handleContactRequest(parsedBody ?? {}, clientIp);
  res.status(result.statusCode).json(result.payload);
}
