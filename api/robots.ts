import {
  buildRobotsTxt,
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

export default function handler(req: ServerlessRequest, res: ServerlessResponse) {
  const origin = resolveRequestOrigin({
    forwardedProto: req.headers['x-forwarded-proto'],
    hostHeader: req.headers.host,
  });
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.status(200).send(buildRobotsTxt(origin));
}
