// غرفة الفريق — Worker واحد + قاعدة D1.
// الفكرة: غرفة واحدة، يدخلها أي حد باسمه، وفيها بوتان (جيميناي وجروق) بيتكلموا مع بعض
// ويقسّموا المهام على لوحة مشتركة. مفاتيح الموديلات تبقى على السيرفر فقط.
import { ROOM_HTML, ADMIN_HTML } from './page.js';
import { BOTS, MAX_TURNS, systemPrompt, userPrompt, askModel, parseActions } from './bots.js';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const html = (body) =>
  new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

let schemaReady = false;
async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'human', body TEXT NOT NULL, created_at TEXT NOT NULL)"
    ),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, assignee TEXT, status TEXT NOT NULL DEFAULT \'open\', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)'
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS presence (name TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'human', last_seen INTEGER NOT NULL)"
    ),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS rounds (id INTEGER PRIMARY KEY AUTOINCREMENT, turns_left INTEGER NOT NULL, turn_no INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL)'
    ),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS rate (client TEXT NOT NULL, ts INTEGER NOT NULL)'),
  ]);
  schemaReady = true;
}

async function getSetting(env, key) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row ? row.value : null;
}
async function putSetting(env, key, value) {
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, value)
    .run();
}
async function getKeys(env) {
  return {
    gemini: (await getSetting(env, 'key_gemini')) || env.GEMINI_API_KEY || '',
    groq: (await getSetting(env, 'key_groq')) || env.GROQ_API_KEY || '',
  };
}

async function touch(env, name, kind) {
  await env.DB.prepare(
    'INSERT INTO presence (name, kind, last_seen) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET last_seen = excluded.last_seen, kind = excluded.kind'
  )
    .bind(name, kind, Date.now())
    .run();
}

// كود الغرفة: حاجة واحدة مشتركة، بتتحقق على السيرفر قبل أي رسالة أو نداء موديل.
function codeOk(env, request) {
  const given = String(request.headers.get('x-room-code') || '').trim();
  const expected = String(env.ROOM_CODE || '').trim();
  return !!expected && given === expected;
}

const MAX_ROUNDS_PER_HOUR = 10;

function cleanName(raw) {
  const name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return name || '';
}

async function getState(env, url) {
  const name = cleanName(url.searchParams.get('name'));
  if (name) await touch(env, name, 'human');
  const [msgs, tasks, pres, round, keys] = await Promise.all([
    env.DB.prepare('SELECT id, sender, kind, body, created_at FROM messages ORDER BY id DESC LIMIT 120').all(),
    env.DB.prepare("SELECT id, title, assignee, status, updated_at FROM tasks ORDER BY (status = 'done'), id DESC LIMIT 60").all(),
    env.DB.prepare('SELECT name, kind, last_seen FROM presence').all(),
    env.DB.prepare('SELECT turns_left FROM rounds WHERE active = 1 ORDER BY id DESC LIMIT 1').first(),
    getKeys(env),
  ]);
  const now = Date.now();
  const online = pres.results
    .filter((r) => now - r.last_seen < 90000)
    .map((r) => ({ name: r.name, kind: r.kind }));
  // البوتات دايمًا موجودة في الغرفة
  for (const b of BOTS) if (!online.some((o) => o.name === b.name)) online.push({ name: b.name, kind: 'bot' });
  return {
    messages: msgs.results.reverse(),
    tasks: tasks.results,
    online,
    pending: round ? round.turns_left : 0,
    bots: BOTS.map((b) => ({ id: b.id, name: b.name, ready: !!keys[b.provider] })),
  };
}

async function join(env, request) {
  const body = await request.json().catch(() => ({}));
  const name = cleanName(body.name);
  if (!name) return { error: 'اكتب اسمك الأول' };
  await touch(env, name, 'human');
  return { ok: true, name };
}

async function addMessage(env, sender, kind, body) {
  const created = new Date().toISOString();
  const res = await env.DB.prepare('INSERT INTO messages (sender, kind, body, created_at) VALUES (?, ?, ?, ?)')
    .bind(sender, kind, body, created)
    .run();
  return res.meta.last_row_id;
}

async function say(env, request) {
  const body = await request.json().catch(() => ({}));
  const name = cleanName(body.name);
  const text = String(body.body || '').trim().slice(0, 2000);
  if (!name || !text) return { error: 'رسالة فاضية' };
  await touch(env, name, 'human');
  const client = String(body.client || '').trim().slice(0, 64) || 'anon';
  const since = Date.now() - 3600000;
  const used = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate WHERE client = ? AND ts > ?').bind(client, since).first();
  if (used && used.n >= MAX_ROUNDS_PER_HOUR) {
    return { error: 'limit', message: 'وصلت حد ١٠ جولات في الساعة. استنى شويّة وكمّل.' };
  }
  await env.DB.prepare('INSERT INTO rate (client, ts) VALUES (?, ?)').bind(client, Date.now()).run();
  const id = await addMessage(env, name, 'human', text);
  // جولة جديدة: البوتات ترد بعد كل رسالة بشرية
  await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
  await env.DB.prepare('INSERT INTO rounds (turns_left, turn_no, active, created_at) VALUES (?, 0, 1, ?)')
    .bind(MAX_TURNS, new Date().toISOString())
    .run();
  return { ok: true, id };
}

// دور واحد لبوت. آمن ضد النقر المزدوج: الخصم بيحصل في UPDATE شرطي.
async function stepRound(env) {
  const round = await env.DB.prepare('SELECT id, turns_left FROM rounds WHERE active = 1 ORDER BY id DESC LIMIT 1').first();
  if (!round) return { idle: true };
  const upd = await env.DB.prepare(
    'UPDATE rounds SET turns_left = turns_left - 1, turn_no = turn_no + 1 WHERE id = ? AND turns_left > 0 AND active = 1'
  )
    .bind(round.id)
    .run();
  if (!upd.meta.changes) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE id = ?').bind(round.id).run();
    return { idle: true };
  }
  const cur = await env.DB.prepare('SELECT turns_left, turn_no FROM rounds WHERE id = ?').bind(round.id).first();
  if (!cur || cur.turns_left <= 0) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE id = ?').bind(round.id).run();
  }
  const bot = BOTS[(cur.turn_no - 1) % BOTS.length];
  const keys = await getKeys(env);
  const [msgs, tasks] = await Promise.all([
    env.DB.prepare('SELECT id, sender, kind, body FROM messages ORDER BY id DESC LIMIT 14').all(),
    env.DB.prepare('SELECT id, title, assignee, status FROM tasks ORDER BY (status = \'done\'), id DESC LIMIT 20').all(),
  ]);
  let reply = '';
  try {
    reply = await askModel(bot, systemPrompt(bot), userPrompt(bot, msgs.results.reverse(), tasks.results), keys[bot.provider]);
  } catch (e) {
    await addMessage(env, 'النظام', 'system', '⚠️ ' + bot.name + ' مقدرش يرد دلوقتي (' + String((e && e.message) || e).slice(0, 120) + ')');
    return { ran: true, bot: bot.name, error: true };
  }
  const { body, tasks: newTasks, dones } = parseActions(reply);
  if (!body || /^PASS$/i.test(body)) {
    await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
    return { ran: true, bot: bot.name, pass: true };
  }
  await addMessage(env, bot.name, 'bot', body);
  const now = new Date().toISOString();
  for (const title of newTasks.slice(0, 2)) {
    const clean = title.slice(0, 200);
    const dup = await env.DB.prepare("SELECT id FROM tasks WHERE status != 'done' AND title = ?").bind(clean).first();
    if (dup) continue;
    await env.DB.prepare('INSERT INTO tasks (title, assignee, status, created_at, updated_at) VALUES (?, ?, \'open\', ?, ?)')
      .bind(clean, bot.name, now, now)
      .run();
  }
  for (const id of dones.slice(0, 5)) {
    await env.DB.prepare("UPDATE tasks SET status = 'done', updated_at = ? WHERE id = ?").bind(now, id).run();
  }
  return { ran: true, bot: bot.name };
}

// تشغيل الجولة كاملة في الخلفية (بحد زمني) عشان الغرفة تكمل لو القائد قفل الصفحة.
async function runRound(env, budgetMs) {
  const deadline = Date.now() + budgetMs;
  for (let i = 0; i < MAX_TURNS + 2; i++) {
    if (Date.now() > deadline) break;
    const res = await stepRound(env);
    if (!res.ran) break;
  }
}

async function addTask(env, request) {
  const body = await request.json().catch(() => ({}));
  const title = String(body.title || '').trim().slice(0, 200);
  if (!title) return { error: 'اكتب نص المهمة' };
  const now = new Date().toISOString();
  const res = await env.DB.prepare('INSERT INTO tasks (title, assignee, status, created_at, updated_at) VALUES (?, ?, \'open\', ?, ?)')
    .bind(title, cleanName(body.assignee) || null, now, now)
    .run();
  return { ok: true, id: res.meta.last_row_id };
}

async function setTaskStatus(env, request) {
  const body = await request.json().catch(() => ({}));
  const id = parseInt(body.id, 10);
  const status = String(body.status || '');
  if (!id || !['open', 'doing', 'done'].includes(status)) return { error: 'بيانات ناقصة' };
  await env.DB.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?')
    .bind(status, new Date().toISOString(), id)
    .run();
  return { ok: true };
}

async function setKeys(env, request) {
  const code = String(request.headers.get('x-admin-code') || '').trim();
  const expected = String(env.ADMIN_CODE || '').trim();
  if (!expected || code !== expected) return { error: 'كود الإدارة غلط' };
  const body = await request.json().catch(() => ({}));
  if (body.gemini) await putSetting(env, 'key_gemini', String(body.gemini).trim());
  if (body.groq) await putSetting(env, 'key_groq', String(body.groq).trim());
  const keys = await getKeys(env);
  return { ok: true, gemini: !!keys.gemini, groq: !!keys.groq };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
      await ensureSchema(env);
      if (request.method === 'GET' && (p === '/' || p === '/index.html')) return html(ROOM_HTML);
      if (request.method === 'GET' && p === '/admin') return html(ADMIN_HTML);
      if (request.method === 'GET' && p === '/api/health') {
        const keys = await getKeys(env);
        return json({ ok: true, gemini: !!keys.gemini, groq: !!keys.groq, bots: BOTS.map((b) => b.name) });
      }
      const guarded = ['/api/state', '/api/join', '/api/say', '/api/tick', '/api/task', '/api/task/status'];
      if (guarded.includes(p) && !codeOk(env, request)) {
        return json({ error: 'code', message: 'كود الغرفة مطلوب أو غلط' }, 401);
      }
      if (request.method === 'GET' && p === '/api/state') return json(await getState(env, url));
      if (request.method === 'POST' && p === '/api/join') return json(await join(env, request));
      if (request.method === 'POST' && p === '/api/say') {
        const res = await say(env, request);
        if (res.ok) ctx.waitUntil(runRound(env, 22000));
        return json(res);
      }
      if (request.method === 'POST' && p === '/api/tick') return json(await stepRound(env));
      if (request.method === 'POST' && p === '/api/task') return json(await addTask(env, request));
      if (request.method === 'POST' && p === '/api/task/status') return json(await setTaskStatus(env, request));
      if (request.method === 'POST' && p === '/api/admin/keys') return json(await setKeys(env, request));
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: String((e && e.message) || e) }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    await ensureSchema(env);
    ctx.waitUntil(runRound(env, 25000));
  },
};
