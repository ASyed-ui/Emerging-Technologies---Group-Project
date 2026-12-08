import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export const config = {
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.AUTH_PORT || 4001),
  mongoAuthUri: process.env.MONGODB_AUTH_URI || 'mongodb://127.0.0.1:27017/devpilot_auth',
  cookieName: process.env.SESSION_COOKIE_NAME || 'devpilot.sid',
  maxAge: Number(process.env.SESSION_MAX_AGE_MS || 86_400_000),
  secure: process.env.COOKIE_SECURE === 'true',
  secret: process.env.SESSION_SECRET,
};
export function validateConfig() {
  if (!config.secret || config.secret.startsWith('REPLACE_') || config.secret.length < 32) {
    throw new Error('Set SESSION_SECRET to a private random value of at least 32 characters in .env');
  }
}
