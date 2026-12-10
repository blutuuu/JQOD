import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DATA_FILE = path.resolve(DATA_DIR, 'band-data.json');
const DIST_DIR = path.resolve(__dirname, 'dist');

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

interface EventItem {
  id: string;
  label: string;
  url: string;
}

interface MerchItem {
  id: string;
  title: string;
  imageUrl: string;
}

interface StoredCredential {
  salt: string;
  hash: string;
}

interface BandStore {
  events: EventItem[];
  merch: MerchItem[];
  adminCredential: StoredCredential | null;
}

const DEFAULT_STORE: BandStore = {
  events: [
    {
      id: 'concierto-boro-room',
      label: 'Boro Room — 14 de agosto',
      url: 'https://biomagencia.com',
    },
    {
      id: 'proximos-conciertos',
      label: 'Próximos conciertos',
      url: 'https://biomagencia.com',
    },
  ],
  merch: [
    {
      id: 'camiseta-triangulos',
      title: 'Camiseta Tres Triángulos',
      imageUrl: '/src/assets/images/merch_tshirt_band_1796892484415.jpg',
    },
    {
      id: 'vinilo-edicion-limitada',
      title: 'Vinilo Edición Limitada',
      imageUrl: '/src/assets/images/merch_vinyl_band_1796892485452.jpg',
    },
    {
      id: 'tote-bag-triangulos',
      title: 'Tote Bag Tres Triángulos',
      imageUrl: '/src/assets/images/merch_totebag_band_1796892486727.jpg',
    },
  ],
  adminCredential: null,
};

function ensureStorage(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(DEFAULT_STORE, null, 2), 'utf-8');
  }
}

function readStore(): BandStore {
  ensureStorage();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<BandStore>;
    return {
      events: Array.isArray(parsed.events) ? parsed.events : DEFAULT_STORE.events,
      merch: Array.isArray(parsed.merch) ? parsed.merch : DEFAULT_STORE.merch,
      adminCredential: parsed.adminCredential ?? null,
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

function writeStore(store: BandStore): void {
  ensureStorage();
  const tmpFile = path.resolve(DATA_DIR, `band-data.${crypto.randomUUID()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function hashPasscode(passcode: string, salt?: string): StoredCredential {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyStoredPasscode(passcode: string, cred: StoredCredential): boolean {
  const derived = crypto.scryptSync(passcode, cred.salt, 64);
  const stored = Buffer.from(cred.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + SESSION_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidImageUrl(value: string): boolean {
  if (value.startsWith('/src/assets/images/') || value.startsWith('/uploads/')) {
    return !value.includes('..');
  }
  return isValidHttpUrl(value);
}

function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) {
    return false;
  }
  entry.count += 1;
  return true;
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Sesión inválida o expirada' });
    return;
  }
  next();
}

async function startServer() {
  ensureStorage();
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.use(express.json({ limit: '7mb' }));

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );

  app.get('/api/content', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const store = readStore();
    res.json({
      events: store.events,
      merch: store.merch,
    });
  });

  app.get('/api/admin/status', (_req, res) => {
    const store = readStore();
    const configured = Boolean(getEnvPasscode() || store.adminCredential);
    res.json({ configured });
  });

  app.post('/api/admin/setup', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Demasiados intentos. Intenta más tarde.' });
      return;
    }

    const store = readStore();
    if (getEnvPasscode() || store.adminCredential) {
      res.status(409).json({ error: 'El acceso administrador ya está configurado.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    store.adminCredential = hashPasscode(passcode);
    writeStore(store);

    res.json({ token: createSessionToken() });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Demasiados intentos. Intenta más tarde.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Ingresa la contraseña.' });
      return;
    }

    const envPasscode = getEnvPasscode();
    const store = readStore();

    let valid = false;
    if (envPasscode) {
      valid = timingSafeStringEqual(passcode, envPasscode);
    } else if (store.adminCredential) {
      valid = verifyStoredPasscode(passcode, store.adminCredential);
    } else {
      res.status(409).json({ error: 'Contraseña no configurada aún.' });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Contraseña incorrecta.' });
      return;
    }

    res.json({ token: createSessionToken() });
  });

  app.put('/api/admin/content', requireAdminAuth, (req, res) => {
    const { events, merch } = req.body ?? {};
    if (!Array.isArray(events) || !Array.isArray(merch)) {
      res.status(400).json({ error: 'Formato inválido.' });
      return;
    }

    const sanitizedEvents: EventItem[] = [];
    for (const item of events.slice(0, 50)) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.label !== 'string' ||
        typeof item.url !== 'string'
      ) {
        res.status(400).json({ error: 'Datos de evento inválidos.' });
        return;
      }
      const label = item.label.trim().slice(0, 120);
      const url = item.url.trim();
      if (!label || !isValidHttpUrl(url)) {
        res.status(400).json({ error: 'Cada evento debe tener un nombre y una URL válida (http/https).' });
        return;
      }
      sanitizedEvents.push({
        id: item.id.slice(0, 64),
        label,
        url,
      });
    }

    const sanitizedMerch: MerchItem[] = [];
    for (const item of merch.slice(0, 50)) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.imageUrl !== 'string'
      ) {
        res.status(400).json({ error: 'Datos de producto inválidos.' });
        return;
      }
      const title = item.title.trim().slice(0, 120);
      const imageUrl = item.imageUrl.trim();
      if (!title || !isValidImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Cada producto debe tener un nombre e imagen válida.' });
        return;
      }
      sanitizedMerch.push({
        id: item.id.slice(0, 64),
        title,
        imageUrl,
      });
    }

    const store = readStore();
    store.events = sanitizedEvents;
    store.merch = sanitizedMerch;
    writeStore(store);

    res.json({
      events: store.events,
      merch: store.merch,
    });
  });

  app.post('/api/admin/upload', requireAdminAuth, (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Formato de imagen no permitido. Usa JPG, PNG o WebP.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'La imagen debe pesar menos de 5 MB.' });
      return;
    }

    const ext = detectImageExtension(buffer);
    if (!ext) {
      res.status(400).json({ error: 'Archivo de imagen inválido.' });
      return;
    }

    const filename = `${crypto.randomUUID()}.${ext}`;
    const destPath = path.resolve(UPLOADS_DIR, filename);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Ruta inválida.' });
      return;
    }

    fs.writeFileSync(destPath, buffer);
    res.json({ imageUrl: `/uploads/${filename}` });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  }

  app.use((err: { status?: number; statusCode?: number }, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      const status = err.status || err.statusCode || 500;
      res.status(status).json({ error: status === 404 ? 'No encontrado.' : 'Solicitud inválida.' });
      return;
    }
    next(err);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
