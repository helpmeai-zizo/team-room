// Harness: runs the real worker against the D1 shim with a scripted model backend.
import { D1 } from './d1.mjs';

export const ROOM_CODE = 'test-room-code';
export const ADMIN_CODE = 'test-admin-code';

// Scripted provider responses. Each entry: {status, body} or {delay, status, body} or 'throw'.
export const modelScript = [];
export const modelCalls = [];

export function queueModel(...responses) { modelScript.push(...responses); }

const okOpenAI = (text) => ({
  status: 200,
  body: { choices: [{ message: { content: text } }] },
});
const okGemini = (text) => ({ status: 200, body: { candidates: [{ content: { parts: [{ text }] } }] } });
export const reply = { okOpenAI, okGemini };

// Installed once; the worker calls global fetch for provider calls only.
export function installFetch() {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (/^https:\/\/room\.test\//.test(u)) {
      // روابط الحاجات اللي بتتفتح: الفيكستشر بيرد ٢٠٠ زي سيرفر شغال.
      return { ok: true, status: 200, json: async () => ({}), text: async () => 'ok', body: null };
    }
    if (!/generativelanguage|api\.groq|openai\/v1|api\.mistral|api\.cerebras|openrouter|integrate\.api\.nvidia/.test(u)) {
      return realFetch(url, init);
    }
    const next = modelScript.shift() || { status: 200, body: { choices: [{ message: { content: 'تمام' } }] } };
    modelCalls.push({ url: u, init, at: Date.now() });
    if (next.delay) await new Promise((r) => setTimeout(r, next.delay));
    if (next === 'throw') throw new Error('network down');
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      json: async () => next.body,
      text: async () => JSON.stringify(next.body),
    };
  };
  return () => { globalThis.fetch = realFetch; };
}

let roomSeq = 0;
export async function makeRoom() {
  // كل غرفة بتبدأ بقائمة نماذج فاضية: جولات خلفية من اختبار قديم ما تسرقش ردود الاختبار الجديد.
  modelScript.length = 0;
  // fresh module instance per room: the worker caches ensureSchema in module scope
  const { default: worker } = await import('../src/worker.js?v=' + (++roomSeq));
  const db = new D1();
  const env = { DB: db, ROOM_CODE, ADMIN_CODE, GEMINI_API_KEY: 'test-gemini-key', GROQ_API_KEY: 'test-groq-key', NVIDIA_API_KEY: 'test-nvidia-key' };
  const waits = [];
  const ctx = { waitUntil: (p) => waits.push(p) };
  const call = async (method, path, body, headers = {}) => {
    const req = new Request('https://room.test' + path, {
      method,
      headers: { 'content-type': 'application/json', 'x-room-code': ROOM_CODE, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const res = await worker.fetch(req, env, ctx);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) {}
    return { status: res.status, headers: res.headers, text, json };
  };
  const state = async (q = '') => (await call('GET', '/api/state' + q)).json;
  await call('GET', '/api/state'); // forces ensureSchema
  return { worker, env, db, ctx, waits, call, state };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
