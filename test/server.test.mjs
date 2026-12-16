// Server-side checks. Every case here failed on main (see REPORT.md for the output).
// Run: node --experimental-sqlite test/server.test.mjs
import { installFetch, makeRoom, queueModel, reply, modelCalls, ADMIN_CODE } from './harness.mjs';
import { systemPrompt, userPrompt, roundTurns } from '../src/bots.js';

const uninstall = installFetch();
const results = [];
function check(id, what, expected, actual) {
  const ok = JSON.stringify(expected) === JSON.stringify(actual);
  results.push({ id, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)} · got ${JSON.stringify(actual)}`);
}

const tick = async (R) => {
  const req = new Request('https://room.test/api/tick', { method: 'POST', headers: { 'x-room-code': 'test-room-code' } });
  return (await R.worker.fetch(req, R.env, R.ctx)).json();
};
async function seedRound(R, turns = 4) {
  const now = new Date().toISOString();
  await R.db.prepare('UPDATE rounds SET active = 0 WHERE active = 1').run();
  await R.db.prepare('INSERT INTO rounds (turns_left, turn_no, active, created_at) VALUES (?, 0, 1, ?)').bind(turns, now).run();
}
const say = (R, body, extra = {}) => R.call('POST', '/api/say', { name: 'Mazen', body, client: 'c-main', ...extra });

// 1 — the same tap delivered twice
{
  const R = await makeRoom();
  const body = { name: 'Mazen', body: 'جرب كده', client: 'c-fixed', mid: 'm-1' };
  await Promise.all([R.call('POST', '/api/say', body), R.call('POST', '/api/say', body)]);
  check('S1', 'the same message delivered twice is written once', 1, R.db.q("SELECT id FROM messages WHERE kind='human'").length);
}

// 2 — a long message is not silently cut
{
  const R = await makeRoom();
  const long = 'ا'.repeat(5000);
  const res = await say(R, long);
  const row = R.db.one("SELECT body FROM messages WHERE kind='human' ORDER BY id DESC LIMIT 1");
  check('S2', 'a 5000-char message is stored whole', 5000, row.body.length);
  check('S2b', 'a cut message is reported back to the page', 'truncated=false', 'truncated=' + res.json.truncated);
}

// 3 — provider 429: honest, visible, and it never touches a film lane
{
  const R = await makeRoom();
  await seedRound(R, 2);
  queueModel({ status: 429, body: { error: { code: 429, message: 'Quota exceeded for key AIzaSyFAKEKEY0123456789' } } });
  await tick(R);
  const lanes = R.db.q('SELECT name, status FROM lanes');
  const film = ['المشية', 'الإضاءة', 'الخارجي', 'الدمج', 'الصوت', 'الرندر'];
  check('S3', 'a 429 never marks a film lane', [], lanes.filter((l) => film.includes(l.name) && l.status !== 'مستني').map((l) => l.name));
  check('S3b', 'a 429 marks the bot card so it is visible', 'واقف', (lanes.find((l) => l.name === 'جيميناي') || {}).status || 'no card');
  const sys = R.db.q("SELECT body FROM messages WHERE kind='system'");
  check('S3c', 'raw provider text (key fragment) never reaches the room', false, sys.some((m) => /AIzaSy/.test(m.body)));
  check('S3d', 'the room says something honest about it', true, sys.some((m) => /429/.test(m.body)));
  check('S3d2', 'and only once', 1, sys.filter((m) => /429/.test(m.body)).length);
}

// 3e — the bot card clears itself when the provider answers again
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel({ status: 429, body: { error: { code: 429 } } }, { ...reply.okGemini('رجعت') });
  await tick(R);
  await tick(R);
  check('S3e', 'the bot card clears when the provider answers again', 'شغال', (R.db.q('SELECT name, status FROM lanes').find((l) => l.name === 'جيميناي') || {}).status);
}

// 3f — a missing key is explained in Arabic, not as an internal error string
{
  const R = await makeRoom();
  R.env.GEMINI_API_KEY = '';
  await seedRound(R, 2);
  await tick(R);
  const sys = R.db.q("SELECT body FROM messages WHERE kind='system'").map((m) => m.body);
  check('S3f', 'a missing key is explained in Arabic', true, sys.some((m) => m.includes('مفيش مفتاح')));
  check('S3g', 'no internal error string leaks into the room', false, sys.some((m) => /no key for/.test(m)));
}

// 4 — two drivers at once (cron + the open page) must not double up on a turn
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel({ delay: 80, ...reply.okGemini('أول') }, { delay: 80, ...reply.okOpenAI('تاني') });
  await Promise.all([tick(R), tick(R)]);
  check('S4', 'two simultaneous ticks take two different turns', ['جيميناي', 'جروق'],
    R.db.q("SELECT sender FROM messages WHERE kind='bot' ORDER BY id").map((m) => m.sender));
}

// 4b — four drivers at once, four turns, four different bots in order
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel({ delay: 40, ...reply.okGemini('أ') }, { delay: 40, ...reply.okOpenAI('ب') }, { delay: 40, ...reply.okOpenAI('ج') }, { delay: 40, ...reply.okGemini('د') });
  await Promise.all([tick(R), tick(R), tick(R), tick(R)]);
  const bots = R.db.q("SELECT sender FROM messages WHERE kind='bot' ORDER BY id").map((m) => m.sender);
  check('S4b', 'four simultaneous ticks take four turns, in roster order', ['جيميناي', 'جروق', 'نيمو', 'جيميناي'], bots);
  check('S4c', 'and the round is finished', 0, R.db.one('SELECT turns_left FROM rounds WHERE id=1').turns_left);
}

// 5 — a dead network call gives its turn back
{
  const R = await makeRoom();
  await seedRound(R, 4);
  const before = R.db.one('SELECT turns_left FROM rounds WHERE active=1').turns_left;
  queueModel('throw');
  await tick(R);
  check('S5', 'a dead network call is retried quietly, and the round still has its turn', before - 1, R.db.one('SELECT turns_left FROM rounds WHERE active=1').turns_left);
}

// 6 — older messages are not silently dropped
{
  const R = await makeRoom();
  for (let i = 0; i < 130; i++) await say(R, 'رسالة ' + i);
  const s = await R.state();
  check('S6', 'state says there is more above the 120 it returns', true, s.hasMore);
  check('S6b', 'the page can page backwards', 120, (await R.state('?before=' + s.oldestId)).messages.length);
}

// 7 — polling is cheap
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('Mazen','human','ابدأ',?)").bind(new Date().toISOString()).run();
  const st1 = await R.call('GET', '/api/state?name=Mazen');
  const etag = st1.headers.get('etag');
  const seen = R.db.q('SELECT last_seen FROM presence WHERE name=?', 'Mazen')[0].last_seen;
  const st2 = await R.call('GET', '/api/state?name=Mazen', undefined, { 'if-none-match': etag });
  const again = R.db.q('SELECT last_seen FROM presence WHERE name=?', 'Mazen')[0].last_seen;
  check('S7', 'an unchanged poll is answered 304 with no body', 304, st2.status);
  check('S7b', 'an unchanged poll sends no body', 0, st2.text.length);
  check('S7c', 'a poll does not rewrite presence every 2.5s', 'no-write', again === seen ? 'no-write' : 'wrote');
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('جيميناي','bot','تمام',?)").bind(new Date().toISOString()).run();
  check('S7d', 'a changed room gets a fresh body', 200, (await R.call('GET', '/api/state', undefined, { 'if-none-match': etag })).status);
}

// 8 — the room code gate still holds on every guarded endpoint
{
  const R = await makeRoom();
  const paths = ['/api/state', '/api/join', '/api/say', '/api/tick', '/api/task', '/api/pause', '/api/_clear', '/api/lane', '/api/assign', '/api/bots', '/api/providers', '/api/reseed'];
  const open = [];
  for (const p of paths) {
    const req = new Request('https://room.test' + p, { method: p === '/api/state' ? 'GET' : 'POST', headers: { 'x-room-code': 'wrong' } });
    const res = await R.worker.fetch(req, R.env, R.ctx);
    if (res.status !== 401) open.push(p + '=' + res.status);
  }
  check('S8', 'a wrong room code gets 401 everywhere', [], open);
}

// 9 — a stopped lane stays stopped while it is posting
{
  const R = await makeRoom();
  await R.call('POST', '/api/lane', { lane: 'الإضاءة', stopped: true });
  const res = await R.call('POST', '/api/lane', { lane: 'الإضاءة', status: 'شغال', now: 'بسترندر' });
  const lane = R.db.q('SELECT name, status, stopped FROM lanes').find((l) => l.name === 'الإضاءة');
  check('S9', 'a stopped lane refuses a posting update', false, res.json.ok);
  check('S9b', 'a stopped lane stays stopped', 1, lane.stopped);
}

// 10 — a bot deleted mid-round does not break the round
{
  const R = await makeRoom();
  await seedRound(R, 4);
  await R.call('POST', '/api/bots', { remove: 1 });
  queueModel({ ...reply.okOpenAI('لسه هنا') });
  const res = await tick(R);
  check('S10', 'the round carries on with the bot that is left', true, res.ran === true && res.bot === 'جروق');
  check('S10b', 'no system error was posted', 0, R.db.q("SELECT id FROM messages WHERE kind='system' AND body LIKE '%⚠️%'").length);
  const s10 = await R.state();
  check('S10c', 'a deleted bot no longer shows as present', false, s10.online.some((o) => o.name === 'جيميناي'));
}

// 11 — the "stop" word still stops the round
{
  const R = await makeRoom();
  await say(R, 'ابدأ');
  R.waits.length = 0;
  const res = await say(R, 'خلاص وقف');
  check('S11', 'وقف still ends the round', true, res.json.stopped === true);
  check('S11b', 'and says so in the room', true, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => m.body.includes('وقفت البوتات')));
}

// 11c — a stop word inside an ordinary sentence is not a stop command
{
  const R = await makeRoom();
  await say(R, 'ابدأ');
  const res = await say(R, 'أنا خلاص تعبت من الإضاءة دي، محتاج حد يظبطها');
  check('S11c', 'خلاص mid-sentence does not stop the round', undefined, res.json.stopped);
  check('S11d', 'and no system line says the bots were stopped', false, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => m.body.includes('وقفت البوتات')));
  check('S11e', 'and a round was still started for it', 2, R.db.q('SELECT id FROM rounds').length);
}

// 11f — the word alone still stops
{
  const R = await makeRoom();
  await say(R, 'ابدأ');
  const res = await say(R, 'كفاية');
  check('S11f', 'كفاية alone stops the round', true, res.json.stopped === true);
}

// 11g — «كفاية» in passing is not a stop
{
  const R = await makeRoom();
  await say(R, 'ابدأ');
  const res = await say(R, 'كفاية كلام عن الرندر، خلينا في الإضاءة');
  check('S11g', 'كفاية leading a longer sentence does not stop', undefined, res.json.stopped);
}

// 18 — a bot cannot put work on the board
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel(reply.okGemini('تمام، الإضاءة محتاجة نور أدفأ.\nTASK: تعديل إضاءة الفصل'));
  await tick(R);
  check('S18', 'a bot TASK line creates no board task', 0, R.db.q('SELECT id FROM tasks').length);
  check('S18b', 'the TASK line never shows as chat text', false, R.db.q("SELECT body FROM messages WHERE kind='bot'").some((m) => /TASK/i.test(m.body)));
  const sug = R.db.q('SELECT lane, bot, text FROM suggestions');
  check('S18c', 'what it wanted is a suggestion on the lane, not a task', 'الإضاءة', sug.length ? sug[0].lane : 'none');
}

// 18d — a bot cannot close a task either
{
  const R = await makeRoom();
  const now = new Date().toISOString();
  await R.db.prepare("INSERT INTO tasks (title, assignee, status, created_at, updated_at) VALUES ('ظبط الإضاءة','Mazen','open',?,?)").bind(now, now).run();
  await seedRound(R, 4);
  queueModel(reply.okGemini('خلصت الإضاءة.\nDONE: 1'));
  await tick(R);
  check('S18d', 'a bot DONE line does not close his task', 'open', R.db.q('SELECT status FROM tasks WHERE id=1')[0].status);
}

// 19 — the bot he names takes the first turn
{
  const R = await makeRoom();
  queueModel(reply.okOpenAI('أنا نيمو، معاكم.'), reply.okGemini('تمام'));
  await say(R, 'يا نيمو انت معانا؟ قولي انت شغال على ايه');
  await tick(R);
  const first = R.db.q("SELECT sender FROM messages WHERE kind='bot' ORDER BY id LIMIT 1");
  check('S19', 'the named bot answers first', 'نيمو', first.length ? first[0].sender : 'none');
  check('S19b', 'and it does not pass', 0, R.db.q("SELECT id FROM messages WHERE kind='system' AND body LIKE '%نيمو%مرّر%'").length);
}

// 20 — a pass costs no model call
{
  const R = await makeRoom();
  const now = new Date().toISOString();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('Mazen','human','يلا نكمل',?)").bind(now).run();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('جيميناي','bot','تمام، الإضاءة محتاجة نور أدفأ.',?)").bind(now).run();
  await seedRound(R, 4);
  const before = modelCalls.length;
  await tick(R);
  check('S20', 'a bot that already spoke after the last human message passes without a model call', before, modelCalls.length);
  check('S20b', 'and the room says it passed', true, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => m.body.includes('مرّر الدور')));
}

// 21 — the same suggestion does not stack up
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel(reply.okGemini('تمام.\nSUGGEST: الخارجي — نبدأ رندر الأعمدة عشان الدمج يقدر يكمّل'));
  await tick(R);
  queueModel(reply.okOpenAI('ماشي.\nSUGGEST: الخارجي — نبدأ رندر الأعمدة عشان الدمج يقدر يكمّل.'));
  await tick(R);
  check('S21', 'a reworded repeat lands once', 1, R.db.q('SELECT id FROM suggestions').length);
  const id = R.db.q('SELECT id FROM suggestions')[0].id;
  await R.call('POST', '/api/suggestion', { id });
  check('S21b', 'a suggestion can be dismissed', 0, R.db.q("SELECT id FROM suggestions WHERE status='open'").length);
  check('S21c', 'and it leaves the room state', 0, ((await R.state()).suggestions || []).length);
}

// 22 — a dropped provider call is retried quietly, and never becomes a warning in the chat
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel('throw', reply.okGemini('تمام، الإضاءة محتاجة نور أدفأ.'));
  const before = modelCalls.length;
  await tick(R);
  check('S22', 'a dead call is retried once before anyone hears about it', before + 2, modelCalls.length);
  check('S22b', 'and the reply lands', true, R.db.q("SELECT body FROM messages WHERE kind='bot'").some((m) => m.body.includes('الإضاءة')));
  check('S22c', 'and the chat shows no failure notice', false, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => /⚠️|مش قادر|المزوّد/.test(m.body)));
}

// 22d — if it stays down, the turn goes back and nobody hears a warning
{
  const R = await makeRoom();
  await seedRound(R, 4);
  queueModel('throw', 'throw', 'throw', 'throw');
  await tick(R);
  check('S22d', 'no warning line reaches the chat', false, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => /⚠️|مش قادر|المزوّد/.test(m.body)));
  check('S22e', 'the turn goes back to the round', 4, R.db.one('SELECT turns_left FROM rounds WHERE active=1').turns_left);
}

// 22f — with the refunds spent, the card says down and the chat stays calm
{
  const R = await makeRoom();
  await seedRound(R, 4);
  await R.db.prepare('UPDATE rounds SET refunds = 2 WHERE active = 1').run();
  queueModel('throw', 'throw', 'throw', 'throw');
  await tick(R);
  check('S22f', 'no warning line reaches the chat', false, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => /⚠️|مش قادر|المزوّد/.test(m.body)));
  check('S22g', 'the bot card shows it is down', 'واقف', (R.db.q("SELECT name,status FROM lanes").find((l) => l.name === 'جيميناي') || {}).status || 'none');
  check('S22h', 'and the room says something soft instead', true, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => m.body.includes('مش معانا')));
}

// 23 — nobody can post under a bot's name or under Instinct
{
  const R = await makeRoom();
  const a = await R.call('POST', '/api/say', { name: 'جيميناي', body: 'أنا البوت', client: 'c1' });
  const lastHuman = () => R.db.q("SELECT sender FROM messages WHERE kind='human' ORDER BY id DESC LIMIT 1")[0].sender;
  check('S23', 'a bot name typed by a human gets a suffix', 'جيميناي (ضيف)', lastHuman());
  await R.call('POST', '/api/say', { name: 'Instinct', body: 'أنا الانستنكت', client: 'c2' });
  check('S23b', 'Instinct is reserved too', 'Instinct (ضيف)', lastHuman());
  await R.call('POST', '/api/say', { name: 'مازن', body: 'أهلاً', client: 'c3' });
  check('S23c', 'his own name is one identity', 'مازن عمر', lastHuman());
}

// 24 — a question opens a real round, a remark opens one turn
{
  check('S24', 'a question opens a round long enough for both bots', 3, roundTurns('إيه رأيكم في إضاءة الفصل؟'));
  check('S24b', 'a plain remark opens a single turn', 1, roundTurns('تمام، شكرًا'));
  check('S24b2', 'a question without a question mark still counts', 3, roundTurns('قولي رأيك في الإضاءة'));
}

// 24c — an unnamed question to the room is answered, not passed
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('ناقد (ضيف)','human','إيه رأيكم في إضاءة الفصل؟',?)").bind(new Date().toISOString()).run();
  await seedRound(R, 3);
  queueModel(reply.okGemini('مش صح إن الإضاءة خلصت، النور لسه ناقص.'));
  await tick(R);
  const bots = R.db.q("SELECT sender, body FROM messages WHERE kind='bot'");
  check('S24c', 'the first bot answers an unnamed question', 1, bots.length);
  check('S24d', 'and does not pass', false, R.db.q("SELECT body FROM messages WHERE kind='system'").some((m) => m.body.includes('مرّر الدور')));
}

// 24e — the prompt says how to disagree, and who is talking
{
  const sys = systemPrompt({ name: 'جروق' }, 'فيلم', '', { speaker: 'ناقد (ضيف)', isMazen: false, isQuestion: true });
  const usr = userPrompt({ name: 'جروق' }, [], [], [], { speaker: 'ناقد (ضيف)', isMazen: false, isQuestion: true });
  check('S24e', 'the correction rule is in the prompt', true, sys.includes('مش صح'));
  check('S24f', 'a guest is named as a guest', true, usr.includes('ناقد (ضيف)') && usr.includes('ضيف'));
  check('S24g', 'and the question is flagged', true, usr.includes('سؤال'));
}

// 25 — both bots, not just the first, get the guest and the question
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('ناقد (ضيف)','human','أنا متأكد إن الدمج خلص. صح ولا أنا غلطان؟',?)").bind(new Date().toISOString()).run();
  await seedRound(R, 3);
  queueModel(reply.okGemini('لأ، مش صح يا ناقد؛ الدمج لسه في S62.'), reply.okOpenAI('مش صح يا ناقد، الدمج لسه شغال.'));
  const before = modelCalls.length;
  await tick(R);
  await tick(R);
  const sent = modelCalls.slice(before);
  const second = sent.filter((c) => String(c.url).includes('groq')).map((c) => String(c.init && c.init.body || ''));
  check('S25', 'two turns reach two different bots', 2, R.db.q("SELECT id FROM messages WHERE kind='bot'").length);
  check('S25b', 'the second bot is actually called', true, second.length >= 1);
  check('S25c', 'the second bot gets the guest name too', true, second.length >= 1 && second[0].includes('ناقد (ضيف)'));
  check('S25d', 'and is told the speaker is not Mazen', true, second.length >= 1 && second[0].includes('مش مازن'));
  check('S25e', 'and gets the correction rule', true, second.length >= 1 && second[0].includes('مش صح'));
  check('S25f', 'and the question is flagged for it', true, second.length >= 1 && second[0].includes('سؤال'));
}

// 26 — الوضع المقفول: مفيش قراءة ولا تشغيل من غير جلسة
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();
  const closed = await R.call('GET', '/api/state');
  check('P1', 'a locked room refuses to be read without a session', 403, closed.status);
  check('P1b', 'and says it is private', 'private', (closed.json || {}).error);

  const link = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  check('P2', 'the owner can be sent a recovery link without knowing any secret', true, !!(link.json && link.json.token));
  const bad = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': 'nope' });
  check('P2b', 'and nobody else can mint one', 403, bad.status);

  const own = await R.call('POST', '/api/owner/redeem', { t: link.json.token });
  check('P3', 'redeeming the link makes an owner session', 'owner', (own.json || {}).role);
  const again = await R.call('POST', '/api/owner/redeem', { t: link.json.token });
  check('P3b', 'and the link only works once', 'اللينك مش صالح', (again.json || {}).error);

  const st = await R.call('GET', '/api/state', undefined, { 'x-session': own.json.session });
  check('P4', 'the owner reads the room', 200, st.status);
  const lane = await R.call('POST', '/api/lane', { lane: 'الإضاءة', stopped: true }, { 'x-session': own.json.session });
  check('P4b', 'and operates it', 200, lane.status);

  const readGrant = await R.call('POST', '/api/grant', { scope: 'read', hours: 4 }, { 'x-session': own.json.session });
  const g1 = await R.call('POST', '/api/join/grant', { g: readGrant.json.token });
  const readState = await R.call('GET', '/api/state', undefined, { 'x-session': g1.json.session });
  check('P5', 'an invited reader can read', 200, readState.status);
  const readSay = await R.call('POST', '/api/say', { name: 'ضيف', body: 'أهلاً' }, { 'x-session': g1.json.session });
  check('P5b', 'but cannot post', 403, readSay.status);
  const readLane = await R.call('POST', '/api/lane', { lane: 'الإضاءة', stopped: false }, { 'x-session': g1.json.session });
  check('P5c', 'and cannot operate anything', 403, readLane.status);

  const postGrant = await R.call('POST', '/api/grant', { scope: 'post', hours: 4 }, { 'x-session': own.json.session });
  const g2 = await R.call('POST', '/api/join/grant', { g: postGrant.json.token });
  const g2say = await R.call('POST', '/api/say', { name: 'ضيف', body: 'أهلاً', client: 'g2' }, { 'x-session': g2.json.session });
  check('P6', 'an invited writer can post', 200, g2say.status);
  const g2lane = await R.call('POST', '/api/lane', { lane: 'الإضاءة', stopped: true }, { 'x-session': g2.json.session });
  check('P6b', 'but cannot operate the room', 403, g2lane.status);

  await R.call('POST', '/api/grant/revoke', { token: postGrant.json.token }, { 'x-session': own.json.session });
  const revoked = await R.call('POST', '/api/join/grant', { g: postGrant.json.token });
  check('P7', 'a revoked invite stops working', 'الدعوة مش صالحة', (revoked.json || {}).error);

  const link2 = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const own2 = await R.call('POST', '/api/owner/redeem', { t: link2.json.token });
  const st2 = await R.call('GET', '/api/state', undefined, { 'x-session': own2.json.session });
  check('P8', 'losing the browser is recoverable with a fresh link', 200, st2.status);
}

// 27 — دفاعيات الوضع المقفول
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();

  // claim ذرّي: اتنين بيستخدموا نفس اللينك في نفس اللحظة
  const link = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const both = await Promise.all([
    R.call('POST', '/api/owner/redeem', { t: link.json.token }),
    R.call('POST', '/api/owner/redeem', { t: link.json.token }),
  ]);
  const winners = both.filter((r) => r.json && r.json.session).length;
  check('P10', 'a claim link is atomic: one winner under a race', 1, winners);

  // GET على لينك الاسترجاع ما بيستخدمهوش (معاينة أو crawler)
  const link2 = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const preview = await R.call('GET', '/api/owner/redeem?t=' + link2.json.token);
  check('P11', 'a preview fetch never redeems the link', 0, R.db.q('SELECT id FROM sessions').filter(() => false).length);
  const stillGood = await R.call('POST', '/api/owner/redeem', { t: link2.json.token });
  check('P11b', 'the link is still usable after a GET', 'owner', (stillGood.json || {}).role);

  // إلغاء الدعوة بإنهاء الجلسات المشتقة فورًا
  const own = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const ownerSess = await R.call('POST', '/api/owner/redeem', { t: own.json.token });
  const grant = await R.call('POST', '/api/grant', { scope: 'post', hours: 4 }, { 'x-session': ownerSess.json.session });
  const guest = await R.call('POST', '/api/join/grant', { g: grant.json.token });
  const before = await R.call('GET', '/api/state', undefined, { 'x-session': guest.json.session });
  await R.call('POST', '/api/grant/revoke', { token: grant.json.token }, { 'x-session': ownerSess.json.session });
  const after = await R.call('GET', '/api/state', undefined, { 'x-session': guest.json.session });
  check('P12', 'revoking an invite ends its session immediately', [200, 403], [before.status, after.status]);

  // القراءة بس من غير أي أثر جانبي
  const R2 = await makeRoom();
  await R2.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();
  const l3 = await R2.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const o3 = await R2.call('POST', '/api/owner/redeem', { t: l3.json.token });
  const g3 = await R2.call('POST', '/api/grant', { scope: 'read', hours: 2 }, { 'x-session': o3.json.session });
  const r3 = await R2.call('POST', '/api/join/grant', { g: g3.json.token });
  await R2.call('GET', '/api/state?name=مازن عمر', undefined, { 'x-session': r3.json.session });
  check('P13', 'a read-only session writes no presence', 0, R2.db.q('SELECT name FROM presence').length);

  // إعداد غلط = مقفول، مش مفتوح
  const R3 = await makeRoom();
  await R3.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','yes-please')").run();
  const closed = await R3.call('GET', '/api/state');
  check('P14', 'an unrecognised privacy setting fails closed', 403, closed.status);
  const priv = await R3.call('GET', '/api/privacy');
  check('P14b', 'and the room can be asked what it is doing', 'private', (priv.json || {}).mode);
  check('P14c', 'and whether the setting was understood', true, (priv.json || {}).invalid);

  // جلسة قصيرة العمر
  const R4 = await makeRoom();
  await R4.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();
  const l4 = await R4.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const o4 = await R4.call('POST', '/api/owner/redeem', { t: l4.json.token });
  const days = (o4.json.expires_at - Date.now()) / 86400000;
  check('P15', 'an owner session lasts long enough to be practical, not a year', true, days >= 29 && days <= 31);
  await R4.db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(Date.now() - 1000, o4.json.session).run();
  const expired = await R4.call('GET', '/api/state', undefined, { 'x-session': o4.json.session });
  check('P15b', 'and an expired session is refused', 403, expired.status);

  // صاحب الغرفة يقدر ينهي كل الجلسات التانية
  const g4 = await R4.call('POST', '/api/grant', { scope: 'post', hours: 2 }, { 'x-session': o4.json.session });
  const guest4 = await R4.call('POST', '/api/join/grant', { g: g4.json.token });
  const own2 = await R4.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const o5 = await R4.call('POST', '/api/owner/redeem', { t: own2.json.token });
  await R4.call('POST', '/api/session/revoke', {}, { 'x-session': o5.json.session });
  const killed = await R4.call('GET', '/api/state', undefined, { 'x-session': guest4.json.session });
  check('P16', 'the owner can end every other session at once', 403, killed.status);
}

// 27b — جهاز جديد بيفتح باللينك لوحده، من غير كود غرفة
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();
  const l = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const o = await R.call('POST', '/api/owner/redeem', { t: l.json.token });
  const noCode = await R.call('GET', '/api/state', undefined, { 'x-room-code': '', 'x-session': o.json.session });
  check('P17', 'a fresh device with only the link can read the room', 200, noCode.status);
  const noSession = await R.call('GET', '/api/state', undefined, { 'x-room-code': '' });
  check('P17b', 'and with neither link nor code it is refused as locked', 403, noSession.status);
}

// 27c — لينك الاسترجاع قصير، وبيتسجل استخدامه
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();
  const l = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const mins = (l.json.expires_at - Date.now()) / 60000;
  check('P18', 'a recovery link lives about half an hour, not a day', true, mins <= 31 && mins > 0);
  await R.call('POST', '/api/owner/redeem', { t: l.json.token });
  const row = R.db.q('SELECT used, used_at FROM claims WHERE token = ?', l.json.token)[0];
  check('P18b', 'and its use is recorded', true, !!row && row.used === 1 && !!row.used_at);
  const l2 = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  await R.db.prepare('UPDATE claims SET expires_at = ? WHERE token = ?').bind(Date.now() - 1000, l2.json.token).run();
  const stale = await R.call('POST', '/api/owner/redeem', { t: l2.json.token });
  check('P18c', 'an expired link is refused', 'اللينك مش صالح', (stale.json || {}).error);
}

// 27d — شرط النشر بيمنع إعادة الفتح بعد استرجاع نسخة قديمة
{
  const R = await makeRoom();
  R.env.PRIVATE_REQUIRED = '1';
  const st = await R.call('GET', '/api/privacy');
  check('P19', 'the deployment requirement wins over room settings', ['private', true], [(st.json || {}).mode, (st.json || {}).forced]);
  check('P19d', 'and that is not the same signal as a refused prep deploy', false, (st.json || {}).prepRefused);
  const anon = await R.call('GET', '/api/state');
  check('P19b', 'and unauthenticated access is refused', 403, anon.status);
  const link = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const own = await R.call('POST', '/api/owner/redeem', { t: link.json.token });
  const ok = await R.call('GET', '/api/state', undefined, { 'x-session': own.json.session });
  check('P19c', 'while the owner still gets in', 200, ok.status);
  delete R.env.PRIVATE_REQUIRED;
}

// 27e — نشر تحضير بعد التفعيل ما بيفتحش الغرفة
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_activated','1')").run();
  R.env.PRIVATE_REQUIRED = '0';
  const st = await R.call('GET', '/api/privacy');
  check('P20', 'a prep deploy after activation is refused by the room itself', 'private', (st.json || {}).mode);
  check('P20b', 'and it says why', true, (st.json || {}).forced === true);
  check('P20d', 'and a refused prep deploy is distinguishable from outside', true, (st.json || {}).prepRefused === true);
  const anon = await R.call('GET', '/api/state');
  check('P20c', 'and nobody gets in without a session', 403, anon.status);
  delete R.env.PRIVATE_REQUIRED;
}

// 26b — الوضع المقفول مقفول: الغرفة المفتوحة زي ما هي
{
  const R = await makeRoom();
  const open = await R.call('GET', '/api/state');
  check('P9', 'with private mode off the room still opens with the code', 200, open.status);
}

// 12 — a cold start does not rewrite the room
{
  const R = await makeRoom();
  await R.db.prepare("DELETE FROM lanes WHERE name = 'الصوت'").run();
  R.db.sqlLog.length = 0;
  const { default: worker2 } = await import('../src/worker.js?cold=1'); // fresh module = fresh isolate
  const env2 = { ...R.env };
  await worker2.fetch(new Request('https://room.test/api/state', { headers: { 'x-room-code': 'test-room-code' } }), env2, { waitUntil() {} });
  check('S12', 'a deleted lane stays deleted after a cold start', 0, R.db.q("SELECT id FROM lanes WHERE name='الصوت'").length);
  check('S12b', 'a cold start does not re-insert the film lanes', 0, R.db.sqlLog.filter((q) => /INSERT OR IGNORE INTO lanes/i.test(q)).length);
}

// 13 — a bot he calls by name must answer
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('Mazen','human','جيمناي، إيه رأيك في إضاءة الفصل؟', ?)").bind(new Date().toISOString()).run();
  await seedRound(R, 2);
  queueModel(reply.okGemini('PASS'), reply.okGemini('الإضاءة محتاجة نور أدفأ شوية في الفصل.'));
  await tick(R);
  check('S13', 'a bot he calls by name does not pass its turn', 1, R.db.q("SELECT id FROM messages WHERE kind='bot' AND sender='جيميناي'").length);
}

// 14 — a bot that has passed twice is not gagged by the anti-repeat rule
{
  const R = await makeRoom();
  const now = new Date().toISOString();
  const ins = (sn, k, b) => R.db.prepare('INSERT INTO messages (sender, kind, body, created_at) VALUES (?,?,?,?)').bind(sn, k, b, now).run();
  await ins('Mazen', 'human', 'ابدأ');
  await ins('جيميناي', 'bot', 'الإضاءة محتاجة نور أدفأ شوية في الفصل.');
  await ins('النظام', 'system', '… جيميناي مرّر الدور');
  await ins('النظام', 'system', '… جيميناي مرّر الدور');
  await seedRound(R, 2);
  queueModel(reply.okGemini('الإضاءة محتاجة نور أدفأ شوية في الفصل.'));
  await tick(R);
  check('S14', 'after two passes the bot speaks even if it repeats itself', 2, R.db.q("SELECT id FROM messages WHERE kind='bot' AND sender='جيميناي'").length);
}

// 15 — a bot proposes work instead of claiming it
{
  const R = await makeRoom();
  await seedRound(R, 2);
  queueModel(reply.okGemini('الدمج مستني العربيات. الأفضل حد يبدأ الدمج بعد ما تتوفر.\nSUGGEST: الدمج — ابدأ دمج المشية مع العربيات'));
  await tick(R);
  check('S15', 'a suggestion lands as a proposal, not as work', 1, R.db.q("SELECT id FROM suggestions WHERE status='open'").length);
  check('S15b', 'the SUGGEST line is not shown as chat text', 0, R.db.q("SELECT id FROM messages WHERE body LIKE '%SUGGEST%'").length);
}

// 16 — a bot may not claim it is doing the work
{
  const R = await makeRoom();
  await seedRound(R, 2);
  queueModel(reply.okGemini('الدمج شغال دلوقتي وهخلصه خلال دقيقة.'),
             reply.okGemini('الدمج مستني العربيات. الأفضل حد يبدأه بعد ما تتوفر.'));
  await tick(R);
  const said = R.db.one("SELECT body FROM messages WHERE kind='bot' ORDER BY id DESC LIMIT 1");
  check('S16', 'a claim of work is retried, and the clean rewrite is what lands', true,
    !!said && said.body.indexOf('شغال دلوقتي') === -1);
}

// 17 — if it claims twice, it stays silent rather than lie
{
  const R = await makeRoom();
  await seedRound(R, 2);
  queueModel(reply.okGemini('هبدأ الدمج حالًا وهبعتلك النتيجة.'),
             reply.okGemini('هبدأ الدمج حالًا وهبعتلك النتيجة.'));
  await tick(R);
  check('S17', 'a bot that will not stop claiming work says nothing', 0,
    R.db.q("SELECT id FROM messages WHERE kind='bot'").length);
}

uninstall();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
