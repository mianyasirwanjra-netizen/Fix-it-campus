import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCATIONS = [
  'Library',
  'Cafeteria',
  'Hostel',
  'Academic Block',
  'Washrooms',
  'Parking',
  'Other',
] as const;

const CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Cleanliness',
  'Furniture',
  'Safety',
  'Other',
] as const;

const URGENCIES = ['Low', 'Medium', 'High'] as const;

const DEFAULT_ADMIN_SALT = 'fixit_comsats_lahore_v1';
const DEFAULT_ADMIN_HASH_HEX =
  'b05b6c5be2dfc9249df60287001b8a9eda1d0d8aa2b117885c62d927958b7093';

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function verifyAdminPassword(input: string): boolean {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  if (configured) {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(configured).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const derived = crypto.scryptSync(input, DEFAULT_ADMIN_SALT, 32);
  const expected = Buffer.from(DEFAULT_ADMIN_HASH_HEX, 'hex');
  return crypto.timingSafeEqual(derived, expected);
}

function createAdminToken(): string {
  const expiresAt = String(Date.now() + SESSION_TTL_MS);
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(expiresAt)
    .digest('hex');
  return `${expiresAt}.${sig}`;
}

function verifyAdminToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expiresAtStr, providedSig] = parts;
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(expiresAtStr)
    .digest('hex');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseImageDataUrl(
  dataUrl: string,
): { mimeType: string; data: string } | null {
  if (dataUrl.length > 500_000) return null;
  const match =
    /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl,
    );
  if (!match) return null;
  return {
    mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
    data: match[2],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'AI analysis is currently unavailable. Please choose a category and urgency manually below.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        description?: unknown;
        location?: unknown;
        photoDataUrl?: unknown;
      };

      const description =
        typeof body.description === 'string' ? body.description.trim() : '';
      if (description.length < 5 || description.length > 500) {
        res.status(400).json({
          error: 'Please enter a short description (5 to 500 characters) first.',
        });
        return;
      }

      const location =
        typeof body.location === 'string' &&
        (LOCATIONS as readonly string[]).includes(body.location)
          ? body.location
          : 'Other';

      const parsedImage =
        typeof body.photoDataUrl === 'string' && body.photoDataUrl.length > 0
          ? parseImageDataUrl(body.photoDataUrl)
          : null;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const parts: Array<
        { inlineData: { mimeType: string; data: string } } | { text: string }
      > = [];

      if (parsedImage) {
        parts.push({
          inlineData: {
            mimeType: parsedImage.mimeType,
            data: parsedImage.data,
          },
        });
      }

      parts.push({
        text: [
          'You are assisting COMSATS University Lahore campus facilities staff.',
          'Classify this student campus issue report into one category and one urgency level.',
          `Location: ${location}`,
          `Student description: ${description}`,
          'Urgency guide: High = immediate hazard, exposed wiring, severe flooding, broken locks, or safety risk; Medium = disruptive to classes or daily campus use but not immediately dangerous; Low = minor cosmetic or non-urgent maintenance.',
        ].join('\n'),
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                enum: [...CATEGORIES],
              },
              urgency: {
                type: Type.STRING,
                enum: [...URGENCIES],
              },
            },
            required: ['category', 'urgency'],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini');
      }

      const parsed = JSON.parse(rawText) as {
        category?: string;
        urgency?: string;
      };

      const category = (CATEGORIES as readonly string[]).includes(
        parsed.category ?? '',
      )
        ? parsed.category
        : null;
      const urgency = (URGENCIES as readonly string[]).includes(
        parsed.urgency ?? '',
      )
        ? parsed.urgency
        : null;

      if (!category || !urgency) {
        throw new Error('Gemini returned values outside expected options');
      }

      res.json({ category, urgency });
    } catch (error) {
      console.error('Gemini analysis failed:', error);
      res.status(502).json({
        error:
          "AI analysis couldn't complete right now. Please select the category and urgency manually below.",
      });
    }
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { password?: unknown };
    const password = typeof body.password === 'string' ? body.password : '';

    if (!password || !verifyAdminPassword(password)) {
      res.status(401).json({
        error: 'Incorrect password. Check the README and try again.',
      });
      return;
    }

    const token = createAdminToken();
    res.json({ authenticated: true, token });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : undefined;

    if (!verifyAdminToken(token)) {
      res.status(401).json({ authenticated: false });
      return;
    }

    res.json({ authenticated: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`FixIt Campus server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
