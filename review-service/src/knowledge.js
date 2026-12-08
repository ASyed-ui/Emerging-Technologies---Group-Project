import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const knowledgeDir = fileURLToPath(new URL('../knowledge/', import.meta.url));
const STOP = new Set('the and for from this that with will are was have into your these those when then than through each but not you can its their only should must may all use has one they user users data code before after also some what how why where which when there here about rather using more than much'.split(' '));

export function tokenize(input) {
  return (String(input).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z][a-z0-9_]{2,}/g) || [])
    .map(word => word.replace(/(ing|ation|ions|ies|ed|s)$/,''))
    .filter(word => word.length > 2 && !STOP.has(word));
}

export function chunkDocument(body, metadata, limit = 850) {
  const sections = String(body).split(/(?=^# )/m).filter(s => s.trim());
  const result = [];
  for (const section of sections) {
    const lines = section.trim().split('\n');
    const heading = lines[0].startsWith('# ') ? lines.shift().slice(2).trim() : metadata.title;
    const paragraphs = lines.join('\n').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    let buffer = '';
    const flush = () => {
      if (!buffer.trim()) return;
      const ordinal = result.length + 1;
      result.push({ id: metadata.id + '-C' + ordinal, sourceId: metadata.id, title: metadata.title,
        heading, sourceUrl: metadata.sourceUrl, text: buffer.trim() });
      buffer = '';
    };
    for (const para of paragraphs) {
      const pieces = para.match(new RegExp('.{1,' + limit + '}(?:\\s|$)|\\S{1,' + limit + '}', 'g')) || [para];
      for (const piece of pieces) {
        if (buffer && buffer.length + piece.length > limit) flush();
        buffer += (buffer ? '\n' : '') + piece.trim();
      }
    }
    flush();
  }
  return result;
}

export async function loadKnowledge() {
  const manifest = JSON.parse(await readFile(join(knowledgeDir, 'manifest.json'), 'utf8'));
  const chunks = [];
  for (const meta of manifest) {
    const body = await readFile(join(knowledgeDir, meta.file), 'utf8');
    chunks.push(...chunkDocument(body, meta));
  }
  if (chunks.length < 6) throw new Error('Knowledge index has too few chunks');
  return chunks;
}

function norm(vector) {
  const total = Math.sqrt(Object.values(vector).reduce((sum, n) => sum + n*n, 0)) || 1;
  return Object.fromEntries(Object.entries(vector).map(([term, value]) => [term, value / total]));
}

export function lexicalIndex(chunks) {
  const n = chunks.length;
  const tokens = chunks.map(c => tokenize(c.title + ' ' + c.heading + ' ' + c.text));
  const frequency = new Map();
  tokens.forEach(words => new Set(words).forEach(w => frequency.set(w,(frequency.get(w)||0)+1)));
  const idf = term => Math.log(1 + (n+1) / ((frequency.get(term)||0)+1));
  const vectorize = words => {
    const counts = new Map();
    words.forEach(w => counts.set(w,(counts.get(w)||0)+1));
    return norm(Object.fromEntries([...counts].map(([term,count]) => [term,(1+Math.log(count))*idf(term)])));
  };
  return {chunks, vectors:tokens.map(vectorize), vectorize: input => vectorize(tokenize(input))};
}

export function cosine(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    let dot=0,aa=0,bb=0;
    for(let i=0;i<Math.min(a.length,b.length);i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
    return dot/(Math.sqrt(aa*bb)||1);
  }
  return Object.entries(a).reduce((n,[k,v]) => n+v*(b[k]||0),0);
}

export function rankLexical(index, query, count = 4, threshold = 0.045) {
  const q = index.vectorize(query);
  return index.chunks.map((c, i) => ({...c, score:cosine(q,index.vectors[i])}))
    .filter(c => c.score >= threshold)
    .sort((a,b) => b.score - a.score)
    .slice(0,count);
}

export async function ollamaEmbed(baseUrl, model, inputs, timeoutMs=35000) {
  const response = await fetch(baseUrl.replace(/\/$/,'') + '/api/embed', {
    method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({model,input:inputs,truncate:true}), signal:AbortSignal.timeout(timeoutMs)
  });
  if (!response.ok) throw new Error('Embedding model unavailable (HTTP ' + response.status + ')');
  const data = await response.json();
  if (!Array.isArray(data.embeddings) || data.embeddings.length !== inputs.length ||
      !data.embeddings.every(v=>Array.isArray(v) && v.length>0 && v.every(Number.isFinite)))
    throw new Error('Embedding API returned invalid vectors');
  return data.embeddings;
}

export function createRetriever(chunks, options={}) {
  const lexical = lexicalIndex(chunks);
  const baseUrl=options.baseUrl||'http://127.0.0.1:11434';
  const embedModel=options.embedModel||'';
  let semanticVectors;
  return async function retrieve(query, count=4) {
    if (!embedModel) return {mode:'tfidf-vector',evidence:rankLexical(lexical,query,count)};
    try {
      if (!semanticVectors) semanticVectors = await ollamaEmbed(baseUrl,embedModel,chunks.map(c=>c.title+' '+c.heading+' '+c.text));
      const [q] = await ollamaEmbed(baseUrl,embedModel,[query]);
      const ranked = chunks.map((c,i)=>({...c,score:cosine(q,semanticVectors[i])}))
        .filter(c=>c.score>=0.22).sort((a,b)=>b.score-a.score).slice(0,count);
      return {mode:'ollama-embedding',evidence:ranked};
    } catch(err) {
      semanticVectors=undefined;
      if(options.onEmbeddingError) options.onEmbeddingError(err);
      return {mode:'tfidf-vector-fallback',evidence:rankLexical(lexical,query,count)};
    }
  };
}
