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
