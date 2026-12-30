import {
  buildSitemapXml,
  resolveRequestOrigin,
} from '../src/server/shared.ts';

interface ServerlessRequest {
  headers: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  send: (body: string) => void;
  setHeader: (key: string, value: string) => void;
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  const origin = resolveRequestOrigin({
    forwardedProto: req.headers['x-forwarded-proto'],
    hostHeader: req.headers.host,
  });
  const xml = await buildSitemapXml(origin);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.status(200).send(xml);
}
