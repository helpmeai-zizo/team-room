// غرفة الفريق — Worker واحد + قاعدة D1.
// الفكرة: غرفة واحدة، يدخلها أي حد باسمه، وفيها بوتان (جيميناي وجروق) بيتكلموا مع بعض
// ويقسّموا المهام على لوحة مشتركة. مفاتيح الموديلات تبقى على السيرفر فقط.
import { ROOM_HTML, ADMIN_HTML } from './page.js';
import { BOTS, MAX_TURNS, DEFAULT_TOPIC, systemPrompt, userPrompt, askModel, parseActions, isQuestion, roundTurns } from './bots.js';

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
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
    env.DB.prepare('CREATE TABLE IF NOT EXISTS names (name TEXT PRIMARY KEY, client TEXT NOT NULL, created_at TEXT NOT NULL)'),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, role TEXT NOT NULL, scope TEXT NOT NULL, created_at TEXT NOT NULL, expires_at INTEGER NOT NULL DEFAULT 0, grant TEXT NOT NULL DEFAULT '')"),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS claims (token TEXT PRIMARY KEY, created_at TEXT NOT NULL, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, used_at TEXT NOT NULL DEFAULT \'\')'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS grants (token TEXT PRIMARY KEY, scope TEXT NOT NULL, created_at TEXT NOT NULL, expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS rate (client TEXT NOT NULL, ts INTEGER NOT NULL)'),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS lanes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'مستني', now TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL)"),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS steps (id INTEGER PRIMARY KEY AUTOINCREMENT, lane TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS dedupe (k TEXT PRIMARY KEY, msg_id INTEGER NOT NULL, created_at TEXT NOT NULL)'),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, lane TEXT NOT NULL, bot TEXT NOT NULL, text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS bots (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, provider TEXT NOT NULL, model TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS providers (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, label TEXT NOT NULL, base_url TEXT NOT NULL, style TEXT NOT NULL DEFAULT 'openai', signup TEXT NOT NULL DEFAULT '')"),
  ]);
  try { await env.DB.prepare('ALTER TABLE lanes ADD COLUMN stopped INTEGER NOT NULL DEFAULT 0').run(); } catch (e) {}
  try { await env.DB.prepare('ALTER TABLE rounds ADD COLUMN refunds INTEGER NOT NULL DEFAULT 0').run(); } catch (e) {}
  if (!(await getSetting(env, 'seeded_v1'))) await seedRoom(env);
  schemaReady = true;
}

// التهيئة الأولية بتحصل مرة واحدة في عمر القاعدة، مش في كل cold start.
async function seedRoom(env) {
  const provCount = await env.DB.prepare('SELECT COUNT(*) AS n FROM providers').first();
  if (!provCount || !provCount.n) {
    const seed = [
      ['gemini', 'Gemini', 'https://generativelanguage.googleapis.com/v1beta', 'gemini', 'https://aistudio.google.com/apikey'],
      ['groq', 'Groq', 'https://api.groq.com/openai/v1', 'openai', 'https://console.groq.com/keys'],
      ['openrouter', 'OpenRouter', 'https://openrouter.ai/api/v1', 'openai', 'https://openrouter.ai/keys'],
      ['cerebras', 'Cerebras', 'https://api.cerebras.ai/v1', 'openai', 'https://cloud.cerebras.ai'],
      ['mistral', 'Mistral', 'https://api.mistral.ai/v1', 'openai', 'https://console.mistral.ai/api-keys'],
      ['nvidia', 'NVIDIA', 'https://integrate.api.nvidia.com/v1', 'openai', 'https://build.nvidia.com'],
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
  await putSetting(env, 'seeded_v1', '1');
}

async function getSetting(env, key) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row ? row.value : null;
}
async function setSetting(env, key, value) {
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, String(value))
    .run();
}

// أول بوت اسمه متقال في الرسالة. لو مازن نادى حد بالاسم، هو اللي بيرد الأول.
async function namedBot(env, text) {
  const t = String(text || '').toLowerCase();
  const roster = (await getBots(env)).filter((b) => b.enabled);
  for (const b of roster) {
    const spec = BOTS.find((x) => x.name === b.name) || {};
    const aliases = [b.name].concat(spec.aliases || []);
    if (aliases.some((a) => a && t.includes(String(a).toLowerCase()))) return b.name;
  }
  return '';
}

// اقتراح مكرر على نفس المسار مش بيتضاف تاني.
async function addSuggestion(env, lane, bot, text, now) {
  const open = await env.DB.prepare("SELECT text FROM suggestions WHERE lane = ? AND status = 'open'").bind(lane).all();
  if (open.results.some((r) => similarTitle(r.text, text))) return false;
  await env.DB.prepare('INSERT INTO suggestions (lane, bot, text, created_at) VALUES (?, ?, ?, ?)')
    .bind(lane, bot, text, now)
    .run();
  return true;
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

// آخر ظهور بيتحدّث كل ٢٥ ثانية بدل ما يكتب صف في كل poll (الصفحة بتسأل كل ٢.٥ ثانية).
const PRESENCE_REFRESH_MS = 25000;
async function touch(env, name, kind) {
  const now = Date.now();
  await env.DB.prepare(
    'INSERT INTO presence (name, kind, last_seen) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET last_seen = excluded.last_seen, kind = excluded.kind WHERE presence.last_seen < ?'
  )
    .bind(name, kind, now, now - PRESENCE_REFRESH_MS)
    .run();
}

// رقم إصدار بيتزوّد مع أي تغيير، عشان الصفحة تعرف إن اللي عندها قديم من غير ما تسحب الغرفة كلها.
async function bumpRev(env) {
  await env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES ('rev', '1') ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(settings.value AS INTEGER) + 1 AS TEXT)"
  ).run();
}

// بصمة رخيصة (استعلام واحد) بتوصف حالة الغرفة كلها.
async function roomVersion(env) {
  const row = await env.DB.prepare(
    "SELECT (SELECT COALESCE(value,'0') FROM settings WHERE key='rev') AS rev," +
      ' (SELECT COALESCE(MAX(id),0) FROM messages) AS m,' +
      ' (SELECT COALESCE(MAX(id),0) FROM steps) AS s,' +
      ' (SELECT COALESCE(MAX(updated_at),0) FROM lanes) AS l,' +
      " (SELECT COALESCE(MAX(updated_at),'') FROM tasks) AS t," +
      ' (SELECT COALESCE(SUM(turns_left),0) FROM rounds WHERE active = 1) AS r,' +
      " (SELECT COALESCE(value,'0') FROM settings WHERE key='paused') AS p"
  ).first();
  return [row.rev, row.m, row.s, row.l, row.t, row.r, row.p].join('.');
}

// كود الغرفة: حاجة واحدة مشتركة، بتتحقق على السيرفر قبل أي رسالة أو نداء موديل.
function codeOk(env, request) {
  const given = String(request.headers.get('x-room-code') || '').trim();
  const expected = String(env.ROOM_CODE || '').trim();
  return !!expected && given === expected;
}

// القائد بيوقف الجولة بكلمة. الكلمة تغلب قاعدة الأربع رسائل.
// كلمة الوقف لازم تكون وقف فعلًا: الكلمة لوحدها أو مع كلمتين بالكتير.
// «خلاص» جوه جملة عادية مش أمر وقف.
const STOP_WORDS = ['stop', 'enough', 'وقف', 'بلاش', 'اسكت', 'كفاية', 'خلاص'];
function isStop(text) {
  const t = String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return false;
  const words = t.split(' ');
  if (!STOP_WORDS.includes(words[0])) return false;
  return words.length <= 3;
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

// الأسماء المحجوزة: أسماء البوتات و«Instinct» و«النظام». أي حد بيكتب باسمهم
// بياخد لاحقة، عشان اسم البوت يبقى معناه البوت، والاسم اللي في الشات يبقى صاحبه.
// اسم واحد لصاحبه: لو كتب اسم من أسمائه القديمة، بيرجع للاسم المعتمد.
const NAME_ALIASES = { mazen: 'مازن عمر', 'مازن': 'مازن عمر', 'مازن عمر': 'مازن عمر' };

async function claimName(env, raw) {
  const cleaned = cleanName(raw);
  const name = NAME_ALIASES[cleaned.toLowerCase()] || NAME_ALIASES[cleaned] || cleaned;
  if (!name) return '';
  const roster = await getBots(env);
  const low = name.toLowerCase();
  const reserved = low === 'instinct' || name === 'النظام' || roster.some((b) => b.name === name);
  return reserved ? (name + ' (ضيف)').slice(0, 28) : name;
}

const HISTORY_LIMIT = 120;

async function getState(env, url) {
  // before=<id> بيجيب اللي قبله، عشان الصفحة تقدر تنزّل أقدم من آخر ١٢٠ رسالة.
  const before = parseInt(url.searchParams.get('before') || '', 10);
  const [msgs, tasks, pres, round, keys, lanes, steps, roster] = await Promise.all([
    before > 0
      ? env.DB.prepare('SELECT id, sender, kind, body, created_at FROM messages WHERE id < ? ORDER BY id DESC LIMIT ?').bind(before, HISTORY_LIMIT).all()
      : env.DB.prepare('SELECT id, sender, kind, body, created_at FROM messages ORDER BY id DESC LIMIT ?').bind(HISTORY_LIMIT).all(),
    env.DB.prepare("SELECT id, title, assignee, status, updated_at FROM tasks ORDER BY (status = 'done'), id DESC LIMIT 60").all(),
    env.DB.prepare('SELECT name, kind, last_seen FROM presence').all(),
    env.DB.prepare('SELECT turns_left FROM rounds WHERE active = 1 ORDER BY id DESC LIMIT 1').first(),
    getKeys(env),
    env.DB.prepare('SELECT name, status, now, updated_at, stopped FROM lanes ORDER BY id').all(),
    env.DB.prepare('SELECT id, lane, body, created_at FROM steps ORDER BY id DESC LIMIT 60').all(),
    getBots(env),
  ]);
  const oldestId = msgs.results.length ? msgs.results[msgs.results.length - 1].id : 0;
  const older = oldestId
    ? await env.DB.prepare('SELECT 1 AS x FROM messages WHERE id < ? LIMIT 1').bind(oldestId).first()
    : null;
  const now = Date.now();
  const online = pres.results
    .filter((r) => now - r.last_seen < 90000)
    .map((r) => ({ name: r.name, kind: r.kind }));
  // البوتات اللي في الروستر بس (البوت اللي اتشال ما يفضلش ظاهر كأنه موجود)
  for (const b of roster) if (b.enabled && !online.some((o) => o.name === b.name)) online.push({ name: b.name, kind: 'bot' });
  return {
    messages: msgs.results.reverse(),
    hasMore: !!older,
    oldestId,
    tasks: tasks.results,
    online,
    pending: round ? round.turns_left : 0,
    paused: await isPaused(env),
    lanes: lanes.results.filter((l) => !roster.some((b) => b.name === l.name)),
    topic: (await getSetting(env, 'topic')) || DEFAULT_TOPIC,
    steps: steps.results,
    suggestions: (await env.DB.prepare("SELECT id, lane, bot, text FROM suggestions WHERE status = 'open' ORDER BY id DESC LIMIT 12").all()).results,
    roster: roster,
    providers: (await getProviders(env)).map((p) => ({ slug: p.slug, label: p.label, signup: p.signup, hasKey: !!keys[p.slug] })),
    maxBots: Math.max(2, Object.values(keys).filter(Boolean).length * 2),
    bots: roster.map((b) => ({ id: b.id, name: b.name, provider: b.provider, model: b.model, enabled: !!b.enabled, ready: !!keys[b.provider] })),
  };
}

async function join(env, request) {
  const body = await request.json().catch(() => ({}));
  const name = await claimName(env, body.name);
  if (!name) return { error: 'اكتب اسمك الأول' };
  const client = String(body.client || '').trim().slice(0, 64) || 'anon';
  // الاسم بيتحجز لأول جهاز كتبه. جهاز تاني بيكتب نفس الاسم بياخد «(ضيف)».
  const owner = await env.DB.prepare('SELECT client FROM names WHERE name = ?').bind(name).first();
  if (!owner) {
    await env.DB.prepare('INSERT OR IGNORE INTO names (name, client, created_at) VALUES (?, ?, ?)').bind(name, client, new Date().toISOString()).run();
  } else if (owner.client !== client) {
    return { ok: true, name: (name + ' (ضيف)').slice(0, 28), shared: true };
  }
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

const MAX_BODY_CHARS = 8000;

async function say(env, request) {
  const body = await request.json().catch(() => ({}));
  let name = await claimName(env, body.name);
  const raw = String(body.body || '').trim();
  const text = raw.slice(0, MAX_BODY_CHARS);
  if (!name || !text) return { error: 'رسالة فاضية' };
  const truncated = raw.length > text.length;
  const client = String(body.client || '').trim().slice(0, 64) || 'anon';
  // اسم محجوز لجهاز تاني = ضيف. مفيش حد بيكتب باسم حد تاني.
  const owner = await env.DB.prepare('SELECT client FROM names WHERE name = ?').bind(name).first();
  if (owner && owner.client !== client) name = (name + ' (ضيف)').slice(0, 28);
  const mid = String(body.mid || '').trim().slice(0, 64);
  await touch(env, name, 'human');
  // نفس البصمة مرتين = نفس الرسالة (إعادة محاولة بعد ما النت ضاع فيها الرد). مش بنكتبها تاني.
  // الحجز في dedupe نفسه هو اللي بيمنع التكرار، عشان نقرتين في نفس اللحظة ما يعدّوش الاتنين.
  const dk = mid ? client + '|' + mid : '';
  if (dk) {
    const claim = await env.DB.prepare('INSERT OR IGNORE INTO dedupe (k, msg_id, created_at) VALUES (?, 0, ?)')
      .bind(dk, new Date().toISOString())
      .run();
    if (!claim.meta.changes) {
      const seen = await env.DB.prepare('SELECT msg_id FROM dedupe WHERE k = ?').bind(dk).first();
      return { ok: true, id: seen ? seen.msg_id : 0, duplicate: true, truncated };
    }
  }
  const stopped = isStop(text);
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM rate WHERE ts < ?').bind(Date.now() - 7200000).run();
  if (!stopped) await env.DB.prepare('INSERT INTO rate (client, ts) VALUES (?, ?)').bind(client, Date.now()).run();
  let id;
  try {
    id = await addMessage(env, name, 'human', text);
  } catch (e) {
    if (dk) await env.DB.prepare('DELETE FROM dedupe WHERE k = ?').bind(dk).run();
    throw e;
  }
  if (dk) await env.DB.prepare('UPDATE dedupe SET msg_id = ? WHERE k = ?').bind(id, dk).run();
  const out = { ok: true, id, truncated };
  if (truncated) out.len = text.length;
  if (stopped) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
    await addMessage(env, 'النظام', 'system', '⏹️ وقفت البوتات. مش هيردوا تاني في الجولة دي.');
    return { ...out, stopped: true };
  }
  if (await isPaused(env)) return { ...out, paused: true };
  // جولة جديدة: البوتات ترد بعد كل رسالة بشرية. اللي اتسمى بالاسم بيرد الأول.
  await setSetting(env, 'next_bot', await namedBot(env, text));
  await env.DB.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
  const turns = roundTurns(text);
  await env.DB.prepare('INSERT INTO rounds (turns_left, turn_no, active, created_at) VALUES (?, 0, 1, ?)')
    .bind(turns, new Date().toISOString())
    .run();
  return out;
}

// البوت لو رجّع نفس كلامه السابق تقريبًا، الرسالة بتتشال والدور يمر.
function normBody(s) {
  return String(s || '').toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function nearSame(a, b, threshold = 0.8) {
  const A = normBody(a), B = normBody(b);
  if (!A || !B) return false;
  if (A === B) return true;
  const ta = new Set(A.split(' ')), tb = new Set(B.split(' '));
  let inter = 0;
  ta.forEach((t) => { if (tb.has(t)) inter++; });
  return inter / Math.min(ta.size, tb.size) >= threshold;
}

// البوت بيسأل نفس السؤال تاني قبل ما حد يرد عليه. ده مش تكرار لفظي، ده سؤال معلّق،
// فبنقفله من الحالة: سؤال من غير رد في آخر ١٠ دقايق = الدور يمر.
const ASK_WINDOW_MS = 10 * 60 * 1000;
async function repeatedAsk(env, bot, body) {
  const rows = await env.DB.prepare("SELECT id, body, created_at FROM messages WHERE sender = ? AND kind = 'bot' ORDER BY id DESC LIMIT 4").bind(bot.name).all();
  const recent = rows.results || [];
  const now = Date.now();
  for (const m of recent) {
    const t = Date.parse(m.created_at) || 0;
    if (now - t > ASK_WINDOW_MS) break;
    if (nearSame(m.body, body, 0.6)) return 'same';
  }
  const last = recent[0];
  if (last) {
    const t = Date.parse(last.created_at) || 0;
    if (/[؟?]/.test(String(last.body || '')) && now - t <= ASK_WINDOW_MS) {
      const answered = await env.DB.prepare("SELECT 1 AS x FROM messages WHERE id > ? AND kind = 'human' LIMIT 1").bind(last.id).first();
      if (!answered) return 'unanswered';
    }
  }
  return '';
}

// كام دور ورا بعض البوت ده مرّهم من غير ما يتكلم؟ (كلام البوت التاني مش بيقطع السلسلة)
async function passStreak(env, bot) {
  const rows = await env.DB.prepare("SELECT sender, kind, body FROM messages WHERE kind IN ('system','bot') ORDER BY id DESC LIMIT 20").all();
  let n = 0;
  for (const r of rows.results || []) {
    if (r.kind === 'bot') { if (r.sender === bot.name) break; continue; }
    const body = String(r.body || '');
    if (body.includes('مرّر الدور') && body.includes(bot.name)) n++;
  }
  return n;
}

// البوت ممنوع يدّعي إنه بيشتغل: المسارات هي اللي بتشتغل. لو ادّعى، الرد يترفض.
const CLAIM_RE = /(هبدأ|شغال دلوقتي|هخلص|بيخلص|يخلص|بيتابع|يتابع|بدأ الشغل|بدأت الشغل|هبعتلك|هبعت لك|قرب يخلص|هيكون جاهز|جاهز خلال|هيخلص|بتنفّذ|بينفّذ|بشتغل عليه|شغال على|هيعمل|هعمل)/;

// سبب مختصر للمزوّد: ممنوع نص الرد الخام يوصل للغرفة (ممكن يكون فيه حتة من المفتاح).
function providerReason(e) {
  const status = Number((e && e.status) || 0);
  if (!status) return 'مفيش اتصال بالمزوّد';
  if (status === 401 || status === 403) return 'المفتاح مرفوض';
  if (status === 429) return 'المزوّد مشغول (429)';
  if (status === 404) return 'اسم الموديل غلط';
  if (status >= 500) return 'المزوّد عنده عطل (' + status + ')';
  return 'المزوّد رجّع خطأ ' + status;
}

// كارت البوت بيتحمر لما المزوّد يرجع 429، وبينضف لوحده أول ما يرد تاني.
async function markProviderStalled(env, bot) {
  const was = await env.DB.prepare('SELECT status FROM lanes WHERE name = ?').bind(bot.name).first();
  await setLane(env, bot.name, { status: 'واقف', now: 'المزوّد رجّع 429 — استنى شويّة' });
  if (was && was.status === 'واقف') return; // إعلان واحد لكل تعطّل، مش سطر مع كل محاولة
  await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
    .bind(bot.name, 'حد المزوّد خلص (429) فوقفت مؤقتًا', new Date().toISOString())
    .run();
  await addMessage(env, 'النظام', 'system', '⏳ ' + bot.name + ' مستني شويّة: المزوّد رجّع 429 (حد الاستخدام). هحاول تاني لوحده.');
}
async function clearProviderStalled(env, bot) {
  const row = await env.DB.prepare('SELECT status FROM lanes WHERE name = ?').bind(bot.name).first();
  if (row && row.status === 'واقف') {
    await env.DB.prepare("UPDATE lanes SET status = 'شغال', now = 'رجع يرد تاني', updated_at = ? WHERE name = ?")
      .bind(Date.now(), bot.name)
      .run();
    await addMessage(env, 'النظام', 'system', '✅ ' + bot.name + ' رجع يرد.');
  }
}

// حجز الدور: مقارنة وتبديل على turn_no. cron والصفحة ممكن ينادوا في نفس اللحظة،
// وواحد بس بيكسب كل رقم دور — التاني بيقرا تاني ويكسب اللي بعده.
async function claimTurn(env, roundId) {
  for (let i = 0; i < 4; i++) {
    const cur = await env.DB.prepare('SELECT turns_left, turn_no FROM rounds WHERE id = ? AND active = 1').bind(roundId).first();
    if (!cur || cur.turns_left <= 0) return null;
    const upd = await env.DB.prepare(
      'UPDATE rounds SET turns_left = turns_left - 1, turn_no = turn_no + 1 WHERE id = ? AND active = 1 AND turns_left > 0 AND turn_no = ?'
    )
      .bind(roundId, cur.turn_no)
      .run();
    if (upd.meta.changes) return { turns_left: cur.turns_left - 1, turn_no: cur.turn_no + 1 };
  }
  return null;
}

// نداء الموديل بمحاولة تانية صامتة: مزوّد مجاني بيسقط ساعات، والغرفة مش مكان
// تظهر فيه رسالة عطل. بنجرّب تاني بهدوء قبل أي كلام.
async function askWithRetry(provider, bot, system, user, key, tries = 2) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    try {
      return await askModel(provider, bot, system, user, key);
    } catch (e) {
      last = e;
      const st = Number((e && e.status) || 0);
      // 429 مش بتتكرر هنا: معناها المفتاح خلص، والتكرار الفوري مش هيفيد.
      const transient = !st || st === 408 || st >= 500;
      if (!transient || i === tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw last;
}

// جملة طويلة مشتركة بين ردين في نفس الجولة = تكرار. الغرفة مش مكان لبلاغ حالة متكرر.
function sharesClause(a, b) {
  const words = (x) => String(x || '').replace(/[\u064B-\u0652]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase().split(' ').filter(Boolean);
  const A = words(a), B = words(b);
  if (A.length < 5 || B.length < 5) return false;
  const joined = ' ' + B.join(' ') + ' ';
  for (let i = 0; i + 5 <= A.length; i++) if (joined.includes(' ' + A.slice(i, i + 5).join(' ') + ' ')) return true;
  return false;
}

// دور واحد لبوت.
async function stepRound(env) {
  if (await isPaused(env)) return { idle: true, paused: true };
  const round = await env.DB.prepare('SELECT id FROM rounds WHERE active = 1 ORDER BY id DESC LIMIT 1').first();
  if (!round) return { idle: true };
  const claim = await claimTurn(env, round.id);
  if (!claim) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE id = ?').bind(round.id).run();
    return { idle: true };
  }
  if (claim.turns_left <= 0) await env.DB.prepare('UPDATE rounds SET active = 0 WHERE id = ?').bind(round.id).run();
  const roster = (await getBots(env)).filter((b) => b.enabled);
  if (!roster.length) {
    await env.DB.prepare('UPDATE rounds SET active = 0 WHERE id = ?').bind(round.id).run();
    return { idle: true, noroster: true };
  }
  let bot = roster[(claim.turn_no - 1) % roster.length];
  const wanted = (await getSetting(env, 'next_bot')) || '';
  if (wanted) {
    const w = roster.find((b) => b.name === wanted);
    if (w) bot = w;
    await setSetting(env, 'next_bot', '');
  }
  const providers = await getProviders(env);
  const provider = providers.find((p) => p.slug === bot.provider);
  if (!provider) {
    await addMessage(env, 'النظام', 'system', '⚠️ مزوّد ' + bot.provider + ' مش موجود');
    return { ran: true, bot: bot.name, error: true };
  }
  const keys = await getKeys(env);
  if (!keys[provider.slug]) {
    await addMessage(env, 'النظام', 'system', '⚠️ مفيش مفتاح لـ ' + provider.label + ' — ضيفه من ⚙ «المزوّدين والمفاتيح».');
    return { ran: true, bot: bot.name, error: true };
  }
  const ctxFrom = parseInt((await getSetting(env, 'context_from')) || '0', 10) || 0;
  const [msgs, tasks, laneRows] = await Promise.all([
    env.DB.prepare('SELECT id, sender, kind, body FROM messages WHERE id > ? ORDER BY id DESC LIMIT 14').bind(ctxFrom).all(),
    env.DB.prepare("SELECT id, title, assignee, status FROM tasks ORDER BY (status = 'done'), id DESC LIMIT 20").all(),
    env.DB.prepare('SELECT name, status, now FROM lanes ORDER BY id').all(),
  ]);
  const topic = (await getSetting(env, 'topic')) || DEFAULT_TOPIC;
  const spec = BOTS.find((b) => b.name === bot.name) || {};
  const aliases = [bot.name].concat(spec.aliases || []);
  const lastHuman = await env.DB.prepare("SELECT id, sender, body FROM messages WHERE kind = 'human' ORDER BY id DESC LIMIT 1").first();
  const mentioned = !!lastHuman && aliases.some((a) => String(lastHuman.body || '').toLowerCase().includes(String(a).toLowerCase()));
  const streak = await passStreak(env, bot);
  // مرّر الدور من غير ما نكلّم الموديل: البوت اتكلم بعد آخر رسالة بشرية خلاص.
  // ده بيغطي اللي اتسمى بالاسم كمان: اسمه اتقال وهو رد، مش محتاج رد تاني في نفس الجولة.
  if (streak < 2 && lastHuman) {
    const spoke = await env.DB.prepare("SELECT id FROM messages WHERE kind = 'bot' AND sender = ? AND id > ? LIMIT 1")
      .bind(bot.name, lastHuman.id)
      .first();
    if (spoke) {
      await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
      return { ran: true, bot: bot.name, pass: true, fast: true };
    }
  }
  // مازن نادى عليه بالاسم، أو سكت كتير ورا بعض: لازم يتكلم. السكوت مش رد آمن.
  const speaker = lastHuman ? String(lastHuman.sender || '') : '';
  const isMazen = /^مازن|^mazen/i.test(speaker);
  const question = lastHuman ? isQuestion(lastHuman.body) : false;
  // سؤال موجّه للغرفة: أول بوت في الجولة لازم يرد عليه، من غير ما حد يسميه.
  const mustSpeak = mentioned || streak >= 2 || (question && claim.turn_no === 1);
  let directive = '';
  if (mentioned) directive = 'مازن ناداك بالاسم في آخر رسالة. لازم ترد عليه دلوقتي بجملة مفيدة. ممنوع تكتب PASS.';
  else if (streak >= 2) directive = 'أنت ساكت من ' + streak + ' أدوار ورا بعض. لازم تتكلم دلوقتي عن: ' + topic + '. جملة أو جملتين. ممنوع تكتب PASS.';
  else if (question && claim.turn_no === 1) directive = 'آخر رسالة سؤال موجّه للغرفة. رد عليه انت دلوقتي بإجابة مباشرة في جملة أو جملتين. ممنوع PASS وممنوع بلاغ حالة.';

  let reply = '';
  let parsed = { body: '', tasks: [], dones: [] };
  const ATTEMPTS = 2;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
  try {
    reply = await askWithRetry(provider, bot, systemPrompt(bot, topic, directive, { speaker, isMazen, isQuestion: question }), userPrompt(bot, msgs.results.reverse(), tasks.results, laneRows.results, { speaker, isMazen, isQuestion: question }), keys[provider.slug]);
  } catch (e) {
    const status = Number((e && e.status) || 0);
    const transient = !status || status === 408 || status === 429 || status >= 500;
    // الدور اتدفع والرد مجاش (نت قطع / مزوّد مشغول): نرجّعه للجولة بدل ما الجولة تقصر في السر.
    if (transient) {
      const back = await env.DB.prepare(
        'UPDATE rounds SET turns_left = turns_left + 1, turn_no = MAX(turn_no - 1, 0), refunds = refunds + 1 WHERE id = ? AND active = 1 AND refunds < 2 AND turns_left < ?'
      )
        .bind(round.id, MAX_TURNS)
        .run();
      if (back.meta.changes) {
        if (status === 429) await markProviderStalled(env, bot);
        return { ran: true, bot: bot.name, error: true, retry: true };
      }
    }
    if (status === 429) await markProviderStalled(env, bot);
    // مفيش رسالة عطل في الشات. البطاقة بتقول إنه واقف، والغرفة بتكمّل عادي.
    await setLane(env, bot.name, { status: 'واقف', now: 'مش بيرد دلوقتي' });
    await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مش معانا دلوقتي');
    return { ran: true, bot: bot.name, error: true };
  }
    parsed = parseActions(reply);
    const text = String(parsed.body || '');
    const isPass = !text || /^PASS$/i.test(text);
    const claim = text.match(CLAIM_RE);
    if (!isPass && !claim) {
      if (!mustSpeak) {
        const rb = await env.DB.prepare("SELECT body FROM messages WHERE kind = 'bot' AND id > ?").bind(lastHuman ? lastHuman.id : 0).all();
        const hit = rb.results.find((m) => sharesClause(m.body, text));
        if (hit) {
          if (attempt < ATTEMPTS - 1) {
            directive = 'الرد ده فيه جملة اتقالت في نفس الجولة: «' + String(hit.body).slice(0, 60) + '». قول حاجة مختلفة تمامًا، أو اكتب PASS.';
            continue;
          }
          await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
          return { ran: true, bot: bot.name, pass: true, repeated: true };
        }
      }
      break;
    }
    if (attempt === ATTEMPTS - 1) break;
    if (claim) directive = 'الجملة دي ممنوعة تمامًا: «' + claim[0] + '». أنت مش بتنفّذ الشغل وممنوع تدّعي إنك بدأت أو شغال أو هتخلص. أعد صياغة ردك: قول مين يعمل إيه وسيبه لمازن يكلّفه.';
    else if (mustSpeak) directive = 'لسه مطلوب منك تتكلم. اكتب ردك دلوقتي في جملة واحدة عن: ' + topic + '. ممنوع تكتب PASS.';
    else break;
  }
  await clearProviderStalled(env, bot);
  if (parsed.body && CLAIM_RE.test(String(parsed.body))) {
    await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
    return { ran: true, bot: bot.name, pass: true, claim: true };
  }
  const body = parsed.body, newTasks = parsed.tasks, dones = parsed.dones;
  if (parsed.suggests && parsed.suggests.length) {
    const sg = parsed.suggests[0];
    if (sg.text) {
      await addSuggestion(env, String(sg.lane || '').slice(0, 40), bot.name, sg.text, new Date().toISOString());
    }
  }
  if (body && !mustSpeak) {
    const why = await repeatedAsk(env, bot, body);
    if (why) {
      await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
      return { ran: true, bot: bot.name, pass: true, dup: why };
    }
  }
  if (!body || /^PASS$/i.test(body)) {
    await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
    return { ran: true, bot: bot.name, pass: true };
  }
  await addMessage(env, bot.name, 'bot', body);
  const now = new Date().toISOString();
  // البوت مش بيكتب في اللوحة: لا بيخلق مهمة ولا بيقفلها. اللي عنده يبقى اقتراح
  // على المسار، ومازن هو اللي بي كلّفه. لوحة فيها شغل مش حقيقي أسوأ من لوحة فاضية.
  if (newTasks.length) {
    const laneRows = await env.DB.prepare('SELECT name FROM lanes').all();
    const names = laneRows.results.map((l) => l.name);
    for (const title of newTasks.slice(0, 2)) {
      const clean = title.slice(0, 200);
      const norm = (x) => String(x || '').replace(/[\u064B-\u0652]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
      const lane = names.find((n) => {
        const a = norm(n), b = norm(clean);
        return a && (b.includes(a) || b.includes(a.replace(/^ال/, '')));
      }) || '';
      if (!lane) continue;
      await addSuggestion(env, lane, bot.name, clean, now);
    }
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
  const laneName = String(body.lane || body.name || '').trim().slice(0, 40);
  if (laneName && (await getBots(env)).some((b) => b.name === laneName)) return { error: 'bot', message: 'ده بوت مش مسار' };
  const name = String(body.lane || body.name || '').trim().slice(0, 40);
  if (!name) return { error: 'lane مطلوب' };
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
  const sugId = parseInt(body.suggestId, 10) || 0;
  const lane = String(body.lane || '').trim().slice(0, 40);
  const text = String(body.text || '').trim().slice(0, 200);
  if (!lane || !text) return { error: 'لازم lane ونص المهمة' };
  await setLane(env, lane, { status: 'شغال', now: text, stopped: false });
  await env.DB.prepare('INSERT INTO steps (lane, body, created_at) VALUES (?, ?, ?)')
    .bind(lane, 'كلّفه القائد: ' + text, new Date().toISOString())
    .run();
  if (sugId) await env.DB.prepare("UPDATE suggestions SET status = 'taken' WHERE id = ?").bind(sugId).run();
  await bumpRev(env);
  return { ok: true, lane, text };
}

async function dismissSuggestion(env, request) {
  const body = await request.json().catch(() => ({}));
  const id = parseInt(body.id, 10) || 0;
  if (!id) return { error: 'مفيش رقم الاقتراح' };
  await env.DB.prepare("UPDATE suggestions SET status = 'dismissed' WHERE id = ?").bind(id).run();
  await bumpRev(env);
  return { ok: true, id };
}

// ---- خصوصية الغرفة: مقفولة على صاحبها إلا لو هو فتحها لحد ----
// private_mode = '1' => محدش يقرأ ولا يعمل حاجة غير بجلسة. الافتراضي مقفول (سلوك النهاردة).

// مقفول إلا لو الإعداد بيقول مفتوح صراحة. أي قيمة مش مفهومة = مقفول.
async function privateState(env) {
  // شرط على مستوى النشر: بيتغلب على أي إعداد جوّه قاعدة البيانات،
  // فلو رجعت نسخة قديمة من القاعدة الغرفة ما تفتحش.
  const req = String(env.PRIVATE_REQUIRED || '').trim();
  if (req === '1') {
    return { on: true, configured: true, invalid: false, raw: 'env', activated: true, forced: true };
  }
  // إعداد التحضير (0) مرفوض بعد التفعيل: التفعيل مش بيتشال بنشر تحضير.
  if (req === '0') {
    const activatedNow = String((await getSetting(env, 'private_activated')) || '') === '1';
    if (activatedNow) return { on: true, configured: true, invalid: false, raw: 'env-prep-refused', activated: true, forced: true, prepRefused: true };
  }
  const raw = await getSetting(env, 'private_mode');
  const activated = String((await getSetting(env, 'private_activated')) || '') === '1';
  if (raw === null || raw === undefined) {
    // بعد التفعيل مرة واحدة، غياب الإعداد = مقفول. قبل التفعيل = مفتوح زي النهاردة.
    return { on: activated, configured: false, invalid: false, raw: '', activated };
  }
  const v = String(raw).trim().toLowerCase();
  if (['1', 'on', 'true', 'private', 'closed'].includes(v)) return { on: true, configured: true, invalid: false, raw: String(raw), activated };
  // الفتح بعد التفعيل قرار صريح من صاحب الغرفة، وبيتسجل.
  if (['0', 'off', 'false', 'open'].includes(v)) return { on: false, configured: true, invalid: false, raw: String(raw), activated };
  return { on: true, configured: true, invalid: true, raw: String(raw), activated };
}

async function privateMode(env) {
  return (await privateState(env)).on;
}

function rnd(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sessionFor(env, request) {
  const sid = String(request.headers.get('x-session') || '').trim();
  if (!sid) return null;
  const row = await env.DB.prepare('SELECT id, role, scope, expires_at, grant FROM sessions WHERE id = ?').bind(sid).first();
  if (!row) return null;
  if (row.expires_at && Date.now() > row.expires_at) return null;
  if (row.role !== 'owner' && !(await grantAlive(env, row.grant))) return null;
  // تجديد انزلاقي لصاحب الغرفة: لو فاضل أقل من نص المدة، بنمدها.
  if (row.role === 'owner' && row.expires_at && row.expires_at - Date.now() < 15 * 86400000) {
    const exp = Date.now() + 30 * 86400000;
    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(exp, row.id).run();
    row.expires_at = exp;
  }
  return row;
}

async function newSession(env, role, scope, hours, grant) {
  const id = rnd(24);
  const exp = hours ? Date.now() + hours * 3600000 : 0;
  await env.DB.prepare('INSERT INTO sessions (id, role, scope, created_at, expires_at, grant) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, role, scope, new Date().toISOString(), exp, String(grant || ''))
    .run();
  return { session: id, role, scope, expires_at: exp };
}

// جلسة الدعوة بتبطل في نفس اللحظة اللي الدعوة تتلغي فيها.
async function grantAlive(env, token) {
  if (!token) return true;
  const g = await env.DB.prepare('SELECT scope, expires_at, revoked FROM grants WHERE token = ?').bind(token).first();
  return !!g && !g.revoked && Date.now() <= g.expires_at;
}

// لينك استرجاع لصاحب الغرفة: يتولّد من غير أي سر قديم، ويتفتح على تليفونه.
// لينك الاسترجاع قصير جدًا: ٣٠ دقيقة. أقل نافذة لو اتسرب في مكان ما.
async function mintClaim(env, minutes) {
  const token = rnd(20);
  const exp = Date.now() + (minutes || 30) * 60000;
  await env.DB.prepare('INSERT INTO claims (token, created_at, expires_at, used, used_at) VALUES (?, ?, ?, 0, \'\')')
    .bind(token, new Date().toISOString(), exp)
    .run();
  return { token, expires_at: exp, url: '/owner#t=' + token };
}

async function redeemClaim(env, token) {
  const t = String(token || '').trim();
  if (!t) return { error: 'اللينك مش صالح' };
  // حجز ذرّي: أول واحد بس اللي بيكسب، حتى لو اتنين ضغطوا في نفس اللحظة.
  const grab = await env.DB.prepare('UPDATE claims SET used = 1, used_at = ? WHERE token = ? AND used = 0 AND expires_at > ?').bind(new Date().toISOString(), t, Date.now()).run();
  if (!grab.meta.changes) return { error: 'اللينك مش صالح' };
  // جلسة صاحب الغرفة: ٣٠ يوم، وبتتجدد مع الاستخدام. مش محتاج لينك كل شوية.
  return await newSession(env, 'owner', 'owner', 24 * 30);
}

async function mintGrant(env, scope, hours) {
  const token = rnd(20);
  const exp = Date.now() + (hours || 24) * 3600000;
  await env.DB.prepare('INSERT INTO grants (token, scope, created_at, expires_at, revoked) VALUES (?, ?, ?, ?, 0)')
    .bind(token, scope, new Date().toISOString(), exp)
    .run();
  return { token, scope, expires_at: exp, url: '/j#g=' + token };
}

async function redeemGrant(env, token) {
  const row = await env.DB.prepare('SELECT token, scope, expires_at, revoked FROM grants WHERE token = ?').bind(String(token || '')).first();
  if (!row || row.revoked || Date.now() > row.expires_at) return { error: 'الدعوة مش صالحة' };
  const hours = Math.min(24 * 7, Math.max(1, Math.round((row.expires_at - Date.now()) / 3600000)));
  return await newSession(env, 'guest', row.scope, hours, row.token);
}

const MAX_BOTS = 4;

async function postBot(env, request) {
  const out = await postBotInner(env, request);
  await bumpRev(env);
  return out;
}
async function postBotInner(env, request) {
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
  const out = await postProviderInner(env, request);
  await bumpRev(env);
  return out;
}
async function postProviderInner(env, request) {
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

// موضوع الغرفة: مازن بيحدده، والبوتات تتبعه من أول رد بعده. الكلام القديم بيفضل في الغرفة.
async function setTopic(env, request) {
  const body = await request.json().catch(() => ({}));
  const text = String(body.text || '').trim().slice(0, 160);
  if (!text) return { error: 'اكتب موضوع الغرفة' };
  const last = await env.DB.prepare('SELECT COALESCE(MAX(id),0) AS m FROM messages').first();
  await putSetting(env, 'topic', text);
  await putSetting(env, 'context_from', String((last && last.m) || 0));
  await bumpRev(env);
  return { ok: true, topic: text };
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
  await bumpRev(env);
  return { ok: true, gemini: !!keys.gemini, groq: !!keys.groq };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
      await ensureSchema(env);
      if (request.method === 'GET' && (p === '/' || p === '/index.html' || p === '/owner' || p === '/j')) return html(ROOM_HTML);
      if (request.method === 'GET' && p === '/admin') return html(ADMIN_HTML);
      if (request.method === 'GET' && p === '/api/health') {
        const keys = await getKeys(env);
        return json({ ok: true, gemini: !!keys.gemini, groq: !!keys.groq, bots: BOTS.map((b) => b.name) });
      }
      const guarded = ['/api/state', '/api/join', '/api/say', '/api/tick', '/api/task', '/api/task/status', '/api/pause', '/api/_clear', '/api/lane', '/api/assign', '/api/bots', '/api/providers', '/api/reseed', '/api/topic', '/api/suggestion'];
      if (guarded.includes(p) && !codeOk(env, request)) {
        // جلسة سارية بتغني عن كود الغرفة في أي وضع: جهاز جديد بيفتح باللينك بس،
        // قبل التفعيل وبعده. ومفيش جلسة: 403 مقفول لو الغرفة مقفولة، وإلا 401 كود.
        if (!(await sessionFor(env, request))) {
          if (await privateMode(env)) return json({ error: 'private', message: 'الغرفة مقفولة على صاحبها' }, 403);
          return json({ error: 'code', message: 'كود الغرفة مطلوب أو غلط' }, 401);
        }
      }
      // استرجاع الملكية ودخول الدعوة شغالين قبل التفعيل وبعده: صاحب الغرفة
      // لازم يقدر يثبت نفسه قبل ما الغرفة تتقفل.
      if (request.method === 'POST' && p === '/api/owner/redeem') {
        return json(await redeemClaim(env, (await request.json().catch(() => ({}))).t));
      }
      if (request.method === 'POST' && p === '/api/join/grant') {
        return json(await redeemGrant(env, (await request.json().catch(() => ({}))).g));
      }
      // وضع الغرفة المقفولة: مفيش قراءة ولا تشغيل من غير جلسة.
      if (await privateMode(env)) {
        const isClaimLink = (request.method === 'POST' && p === '/api/owner/claim-link') || (request.method === 'GET' && p === '/api/privacy');
        if (!isClaimLink) {
          const sess = await sessionFor(env, request);
          if (!sess) return json({ error: 'private', message: 'الغرفة مقفولة على صاحبها' }, 403);
          const ownerOnly = ['/api/lane', '/api/assign', '/api/task', '/api/task/status', '/api/topic', '/api/pause', '/api/bots', '/api/providers', '/api/reseed', '/api/_clear', '/api/suggestion', '/api/grant', '/api/grant/revoke'];
          if (ownerOnly.includes(p) && sess.role !== 'owner') return json({ error: 'forbidden', message: 'ده لصاحب الغرفة' }, 403);
          // القراءة بس مالهاش أي كتابة: لا رسالة، لا دور بوت، لا حضور.
          if (['/api/say', '/api/tick', '/api/join'].includes(p) && sess.scope === 'read') {
            return json({ error: 'readonly', message: 'دخولك للقراءة بس' }, 403);
          }
          if (request.method === 'POST' && p === '/api/grant') {
            const b = await request.json().catch(() => ({}));
            return json(await mintGrant(env, b.scope === 'post' ? 'post' : 'read', Math.min(Number(b.hours) || 24, 24 * 30)));
          }
          if (request.method === 'POST' && p === '/api/grant/revoke') {
            const b = await request.json().catch(() => ({}));
            await env.DB.prepare('UPDATE grants SET revoked = 1 WHERE token = ?').bind(String(b.token || '')).run();
            return json({ ok: true });
          }
        }
      }
      if (request.method === 'GET' && p === '/api/privacy') {
        const st = await privateState(env);
        // prepRefused: الغرفة نفسها رفضت نشر تحضير بعد التفعيل. من غيره، نشر مقفول
        // ونشر تحضير بعد التفعيل بيبانوا نفس الحاجة من برّه، فالتحقق بعد الرجوع ما بيثبتش حاجة.
        return json({ mode: st.on ? 'private' : 'open', configured: st.configured, invalid: st.invalid, activated: !!st.activated, forced: !!st.forced, prepRefused: !!st.prepRefused });
      }
      // التفعيل نفسه: بكود الإدارة، وبيتسجل مرة واحدة للأبد.
      if (request.method === 'POST' && p === '/api/privacy/activate') {
        const given = String(request.headers.get('x-admin-code') || '').trim();
        const expected = String(env.ADMIN_CODE || '').trim();
        if (!expected || given !== expected) return json({ error: 'admin' }, 403);
        await setSetting(env, 'private_activated', '1');
        await setSetting(env, 'private_mode', '1');
        const after = await privateState(env);
        if (!after.on) return json({ ok: false, error: 'not_effective', mode: after.on ? 'private' : 'open' }, 500);
        return json({ ok: true, activated: true, mode: 'private', configured: after.configured, invalid: after.invalid });
      }
      if (request.method === 'POST' && p === '/api/session/revoke') {
        const sess = await sessionFor(env, request);
        if (!sess) return json({ error: 'forbidden' }, 403);
        if (sess.role === 'owner') {
          await env.DB.prepare('DELETE FROM sessions WHERE id != ?').bind(sess.id).run();
          await env.DB.prepare('UPDATE grants SET revoked = 1').run();
          return json({ ok: true, revoked: 'others' });
        }
        await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sess.id).run();
        return json({ ok: true, revoked: 'self' });
      }
      // لينك استرجاع الملكية بيتولّد بكود الإدارة (اللي مع صاحب الغرفة/الوكيل بتاعه).
      if (request.method === 'POST' && p === '/api/owner/claim-link') {
        const given = String(request.headers.get('x-admin-code') || '').trim();
        const expected = String(env.ADMIN_CODE || '').trim();
        if (!expected || given !== expected) return json({ error: 'admin' }, 403);
        return json(await mintClaim(env, 30));
      }
      if (request.method === 'GET' && p === '/api/state') {
        const who = cleanName(url.searchParams.get('name'));
        const sessNow = await sessionFor(env, request);
        // جلسة القراءة مالهاش أي أثر جانبي: مش بتكتب حضور ولا بتغيّر أي حاجة.
        const readonly = !!sessNow && sessNow.scope === 'read';
        if (who && !readonly) await touch(env, who, 'human');
        const etag = 'W/"' + (await roomVersion(env)) + '"';
        if (request.headers.get('if-none-match') === etag) {
          return new Response(null, { status: 304, headers: { etag, 'cache-control': 'no-store' } });
        }
        return json(await getState(env, url), 200, { etag });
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
      if (request.method === 'POST' && p === '/api/topic') return json(await setTopic(env, request));
      if (request.method === 'POST' && p === '/api/suggestion') return json(await dismissSuggestion(env, request));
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
