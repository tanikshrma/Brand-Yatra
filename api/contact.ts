import {
  extractClientIp,
  handleContactRequest,
} from '../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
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
