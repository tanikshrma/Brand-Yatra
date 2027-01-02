import dotenv from 'dotenv';
dotenv.config();
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  bootstrapSuperAdmin,
  buildRobotsTxt,
  buildSitemapXml,
  extractClientIp,
  handleContactRequest,
  inspectEmailProviderConfig,
  resolveRequestOrigin,
  syncAdminClaims,
  verifyFirebaseBearerToken,
} from './src/server/shared.ts';
import {
  getMediaStatusPayload,
  handleMediaDeleteRequest,
  handleMediaListRequest,
  handleMediaSignRequest,
  handleMediaSignedUrlRequest,
  handleMediaVisibilityRequest,
} from './src/server/cloudinary.ts';
import { handleScheduledPublishCron } from './src/server/cron.ts';
import { handleAdminSeedRequest } from './src/server/seed.ts';
import {
  handleAdminInviteAcceptRequest,
  handleAdminInviteDeleteRequest,
  handleAdminInviteRequest,
  handleAdminInviteVerifyRequest,
} from './src/server/invite.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveCliArg(name: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === `--${name}` && i + 1 < args.length) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return undefined;
}

const cliPort = resolveCliArg('port');
const parsedPort = Number(cliPort || process.env.PORT || 3000);
const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const HOST = resolveCliArg('host') || '0.0.0.0';

async function createServer() {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()'
    );
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  app.get('/api/contact/status', (_req: Request, res: Response) => {
    const status = inspectEmailProviderConfig();
    res.status(200).json({
      emailConfigured: status.configured,
      missingVars: status.missingVars,
    });
  });

  const rejectNonPost = (req: Request, res: Response): boolean => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
      return true;
    }
    return false;
  };

  app.all('/api/contact', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const clientIp = extractClientIp(
      req.headers['x-forwarded-for'],
      req.socket.remoteAddress
    );
    const result = await handleContactRequest(req.body ?? {}, clientIp);
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/verify', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await verifyFirebaseBearerToken(req.headers.authorization);
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/bootstrap', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await bootstrapSuperAdmin(req.headers.authorization);
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/claims', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await syncAdminClaims(req.headers.authorization, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/seed', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleAdminSeedRequest(req.headers.authorization, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/invite', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const origin = resolveRequestOrigin({
      forwardedProto: req.headers['x-forwarded-proto'],
      hostHeader: req.get('host'),
      protocol: req.protocol,
      fallbackPort: PORT,
    });
    const result = await handleAdminInviteRequest(
      req.headers.authorization,
      req.body ?? {},
      origin
    );
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/invite-verify', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleAdminInviteVerifyRequest(req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/invite-accept', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleAdminInviteAcceptRequest(
      req.headers.authorization,
      req.body ?? {}
    );
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/admin/invite-delete', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleAdminInviteDeleteRequest(
      req.headers.authorization,
      req.body ?? {}
    );
    res.status(result.statusCode).json(result.payload);
  });

  app.get('/api/media/status', (_req: Request, res: Response) => {
    res.status(200).json(getMediaStatusPayload());
  });

  app.get('/api/media/list', async (req: Request, res: Response) => {
    const result = await handleMediaListRequest(req.headers.authorization);
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/media/sign', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleMediaSignRequest(req.headers.authorization, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/media/delete', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleMediaDeleteRequest(req.headers.authorization, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/media/visibility', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleMediaVisibilityRequest(req.headers.authorization, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/media/signed-url', async (req: Request, res: Response) => {
    if (rejectNonPost(req, res)) return;
    const result = await handleMediaSignedUrlRequest(req.headers.authorization, req.body ?? {});
    res.status(result.statusCode).json(result.payload);
  });

  app.all('/api/cron/publish', async (req: Request, res: Response) => {
    if (req.method !== 'GET' && req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      res.status(405).json({ ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
      return;
    }
    const result = await handleScheduledPublishCron(req.headers.authorization);
    res.status(result.statusCode).json(result.payload);
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolveRequestOrigin({
      forwardedProto: req.headers['x-forwarded-proto'],
      hostHeader: req.get('host'),
      protocol: req.protocol,
      fallbackPort: PORT,
    });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const origin = resolveRequestOrigin({
      forwardedProto: req.headers['x-forwarded-proto'],
      hostHeader: req.get('host'),
      protocol: req.protocol,
      fallbackPort: PORT,
    });
    const xml = await buildSitemapXml(origin);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.status(200).send(xml);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distIndex);

  let viteServer: { close: () => Promise<void> } | null = null;

  if (isProd) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(express.static(distDir, { index: false }));

    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(distIndex);
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false, watch: null } : {}),
      },
      appType: 'spa',
    });

    viteServer = vite;
    app.use(vite.middlewares);
  }

  const httpServer = app.listen(PORT, HOST, () => {
    process.stdout.write(`Brand Yatra server listening on http://${HOST}:${PORT}\n`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      if (viteServer) {
        viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start Brand Yatra server:', err);
  process.exit(1);
});
