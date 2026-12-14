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
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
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
    env.DB.prepare("CREATE TABLE IF NOT EXISTS lanes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'مستني', now TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL)"),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS steps (id INTEGER PRIMARY KEY AUTOINCREMENT, lane TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL)'),
  ]);
  try { await env.DB.prepare('ALTER TABLE lanes ADD COLUMN stopped INTEGER NOT NULL DEFAULT 0').run(); } catch (e) {}
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS bots (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, model TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS providers (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, label TEXT NOT NULL, base_url TEXT NOT NULL, style TEXT NOT NULL DEFAULT 'openai', signup TEXT NOT NULL DEFAULT '')").run();
  const provCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM providers').first();
  if (!provCount || !provCount.n) {
    const seed = [
      ['gemini', 'Gemini', 'https://generativelanguage.googleapis.com/v1beta', 'gemini', 'https://aistudio.google.com/apikey'],
      ['groq', 'Groq', 'https://api.groq.com/openai/v1', 'openai', 'https://console.groq.com/keys'],
      ['openrouter', 'OpenRouter', 'https://openrouter.ai/api/v1', 'openai', 'https://openrouter.ai/keys'],
      ['cerebras', 'Cerebras', 'https://api.cerebras.ai/v1', 'openai', 'https://cloud.cerebras.ai'],
      ['mistral', 'Mistral', 'https://api.mistral.ai/v1', 'openai', 'https://console.mistral.ai/api-keys'],
    ];
    for (const r of seed) {
      await env.DB.prepare('INSERT OR IGNORE INTO providers (slug, label, base_url, style, signup) VALUES (?, ?, ?, ?, ?)').bind(r[0], r[1], r[2], r[3], r[4]).run();
    }
  }
  const botCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM bots').first();
  if (!botCount || !botCount.n) {
    for (const b of BOTS) {
      await env.DB.prepare('INSERT OR IGNORE INTO bots (name, provider, model) VALUES (?, ?, ?)').bind(b.name, b.provider, b.model).run();
    }
  }
  const now = Date.now();
  for (const name of ['المشية', 'الإضاءة', 'الخارجي', 'الدمج', 'الصوت', 'الرندر']) {
    await env.DB.prepare('INSERT OR IGNORE INTO lanes (name, status, now, updated_at) VALUES (?, \'مستني\', \'\', ?)').bind(name, now).run();
  }
  await env.DB.prepare('DELETE FROM lanes WHERE name IN (SELECT name FROM bots)').run();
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
async function getProviders(env) {
  const rows = await env.DB.prepare('SELECT id, slug, label, base_url, style, signup FROM providers ORDER BY id').all();
  return rows.results;
}

async function getKeyFor(env, slug) {
  const stored = await getSetting(env, 'key_' + slug);
  if (stored) return stored;
  const envName = String(slug).toUpperCase().replace(/[^A-Z0-9]/g, '_') + '_API_KEY';
  return env[envName] || '';
}

async function getKeys(env) {
  const out = {};
  for (const p of await getProviders(env)) out[p.slug] = await getKeyFor(env, p.slug);
  return out;
}

async function touch(env, name, kind) {
  const now = Date.now();
  const row = await env.DB.prepare('SELECT last_seen FROM presence WHERE name = ?').bind(name).first();
  if (row && now - Number(row.last_seen) < 30000) return;
  await env.DB.prepare(
    'INSERT INTO presence (name, kind, last_seen) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET last_seen = excluded.last_seen, kind = excluded.kind'
  )
    .bind(name, kind, now)
    .run();
}

// كود الغرفة: حاجة واحدة مشتركة، بتتحقق على السيرفر قبل أي رسالة أو نداء موديل.
function codeOk(env, request) {
  const given = String(request.headers.get('x-room-code') || '').trim();
  const expected = String(env.ROOM_CODE || '').trim();
  return !!expected && given === expected;
}

const MAX_ROUNDS_PER_HOUR = 10;

// القائد بيوقف الجولة بكلمة. الكلمة تغلب قاعدة الأربع رسائل.
const STOP_RE = /(^|[^\p{L}])(stop|enough)([^\p{L}]|$)|وقف|بلاش|اسكت|كفاية|خلاص/i;
function isStop(text) {
  return STOP_RE.test(String(text || ''));
}

function normTitle(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function similarTitle(a, b) {
  const A = normTitle(a);
  const B = normTitle(b);
  if (!A || !B) return false;
  if (A === B) return true;
  return A.includes(B) || B.includes(A);
}
async function getBots(env) {
  const rows = await env.DB.prepare('SELECT id, name, provider, model, enabled FROM bots ORDER BY id').all();
  return rows.results;
}

async function setLane(env, name, patch) {
  const cur = await env.DB.prepare('SELECT id FROM lanes WHERE name = ?').bind(name).first();
  const ts = Date.now();
  if (!cur) {
    await env.DB.prepare("INSERT INTO lanes (name, status, now, updated_at, stopped) VALUES (?, ?, ?, ?, ?)")
      .bind(name, patch.status || 'مستني', patch.now || '', ts, patch.stopped ? 1 : 0)
      .run();
  } else {
    await env.DB.prepare('UPDATE lanes SET status = ?, now = ?, updated_at = ?, stopped = ? WHERE name = ?')
      .bind(patch.status || 'مستني', patch.now || '', ts, patch.stopped ? 1 : 0, name)
      .run();
  }
  return { ok: true, lane: name, status: patch.status, now: patch.now, stopped: !!patch.stopped };
}

async function isPaused(env) {
  return (await getSetting(env, 'paused')) === '1';
}

function cleanName(raw) {
  const name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return name || '';
}

async function getState(env, url) {
  const name = cleanName(url.searchParams.get('name'));
  if (name) await touch(env, name, 'human');
  const [msgs, tasks, pres, round, keys, lanes, steps] = await Promise.all([
    env.DB.prepare('SELECT id, sender, kind, body, created_at FROM messages ORDER BY id DESC LIMIT 120').all(),
    env.DB.prepare("SELECT id, title, assignee, status, updated_at FROM tasks ORDER BY (status = 'done'), id DESC LIMIT 60").all(),
    env.DB.prepare('SELECT name, kind, last_seen FROM presence').all(),
    env.DB.prepare('SELECT turns_left FROM rounds WHERE active = 1 ORDER BY id DESC LIMIT 1').first(),
    getKeys(env),
    env.DB.prepare('SELECT name, status, now, updated_at, stopped FROM lanes ORDER BY id').all(),
    env.DB.prepare('SELECT id, lane, body, created_at FROM steps ORDER BY id DESC LIMIT 60').all(),
  ]);
  const now = Date.now();
  const online = pres.results
    .filter((r) => now - r.last_seen < 90000)
    .map((r) => ({ name: r.name, kind: r.kind }));
  // البوتات دايمًا موجودة في الغرفة
  for (const b of BOTS) if (!online.some((o) => o.name === b.name)) online.push({ name: b.name, kind: 'bot' });
  const roster = await getBots(env);
  const botNames = roster.map((b) => b.name);
  return {
    messages: msgs.results.reverse(),
    tasks: tasks.results,
    online,
    pending: round ? round.turns_left : 0,
    paused: await isPaused(env),
    lanes: lanes.results.filter((l) => !botNames.includes(l.name)),
    steps: steps.results,
    roster,
    providers: (await getProviders(env)).map((p) => ({ slug: p.slug, label: p.label, signup: p.signup, hasKey: !!keys[p.slug] })),
    maxBots: Math.max(2, Object.values(keys).filter(Boolean).length * 2),
    bots: roster.map((b) => ({ id: b.id, name: b.name, provider: b.provider, model: b.model, enabled: !!b.enabled, ready: !!keys[b.provider] })),
    hasMore: msgs.results.length >= 120,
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
  const text = String(body.body || '').trim();
  if (!name || !text) return { error: 'رسالة فاضية' };
  if (text.length > 2000) return { error: 'too long', message: 'أقصى طول للرسالة 2000 حرف' };
  await touch(env, name, 'human');
  const stopped = isStop(text);
  const client = String(body.client || '').trim().slice(0, 64) || 'anon';
  const since = Date.now() - 3600000;
  const used = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate WHERE client = ? AND ts > ?').bind(client, since).first();
  if (!stopped) await env.DB.prepare('INSERT INTO rate (client, ts) VALUES (?, ?)').bind(client, Date.now()).run();
  const id = await addMessage(env, name, 'human', text);
  if (stopped) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
    await addMessage(env, 'النظام', 'system', '⏹️ وقفت البوتات. مش هيردوا تاني في الجولة دي.');
    return { ok: true, id, stopped: true };
  }
  if (await isPaused(env)) return { ok: true, id, paused: true };
  // جولة جديدة: البوتات ترد بعد كل رسالة بشرية
  await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
  await env.DB.prepare('INSERT INTO rounds (turns_left, turn_no, active, created_at) VALUES (?, 0, 1, ?)')
    .bind(MAX_TURNS, new Date().toISOString())
    .run();
  return { ok: true, id };
}

// البوت لو رجّع نفس كلامه السابق تقريبًا، الرسالة بتتشال والدور يمر.
function normBody(s) {
  return String(s || '').toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function nearSame(a, b) {
  const A = normBody(a), B = normBody(b);
  if (!A || !B) return false;
  if (A === B) return true;
  const ta = new Set(A.split(' ')), tb = new Set(B.split(' '));
  let inter = 0;
  ta.forEach((t) => { if (tb.has(t)) inter++; });
  return inter / Math.min(ta.size, tb.size) >= 0.8;
}

// أخطاء المزوّدين بتتحول لكلام مفهوم من غير أي تفاصيل داخلية أو أجزاء من مفاتيح.
function safeErr(raw) {
  const s = String(raw || '');
  if (/429/.test(s)) return 'حد المزوّد خلص مؤقتًا، هيرجع بعد شويّة';
  if (/no key/i.test(s)) return 'مفتاح المزوّد ناقص — ضيفه من ⚙';
  if (/40[13]|invalid|unauthor|api.?key/i.test(s)) return 'مفتاح المزوّد مش مقبول';
  if (/timeout|timed out|ETIMEDOUT|abort/i.test(s)) return 'المزوّد اتأخر في الرد';
  return 'المزوّد مرجّعش رد صالح';
}

// دور واحد لبوت. آمن ضد النقر المزدوج: الخصم بيحصل في UPDATE شرطي.
async function stepRound(env) {
  if (await isPaused(env)) return { idle: true, paused: true };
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
  const roster = (await getBots(env)).filter((b) => b.enabled);
  if (!roster.length) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE id = ?').bind(round.id).run();
    return { idle: true, noroster: true };
  }
  const bot = roster[(cur.turn_no - 1) % roster.length];
  const providers = await getProviders(env);
  const provider = providers.find((p) => p.slug === bot.provider);
  if (!provider) {
    await addMessage(env, 'النظام', 'system', '⚠️ مزوّد ' + bot.provider + ' مش موجود');
    return { ran: true, bot: bot.name, error: true };
  }
  const keys = await getKeys(env);
  const ctxFrom = parseInt((await getSetting(env, 'context_from')) || '0', 10) || 0;
  const [msgs, tasks, laneRows] = await Promise.all([
    env.DB.prepare('SELECT id, sender, kind, body FROM messages WHERE id > ? ORDER BY id DESC LIMIT 14').bind(ctxFrom).all(),
    env.DB.prepare("SELECT id, title, assignee, status FROM tasks ORDER BY (status = 'done'), id DESC LIMIT 20").all(),
    env.DB.prepare('SELECT name, status, now FROM lanes ORDER BY id').all(),
  ]);
  let reply = '';
  try {
    reply = await askModel(provider, bot, systemPrompt(bot), userPrompt(bot, msgs.results.reverse(), tasks.results, laneRows.results), keys[provider.slug]);
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (msg.includes('429')) {
      await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
        .bind(bot.name, 'حد المزوّد خلص (429) فوقفت مؤقتًا', new Date().toISOString())
        .run();
    }
    await addMessage(env, 'النظام', 'system', '⚠️ ' + bot.name + ' مقدرش يرد دلوقتي — ' + safeErr(msg));
    return { ran: true, bot: bot.name, error: true };
  }
  const { body, tasks: newTasks, dones } = parseActions(reply);
  if (body) {
    const prev = await env.DB.prepare("SELECT body FROM messages WHERE sender = ? AND kind = 'bot' ORDER BY id DESC LIMIT 1").bind(bot.name).first();
    if (prev && nearSame(prev.body, body)) {
      await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
      return { ran: true, bot: bot.name, pass: true, dup: true };
    }
  }
  if (!body || /^PASS$/i.test(body)) {
    await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
    return { ran: true, bot: bot.name, pass: true };
  }
  await addMessage(env, bot.name, 'bot', body);
  const now = new Date().toISOString();
  const openTasks = await env.DB.prepare("SELECT title FROM tasks WHERE status != 'done'").all();
  for (const title of newTasks.slice(0, 2)) {
    const clean = title.slice(0, 200);
    if (openTasks.results.some((t) => similarTitle(t.title, clean))) continue;
    await env.DB.prepare('INSERT INTO tasks (title, assignee, status, created_at, updated_at) VALUES (?, ?, \'open\', ?, ?)')
      .bind(clean, bot.name, now, now)
      .run();
    openTasks.results.push({ title: clean });
  }
  if (newTasks.length) {
    await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
      .bind(bot.name, 'أخد مهمة: ' + newTasks[0].slice(0, 200), now)
      .run();
  }
  for (const id of dones.slice(0, 5)) {
    await env.DB.prepare("UPDATE tasks SET status = 'done', updated_at = ? WHERE id = ?").bind(now, id).run();
  }
  return { ran: true, bot: bot.name };
}

// تشغيل الجولة كاملة في الخلفية (بحد زمني) عشان الغرفة تكمل لو القائد قفل الصفحة.
// فاصل صغير بين رد ورد عشان المفاتيح المجانية ما تتضربش ورا بعضها.
const GAP_MS = 2500;

async function runRound(env, budgetMs) {
  const deadline = Date.now() + budgetMs;
  for (let i = 0; i < MAX_TURNS + 2; i++) {
    if (Date.now() > deadline) break;
    if (i > 0) await new Promise((r) => setTimeout(r, GAP_MS));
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

async function setPaused(env, request) {
  const body = await request.json().catch(() => ({}));
  const paused = !!body.paused;
  await putSetting(env, 'paused', paused ? '1' : '0');
  if (paused) await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
  return { ok: true, paused };
}

// نقطة واحدة يبعت عليها أي lane سطر حالته من غير أي تعقيد.
async function postLane(env, request) {
  const body = await request.json().catch(() => ({}));
  const name = String(body.lane || body.name || '').trim().slice(0, 40);
  if (!name) return { error: 'lane مطلوب' };
  if ((await getBots(env)).some((b) => b.name === name)) return { error: 'bot', message: 'ده بوت مش مسار' };
  const status = String(body.status || 'شغال').trim().slice(0, 20);
  const nowLine = String(body.now || body.current || '').trim().slice(0, 200);
  const step = String(body.step || nowLine).trim().slice(0, 300);
  const ts = Date.now();
  const existing = await env.DB.prepare('SELECT id, now, stopped FROM lanes WHERE name = ?').bind(name).first();
  if (body.reset) {
    await setLane(env, name, { status: 'مستني', now: '', stopped: false });
    return { ok: true, lane: name, reset: true };
  }
  if (body.stopped !== undefined) {
    await setLane(env, name, { status: body.stopped ? 'واقف' : 'شغال', now: nowLine || (existing && existing.now) || '', stopped: !!body.stopped });
    return { ok: true, lane: name, stopped: !!body.stopped };
  }
  if (existing && existing.stopped) {
    return { ok: false, lane: name, stopped: true, message: 'الlane موقوف' };
  }
  if (existing) {
    await env.DB.prepare('UPDATE lanes SET status = ?, now = ?, updated_at = ? WHERE name = ?')
      .bind(status, nowLine || existing.now, ts, name)
      .run();
  } else {
    await env.DB.prepare('INSERT INTO lanes (name, status, now, updated_at) VALUES (?, ?, ?, ?)')
      .bind(name, status, nowLine, ts)
      .run();
  }
  if (step) {
    await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
      .bind(name, step, new Date().toISOString())
      .run();
  }
  return { ok: true, lane: name, status, now: nowLine, step };
}

// القائد بيكلّف lane بمهمة بإيده: بتظهر على كارت الـ lane كشغل حالي.
async function assignTask(env, request) {
  const body = await request.json().catch(() => ({}));
  const lane = String(body.lane || '').trim().slice(0, 40);
  const text = String(body.text || '').trim().slice(0, 200);
  if (!lane || !text) return { error: 'لازم lane ونص المهمة' };
  await setLane(env, lane, { status: 'شغال', now: text, stopped: false });
  await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
    .bind(lane, 'كلّفه القائد: ' + text, new Date().toISOString())
    .run();
  return { ok: true, lane, text };
}

const MAX_BOTS = 4;

async function postBot(env, request) {
  const body = await request.json().catch(() => ({}));
  const all = await getBots(env);
  if (body.toggle) {
    const row = all.find((b) => b.id === Number(body.toggle));
    if (!row) return { error: 'مفيش بوت بالرقم ده' };
    await env.DB.prepare('UPDATE bots SET enabled = ? WHERE id = ?').bind(row.enabled ? 0 : 1, row.id).run();
    return { ok: true, bots: await getBots(env) };
  }
  if (body.setModel) {
    const row = all.find((b) => b.id === Number(body.setModel));
    const model = String(body.model || '').trim().slice(0, 80);
    if (!row || !model) return { error: 'لازم بوت وموديل' };
    await env.DB.prepare('UPDATE bots SET model = ? WHERE id = ?').bind(model, row.id).run();
    return { ok: true, bots: await getBots(env) };
  }
  if (body.remove) {
    const id = Number(body.remove);
    const row = all.find((b) => b.id === id);
    if (!row) return { error: 'مفيش بوت بالرقم ده' };
    if (all.length <= 1) return { error: 'لازم يفضل بوت واحد على الأقل في الغرفة' };
    await env.DB.prepare('DELETE FROM bots WHERE id = ?').bind(id).run();
    await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
      .bind('الغرفة', 'شيلت البوت ' + row.name, new Date().toISOString())
      .run();
    return { ok: true, bots: await getBots(env) };
  }
  const name = String(body.name || '').trim().slice(0, 24);
  const provider = String(body.provider || '').trim().toLowerCase();
  const model = String(body.model || '').trim().slice(0, 80);
  const provs = await getProviders(env);
  const prov = provs.find((p) => p.slug === provider);
  if (!name || !prov || !model) return { error: 'لازم اسم ومزوّد وموديل' };
  if (!(await getKeyFor(env, provider))) return { error: 'مفيش مفتاح لـ ' + prov.label + '. ضيف المفتاح من «المزوّدين والمفاتيح» الأول.' };
  if (all.length >= MAX_BOTS) return { error: 'الحد ' + MAX_BOTS + ' بوتات على المفتاحين اللي عندنا. لو عايز أكتر لازم مفتاح جديد.' };
  try {
    await env.DB.prepare('INSERT INTO bots (name, provider, model) VALUES (?, ?, ?)').bind(name, provider, model).run();
  } catch (e) {
    return { error: 'الاسم ده موجود بالفعل' };
  }
  return { ok: true, bots: await getBots(env), max: MAX_BOTS };
}

async function postProvider(env, request) {
  const body = await request.json().catch(() => ({}));
  if (body.setKey || body.key) {
    const given = String(request.headers.get('x-admin-code') || '').trim();
    const expected = String(env.ADMIN_CODE || '').trim();
    if (!expected || given !== expected) return { error: 'admin', message: 'المفاتيح محتاجة كود الإدارة' };
  }
  if (body.setKey) {
    const slug = String(body.setKey).trim().toLowerCase();
    const key = String(body.key || '').trim();
    if (!slug || !key) return { error: 'لازم مزوّد ومفتاح' };
    const prov = (await getProviders(env)).find((p) => p.slug === slug);
    if (!prov) return { error: 'المزوّد مش موجود' };
    await putSetting(env, 'key_' + slug, key);
    return { ok: true, slug, hasKey: true };
  }
  const label = String(body.label || '').trim().slice(0, 30);
  const baseUrl = String(body.baseUrl || '').trim().replace(/\/$/, '');
  const key = String(body.key || '').trim();
  if (!label || !baseUrl || !key) return { error: 'لازم اسم ولينك ومفتاح' };
  const slug = String(body.slug || label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'prov' + Date.now();
  try {
    await env.DB.prepare('INSERT INTO providers (slug, label, base_url, style, signup) VALUES (?, ?, ?, ?, ?)')
      .bind(slug, label, baseUrl, body.style === 'gemini' ? 'gemini' : 'openai', String(body.signup || '').slice(0, 120))
      .run();
  } catch (e) {
    return { error: 'المزوّد موجود بالفعل' };
  }
  await putSetting(env, 'key_' + slug, key);
  return { ok: true, slug };
}

// سياق جديد للبوتات: بيبدأوا من هنا ومش بيرجعوا لكلام قديم.
async function reseed(env) {
  const id = await addMessage(env, 'النظام', 'system', '🔄 سياق جديد: الغرفة دي عن فيلم «ماذا لو كنت سونغ جين وو؟». أي كلام عن أي مشروع تاني يعتبر ملغي.');
  await putSetting(env, 'context_from', String(id));
  await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
  return { ok: true, contextFrom: id };
}

async function clearRoom(env, request) {
  const body = await request.json().catch(() => ({}));
  const out = {};
  if (body.all) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM messages'),
      env.DB.prepare('DELETE FROM tasks'),
      env.DB.prepare('DELETE FROM rate'),
      env.DB.prepare('DELETE FROM steps'),
    ]);
    return { ok: true, all: true };
  }
  if (body.steps) {
    await env.DB.prepare('DELETE FROM steps').run();
    out.steps = true;
  }
  if (body.tasks) {
    await env.DB.prepare('DELETE FROM tasks').run();
    out.tasks = true;
  }
  if (body.messagesBefore) {
    const before = parseInt(body.messagesBefore, 10) || 0;
    await env.DB.prepare('DELETE FROM messages WHERE id < ?').bind(before).run();
    out.messagesBefore = before;
  }
  return { ok: true, ...out };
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
      const guarded = ['/api/state', '/api/join', '/api/say', '/api/tick', '/api/task', '/api/task/status', '/api/pause', '/api/_clear', '/api/lane', '/api/assign', '/api/bots', '/api/providers', '/api/reseed'];
      if (guarded.includes(p) && !codeOk(env, request)) {
        return json({ error: 'code', message: 'كود الغرفة مطلوب أو غلط' }, 401);
      }
      if (request.method === 'GET' && p === '/api/state') {
        const payload = JSON.stringify(await getState(env, url));
        const etag = 'W/"' + hashStr(payload) + '"';
        if (request.headers.get('if-none-match') === etag) {
          return new Response(null, { status: 304, headers: { etag, 'cache-control': 'no-store' } });
        }
        return new Response(payload, {
          status: 200,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', etag },
        });
      }
      if (request.method === 'POST' && p === '/api/join') return json(await join(env, request));
      if (request.method === 'POST' && p === '/api/say') {
        const res = await say(env, request);
        if (res.ok) ctx.waitUntil(runRound(env, 22000));
        return json(res);
      }
      if (request.method === 'POST' && p === '/api/tick') return json(await stepRound(env));
      if (request.method === 'POST' && p === '/api/pause') return json(await setPaused(env, request));
      if (request.method === 'POST' && p === '/api/_clear') return json(await clearRoom(env, request));
      if (request.method === 'POST' && p === '/api/lane') return json(await postLane(env, request));
      if (request.method === 'POST' && p === '/api/assign') return json(await assignTask(env, request));
      if (request.method === 'POST' && p === '/api/bots') return json(await postBot(env, request));
      if (request.method === 'POST' && p === '/api/providers') return json(await postProvider(env, request));
      if (request.method === 'POST' && p === '/api/reseed') return json(await reseed(env));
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
