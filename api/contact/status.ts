import { inspectEmailProviderConfig } from '../../src/server/shared.ts';

interface ServerlessRequest {
  method?: string;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader: (key: string, value: string) => void;
}

export default function handler(req: ServerlessRequest, res: ServerlessResponse) {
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
}
