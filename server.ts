import 'dotenv/config';
import express, {type Request as ExpressRequest, type Response as ExpressResponse} from 'express';
import fs from 'fs';
import path from 'path';
import {
  handleGeminiHealth,
  handlePhotoAnalyze,
  handlePhotoEnhance,
  handlePhotoRetouch,
  handleSubtitleTranslate,
} from './functions/_lib/geminiHandlers.ts';

async function readRawRequestBody(req: ExpressRequest): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    const limit = 5_000_000;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function bridgeToWebHandler(
  req: ExpressRequest,
  res: ExpressResponse,
  handler: (webReq: Request, env: {GEMINI_API_KEY?: string; GEMINI_MODEL?: string}) => Promise<Response>
): Promise<void> {
  try {
    const protocol = req.protocol || 'http';
    const host = req.get('host') || 'localhost:3000';
    const fullUrl = `${protocol}://${host}${req.originalUrl}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers.set(k, v);
      else if (Array.isArray(v)) headers.set(k, v.join(', '));
    }

    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readRawRequestBody(req);
    const webReq = new Request(fullUrl, {
      method: req.method,
      headers,
      body,
    });

    const webRes = await handler(webReq, {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL,
    });

    res.status(webRes.status);
    webRes.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const text = await webRes.text();
    res.send(text);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({error: 'Payload too large. Reduce image resolution before uploading.'});
      return;
    }
    res.status(500).json({error: 'Internal server error handling Gemini route.'});
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/gemini/health', (req, res) =>
    bridgeToWebHandler(req, res, (wReq, env) => handleGeminiHealth(wReq, env, 'node-server'))
  );
  app.post('/api/gemini/photo-enhance', (req, res) =>
    bridgeToWebHandler(req, res, handlePhotoEnhance)
  );
  app.post('/api/gemini/photo-analyze', (req, res) =>
    bridgeToWebHandler(req, res, handlePhotoAnalyze)
  );
  app.post('/api/gemini/photo-retouch', (req, res) =>
    bridgeToWebHandler(req, res, handlePhotoRetouch)
  );
  app.post('/api/gemini/translate', (req, res) =>
    bridgeToWebHandler(req, res, handleSubtitleTranslate)
  );

  app.all('/api/*', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Alma y Lente Studio Pro server running on http://0.0.0.0:${port}`);
  });
}

startServer();
