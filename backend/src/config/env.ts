import path from 'path';
import dotenv from 'dotenv';

// Muat backend/.env relatif terhadap folder backend, bukan cwd proses.
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Environment variable ${name} wajib diisi (contoh ada di backend/.env.example).`);
  }
  return value.trim();
}

export const JWT_SECRET = requireEnv('JWT_SECRET');
const knownJwtPlaceholders = [
  'ganti-dengan-string-acak-panjang-dan-rahasia',
  'your-secret-key',
  'change-me',
];
if (
  Buffer.byteLength(JWT_SECRET, 'utf8') < 32 ||
  new Set(JWT_SECRET).size < 8 ||
  knownJwtPlaceholders.includes(JWT_SECRET.toLowerCase())
) {
  throw new Error('JWT_SECRET harus berupa secret acak minimal 32 byte dan bukan nilai contoh.');
}

const rawWaProvider = process.env.WA_PROVIDER?.trim().toLowerCase() || 'generic';
if (!['generic', 'fonnte', 'wablas'].includes(rawWaProvider)) {
  throw new Error('WA_PROVIDER harus bernilai generic, fonnte, atau wablas.');
}
export type WaProvider = 'generic' | 'fonnte' | 'wablas';
export const WA_PROVIDER = rawWaProvider as WaProvider;

const rawWaApiUrl = process.env.WA_API_URL?.trim() || '';
const waApiUrl =
  rawWaApiUrl || (WA_PROVIDER === 'fonnte' && process.env.WA_API_TOKEN?.trim() ? 'https://api.fonnte.com/send' : '');
const waApiToken = process.env.WA_API_TOKEN?.trim() || '';
const waAdminNumber = process.env.WA_ADMIN_NUMBER?.trim() || '';
const allowInsecureLocalWhatsApp =
  process.env.WA_ALLOW_INSECURE_LOCAL?.trim().toLowerCase() === 'true';

if (Boolean(waApiUrl) !== Boolean(waApiToken)) {
  throw new Error('WA_API_URL dan WA_API_TOKEN harus diisi bersama atau dikosongkan bersama.');
}

if (waApiUrl) {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(waApiUrl);
  } catch {
    throw new Error('WA_API_URL harus berupa URL yang valid.');
  }

  const isLoopback =
    parsedUrl.hostname === 'localhost' ||
    parsedUrl.hostname === '127.0.0.1' ||
    parsedUrl.hostname === '[::1]';
  const isAllowedLocalHttp =
    parsedUrl.protocol === 'http:' &&
    isLoopback &&
    allowInsecureLocalWhatsApp &&
    process.env.NODE_ENV?.toLowerCase() !== 'production';

  if (parsedUrl.username || parsedUrl.password) {
    throw new Error('WA_API_URL tidak boleh menyertakan kredensial di URL.');
  }
  if (parsedUrl.protocol !== 'https:' && !isAllowedLocalHttp) {
    throw new Error(
      'WA_API_URL wajib menggunakan HTTPS. HTTP hanya diizinkan untuk gateway loopback lokal dengan WA_ALLOW_INSECURE_LOCAL=true di luar production.'
    );
  }
}

export const WA_API_URL = waApiUrl || null;
export const WA_API_TOKEN = waApiToken || null;
export const WA_ADMIN_NUMBER = waAdminNumber || null;

export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID?.trim() || null;

const smtpRawPort = process.env.SMTP_PORT?.trim() || '';
const smtpValues = {
  host: process.env.SMTP_HOST?.trim() || '',
  port: smtpRawPort ? Number(smtpRawPort) : 587,
  user: process.env.SMTP_USER?.trim() || '',
  password: process.env.SMTP_PASS || '',
  from: process.env.SMTP_FROM?.trim() || '',
};
const smtpProvided = Boolean(
  smtpValues.host ||
    smtpRawPort ||
    smtpValues.user ||
    smtpValues.password ||
    smtpValues.from
);
if (smtpProvided && (!smtpValues.host || !smtpValues.user || !smtpValues.password || !smtpValues.from)) {
  throw new Error('SMTP_HOST, SMTP_USER, SMTP_PASS, dan SMTP_FROM harus diisi bersama.');
}
if (smtpProvided && (!Number.isInteger(smtpValues.port) || smtpValues.port < 1 || smtpValues.port > 65535)) {
  throw new Error('SMTP_PORT harus berupa port yang valid.');
}

export const SMTP_CONFIG = smtpProvided
  ? {
      ...smtpValues,
      secure: smtpValues.port === 465,
    }
  : null;

export const PUBLIC_APP_URL =
  process.env.PUBLIC_APP_URL?.trim().replace(/\/+$/, '') ||
  process.env.CLIENT_ORIGIN?.trim().replace(/\/+$/, '') ||
  'http://localhost:5173';
