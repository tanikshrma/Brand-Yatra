import { handleMediaVisibilityRequest } from '../../src/server/cloudinary.ts';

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

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, message: 'Method not allowed' });
    return;
  }

  const result = await handleMediaVisibilityRequest(
    req.headers.authorization,
    req.body ?? {}
  );
  res.status(result.statusCode).json(result.payload);
}
