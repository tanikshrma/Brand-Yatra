import {
  getMediaStatusPayload,
  handleMediaDeleteRequest,
  handleMediaListRequest,
  handleMediaSignRequest,
  handleMediaSignedUrlRequest,
  handleMediaVisibilityRequest,
} from '../src/server/cloudinary.ts';
import { logServerAdminDiagnostic } from '../src/server/shared.ts';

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

type MediaAction = 'status' | 'list' | 'sign' | 'delete' | 'visibility' | 'signed-url';

const POST_ACTION_CONFIG: Record<
  Exclude<MediaAction, 'status' | 'list'>,
  { route: string; errorCode: string; errorMessage: string }
> = {
  sign: {
    route: '/api/media/sign',
    errorCode: 'UNHANDLED_MEDIA_SIGN_ERROR',
    errorMessage: 'Unexpected error while signing Cloudinary upload request.',
  },
  delete: {
    route: '/api/media/delete',
    errorCode: 'UNHANDLED_MEDIA_DELETE_ERROR',
    errorMessage: 'Unexpected error while deleting Cloudinary asset.',
  },
  visibility: {
    route: '/api/media/visibility',
    errorCode: 'UNHANDLED_MEDIA_VISIBILITY_ERROR',
    errorMessage: 'Unexpected error while updating Cloudinary asset visibility.',
  },
  'signed-url': {
    route: '/api/media/signed-url',
    errorCode: 'UNHANDLED_MEDIA_SIGNED_URL_ERROR',
    errorMessage: 'Unexpected error while generating signed Cloudinary URL.',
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
      const match = parsed.pathname.match(/\/api\/media\/([^/]+)\/?$/);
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

  if (action === 'status') {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      res.status(405).json({
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
        message: 'Method not allowed',
      });
      return;
    }
    res.status(200).json(getMediaStatusPayload());
    return;
  }

  if (action === 'list') {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      res.status(405).json({
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
        message: 'Method not allowed',
      });
      return;
    }
    try {
      const authHeader = req.headers?.authorization ?? req.headers?.Authorization;
      const result = await handleMediaListRequest(authHeader);
      res.status(result.statusCode).json(result.payload);
    } catch (err) {
      logServerAdminDiagnostic({
        route: '/api/media/list',
        stage: 'handler_exception',
        code: 'UNHANDLED_MEDIA_LIST_ERROR',
        error: err,
      });
      res.status(500).json({
        ok: false,
        code: 'UNHANDLED_MEDIA_LIST_ERROR',
        message: 'Unexpected error while listing Cloudinary media assets.',
      });
    }
    return;
  }

  if (!(action in POST_ACTION_CONFIG)) {
    res.status(404).json({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Unknown media API endpoint.',
    });
    return;
  }

  const typedAction = action as Exclude<MediaAction, 'status' | 'list'>;
  const config = POST_ACTION_CONFIG[typedAction];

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
      case 'sign':
        result = await handleMediaSignRequest(authHeader, body);
        break;
      case 'delete':
        result = await handleMediaDeleteRequest(authHeader, body);
        break;
      case 'visibility':
        result = await handleMediaVisibilityRequest(authHeader, body);
        break;
      case 'signed-url':
        result = await handleMediaSignedUrlRequest(authHeader, body);
        break;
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
