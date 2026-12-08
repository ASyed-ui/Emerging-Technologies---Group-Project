import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });
export const config = {
  host:process.env.HOST||'127.0.0.1',port:Number(process.env.PROJECTS_PORT||4002),
  authUri:process.env.MONGODB_AUTH_URI||'mongodb://127.0.0.1:27017/devpilot_auth',
  projectsUri:process.env.MONGODB_PROJECTS_URI||'mongodb://127.0.0.1:27017/devpilot_projects',
  cookieName:process.env.SESSION_COOKIE_NAME||'devpilot.sid',
  secret:process.env.SESSION_SECRET,secure:process.env.COOKIE_SECURE==='true',
  maxAge:Number(process.env.SESSION_MAX_AGE_MS||86_400_000)
};
export function validateConfig() {
  if(!config.secret||config.secret.startsWith('REPLACE_')||config.secret.length<32)throw Error('Set a 32+ character SESSION_SECRET in .env');
}
