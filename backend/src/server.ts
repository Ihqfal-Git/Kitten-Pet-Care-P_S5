import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import './config/env';
import { pool } from './config/db';
import { createApiRouter } from './routes';
import { globalErrorHandler } from './utils/http';
import { expirePendingReservations } from './utils/reservasiExpiration';

const app = express();
const server = http.createServer(app);
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const rawTrustProxy = process.env.TRUST_PROXY?.trim();
if (rawTrustProxy) {
  const parsed = Number(rawTrustProxy);
  app.set('trust proxy', Number.isInteger(parsed) && parsed >= 0 ? parsed : rawTrustProxy === 'true');
} else {
  app.set('trust proxy', false);
}

const io = new SocketIOServer(server, {
  cors: {
    origin: clientOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
  },
});

app.disable('x-powered-by');
app.use(cors({ origin: clientOrigin }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '1mb' }));

const publicUploadsDir = path.resolve(__dirname, '..', 'uploads');
app.use('/uploads', (req, res, next) => {
  let decodedPath = req.path;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch {
    res.status(400).json({ message: 'Path tidak valid.' });
    return;
  }
  const normalized = path.posix.normalize(decodedPath).toLowerCase();
  if (normalized === '/bukti' || normalized.startsWith('/bukti/') || normalized.includes('..')) {
    res.status(403).json({ message: 'Akses langsung ke dokumen privat ditolak.' });
    return;
  }
  next();
});
app.use('/uploads', express.static(publicUploadsDir, { dotfiles: 'ignore', index: false }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Kitten Pet Care API' });
});

app.use('/api', createApiRouter(io));
app.use(globalErrorHandler);

io.on('connection', (socket) => {
  socket.emit('connected', { message: 'Terhubung ke Live Queue Tracker Kitten Pet Care' });
});

const port = Number(process.env.PORT || 5000);
let expirationCheckRunning = false;
const checkExpiredReservations = async () => {
  if (expirationCheckRunning) return;
  expirationCheckRunning = true;
  try {
    await expirePendingReservations(io);
  } catch (error) {
    console.error('Gagal memproses booking yang melewati batas pembayaran.', error);
  } finally {
    expirationCheckRunning = false;
  }
};

void checkExpiredReservations();
const expirationCheck = setInterval(() => void checkExpiredReservations(), 15_000);
server.on('close', () => clearInterval(expirationCheck));

const shutdown = (signal: string) => {
  console.log(`Menerima ${signal}, menutup server secara bertahap...`);
  clearInterval(expirationCheck);
  io.close(() => {
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(port, () => {
  console.log(`Kitten Pet Care Backend berjalan di http://localhost:${port}`);
});

