import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({path:fileURLToPath(new URL('../../.env',import.meta.url))});
export const config={
  host:process.env.HOST||'127.0.0.1',
  port:Number(process.env.REVIEW_PORT||4003),
  authUri:process.env.MONGODB_AUTH_URI||'mongodb://127.0.0.1:27017/devpilot_auth',
  reviewsUri:process.env.MONGODB_REVIEWS_URI||'mongodb://127.0.0.1:27017/devpilot_reviews',
  projectsUrl:process.env.PROJECTS_URL||'http://127.0.0.1:4002/graphql',
  cookieName:process.env.SESSION_COOKIE_NAME||'devpilot.sid',
  secret:process.env.SESSION_SECRET,
  secure:process.env.COOKIE_SECURE==='true',
  maxAge:Number(process.env.SESSION_MAX_AGE_MS||86_400_000),
  ollamaUrl:process.env.OLLAMA_URL||'http://127.0.0.1:11434',
  chatModel:process.env.OLLAMA_CHAT_MODEL||'gemma3:4b',
  embeddingModel:process.env.OLLAMA_EMBED_MODEL||''
};
export function validateConfig(){
  if(!config.secret||config.secret.startsWith('REPLACE_')||config.secret.length<32)
    throw Error('Set a 32+ character SESSION_SECRET in .env');
  if(!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(config.ollamaUrl))
    throw Error('OLLAMA_URL must point to local Ollama over HTTP');
}
