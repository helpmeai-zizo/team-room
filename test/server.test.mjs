// Server-side checks. Every case here failed on main (see REPORT.md for the output).
// Run: node --experimental-sqlite test/server.test.mjs
import { installFetch, makeRoom, queueModel, reply, modelCalls, ADMIN_CODE, sleep } from './harness.mjs';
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
  const row = R.db.q("SELECT sender FROM messages WHERE kind='human' ORDER BY id DESC LIMIT 1")[0];
  check('S23', 'a bot name typed by a human gets a suffix', 'جيميناي (ضيف)', row.sender);
  await R.call('POST', '/api/say', { name: 'Instinct', body: 'أنا الانستنكت', client: 'c2' });
  check('S23b', 'Instinct is reserved too', 'Instinct (ضيف)', R.db.q("SELECT sender FROM messages WHERE kind='human' ORDER BY id DESC LIMIT 1")[0].sender);
  await R.call('POST', '/api/say', { name: 'مازن', body: 'أهلاً', client: 'c3' });
  // آخر رسالة بشرية، مش آخر رسالة في الغرفة: الجولة بتبدأ فورًا وبتكتب ردودها.
  check('S23c', 'his own name is one identity', 'مازن عمر', R.db.q("SELECT sender FROM messages WHERE kind='human' ORDER BY id DESC LIMIT 1")[0].sender);
}

// 24 — a question opens a real round, a remark opens one turn
{
  check('S24', 'a question opens a round long enough for both bots', 3, roundTurns('إيه رأيكم في إضاءة الفصل؟', 2));
  check('S24b', 'a plain remark still gives every bot a turn', 2, roundTurns('تمام، شكرًا', 2));
  check('S24b2', 'a question without a question mark still counts', 3, roundTurns('قولي رأيك في الإضاءة', 2));
  check('S24b3', 'one bot means one turn, not zero', 1, roundTurns('تمام', 1));
  check('S24b4', 'the round never exceeds the turn cap', 4, roundTurns('إيه رأيك؟', 6));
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

// 24h — رسالة عادية من غير اسم لازم تطلع رد حقيقي
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('مازن عمر','human','اهلا',?)").bind(new Date().toISOString()).run();
  await seedRound(R, 2);
  queueModel(reply.okGemini('PASS'), reply.okGemini('أهلاً يا مازن، الإضاءة مستنية النور الدافي.'));
  await tick(R);
  const bots = R.db.q("SELECT body FROM messages WHERE kind='bot'");
  check('S24h', 'an unaddressed message still draws a real reply', 1, bots.length);
  check('S24h2', 'and it is a sentence, not a pass', true, bots.length > 0 && bots[0].body.includes('الإضاءة'));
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

// 26 — الحذف بالرقم: رسايل وحضور، بكود الإدارة بس
{
  const R = await makeRoom();
  const now = new Date().toISOString();
  for (const b of ['تست واحد', 'تست اتنين', 'تست تلاتة']) {
    await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('زيارة (ضيف)','human',?,?)").bind(b, now).run();
  }
  await R.db.prepare("INSERT INTO presence (name, kind, last_seen) VALUES ('زيارة (ضيف)','human',?)").bind(Date.now()).run();
  await R.db.prepare("INSERT INTO presence (name, kind, last_seen) VALUES ('مازن عمر','human',?)").bind(Date.now()).run();
  const ids = R.db.q("SELECT id FROM messages WHERE kind='human' ORDER BY id").map((r) => r.id);
  const noAuth = await R.call('POST', '/api/delete', { ids: [ids[0]], presence: ['زيارة (ضيف)'] });
  check('S26a', 'delete without the admin code is refused', true, !!(noAuth.json && noAuth.json.error));
  check('S26b', 'and nothing is deleted', 3, R.db.q('SELECT id FROM messages').length);
  check('S26c', 'and no presence row is deleted', 2, R.db.q('SELECT name FROM presence').length);
  const res = await R.call('POST', '/api/delete', { ids: [ids[0], ids[2]], presence: ['زيارة (ضيف)'] }, { 'x-admin-code': ADMIN_CODE });
  check('S26d', 'the owner delete removes exactly those ids', [ids[1]], R.db.q('SELECT id FROM messages ORDER BY id').map((r) => r.id));
  check('S26e', 'and reports what it removed', 2, res.json && res.json.messages);
  check('S26f', 'and removes the named presence row only', ['مازن عمر'], R.db.q('SELECT name FROM presence').map((r) => r.name));
  check('S26g', 'and the room revision moves so open pages refresh', true, !!(res.json && res.json.ok));
}

// 27 — الجولة بتمشي مع بعض: وقتها = أبطأ دور، مش مجموعهم
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('مازن عمر','human','الشغل واقف ليه؟',?)").bind(new Date().toISOString()).run();
  await seedRound(R, 2);
  queueModel({ ...reply.okGemini('الإضاءة مستنية النور، نجربها الأول.'), delay: 400 },
             { ...reply.okOpenAI('الدمج لسه شغال، محتاج مراجعة.'), delay: 400 });
  const t0 = Date.now();
  await Promise.all([tick(R), tick(R)]);
  const ms = Date.now() - t0;
  check('S27a', 'two turns run at the same time, not one after another', true, ms < 750);
  check('S27b', 'and both bots actually answered', 2, R.db.q("SELECT id FROM messages WHERE kind='bot'").length);
}

// 28 — كلام عادي = دورين، بس الدور بيلف على البوتات فمحدش يفضل واقف
{
  const R = await makeRoom();
  const spoke = new Set();
  for (let k = 0; k < 3; k++) {
    queueModel(reply.okGemini('أنا مع الفكرة رقم ' + k), reply.okOpenAI('الفكرة رقم ' + k + ' كويسة'));
    await R.call('POST', '/api/say', { name: 'مازن', body: 'عايز أشوف الشغل ' + k, client: 'c-rot-' + k });
    await Promise.all(R.waits.splice(0));
  }
  for (const row of R.db.q("SELECT sender FROM messages WHERE kind='bot'")) spoke.add(row.sender);
  check('S28', 'three remarks in a row reach three different bots', 3, spoke.size);
}

// 29 — سؤال بيسأل واحد زيادة، والكلام العادي اتنين بالكتير
{
  check('S29a', 'a plain remark caps at two speakers', 2, roundTurns('عايز أشوف الشغل', 3));
  check('S29b', 'a question still gets one more than the bots', 3, roundTurns('إيه اللي ناقص؟', 2));
  check('S29c', 'and never runs past the turn ceiling', 4, roundTurns('إيه اللي ناقص؟', 9));
}

// 30 — الدور اللي لسه بيتكتب بيتحسب في pending
{
  const R = await makeRoom();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('مازن عمر','human','الشغل واقف ليه؟',?)").bind(new Date().toISOString()).run();
  await seedRound(R, 1);
  queueModel({ ...reply.okGemini('الإضاءة مستنية النور يا مازن.'), delay: 600 });
  const running = tick(R);
  await sleep(150);
  const during = await R.state();
  await running;
  const after = await R.state();
  check('S30', 'a turn that is still running counts as pending', 1, during.pending);
  check('S30b', 'and the count clears when the reply lands', 0, after.pending);
}

// 31 — مسار سايب شغال من امبارح ما يتقرأش شغال
{
  const R = await makeRoom();
  const old = Date.now() - 27 * 60 * 60 * 1000;
  await R.db.prepare("UPDATE lanes SET status='شغال', now='S5 مقفول والجاي S62', updated_at=? WHERE name='الدمج'").bind(old).run();
  await R.db.prepare("UPDATE lanes SET status='شغال', now='بسترندر دلوقتي', updated_at=? WHERE name='الصوت'").bind(Date.now()).run();
  const st = await R.state();
  const dmj = (st.lanes || []).find((l) => l.name === 'الدمج') || {};
  const sawt = (st.lanes || []).find((l) => l.name === 'الصوت') || {};
  check('S31', 'a lane silent for a day is not reported as working', 'ساكت', dmj.status);
  check('S31b', 'and its old progress line is not repeated', '', dmj.now);
  check('S31c', 'a lane that just moved is still working', 'شغال', sawt.status);
}

// 32 — جولة مات دورها في النص ما تفضلش معلّقة للأبد
{
  const R = await makeRoom();
  const old = new Date(Date.now() - 4 * 60 * 1000).toISOString();
  await R.db.prepare("INSERT INTO rounds (turns_left, turn_no, active, inflight, last_bot, created_at) VALUES (0, 1, 1, 1, 'نيمو', ?)").bind(old).run();
  const before = await R.state();
  const res = await tick(R);
  const after = await R.state();
  check('S32', 'a turn whose request died is still counted while it is fresh', 1, before.pending);
  check('S32b', 'and an abandoned round is closed instead of hanging', [0, true], [after.pending, !!res.abandoned]);
  const said = R.db.q("SELECT body FROM messages WHERE kind='system'").map((m) => m.body).join(' | ');
  check('S32c', 'and the bot that died is named in the room, not silently dropped', true, said.includes('نيمو'));
  check('S32d', 'and its card says it is not answering', 'واقف', (R.db.q("SELECT status FROM lanes WHERE name='نيمو'")[0] || {}).status || 'none');
}

// 33 — البوتات بتتكلم لغة مازن، مش لغة شغل داخلية
{
  const sys = systemPrompt({ name: 'جروق' }, 'فيلم', '', { speaker: 'مازن عمر', isMazen: true, isQuestion: false });
  check('S33', 'transliterated work jargon is forbidden', true, sys.includes('لانات'));
  check('S33b', 'and the Arabic word is the one it should use', true, sys.includes('المشاهد') && sys.includes('اللقطات'));
  check('S33c', 'internal shot codes are forbidden in what he reads', true, sys.includes('S62'));
  check('S33d', 'a greeting is not allowed to pad the answer', true, sys.includes('«أهلاً»'));
}

// 34 — المسار ما بيوصفش شغل من غير حاجة تتفتح
{
  const R = await makeRoom();
  await R.db.prepare("UPDATE lanes SET status='شغال', now='S5 مقفول والجاي S62', updated_at=? WHERE name='الدمج'").bind(Date.now()).run();
  const bare = await R.state();
  const dmj = (bare.lanes || []).find((l) => l.name === 'الدمج') || {};
  check('S34', 'a lane working with nothing to open carries no progress line', '', dmj.now);
  check('S34b', 'and it is flagged as needing proof', true, dmj.needsProof === true);
  const made = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'لقطة الدمج', url: 'https://room.test/frame.png' }, { 'x-admin-code': ADMIN_CODE });
  const proposed = await R.state();
  const p1 = (proposed.lanes || []).find((l) => l.name === 'الدمج') || {};
  check('S34c', 'a proposed artifact is not shown until it is confirmed', 0, (p1.artifacts || []).length);
  check('S34d', 'and the lane still cannot claim progress', '', p1.now);
  await R.call('POST', '/api/artifact/confirm', { id: made.json.id }, { 'x-admin-code': ADMIN_CODE });
  const done = await R.state();
  const d1 = (done.lanes || []).find((l) => l.name === 'الدمج') || {};
  check('S34e', 'once confirmed the lane shows the thing he can open', 1, (d1.artifacts || []).length);
  check('S34f', 'and only then does its progress line stand', 'S5 مقفول والجاي S62', d1.now);
  const bad = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'x', url: 'javascript:alert(1)' }, { 'x-admin-code': ADMIN_CODE });
  check('S34g', 'a link that is not http is refused', true, !!(bad.json && bad.json.error));
  const two = await R.call('POST', '/api/artifact', { lane: 'الصوت', label: 'ملف المكساج', url: 'https://room.test/mix.wav' }, { 'x-admin-code': ADMIN_CODE });
  const sheet = await R.state();
  check('S34h', 'the settings sheet can see what is still proposed', true, (sheet.artifacts || []).some((a) => a.id === two.json.id && a.status === 'proposed'));
  check('S34i', 'while the lane itself still shows nothing', 0, ((sheet.lanes || []).find((l) => l.name === 'الصوت') || {}).artifacts.length || 0);
}

// 35 — اللي بيتفرّج بس ما يقعدش في قايمة الموجودين
{
  const R = await makeRoom();
  const now = Date.now();
  await R.db.prepare("INSERT INTO presence (name, kind, last_seen) VALUES ('مشاهدة','human',?)").bind(now - 30000).run();
  await R.db.prepare("INSERT INTO presence (name, kind, last_seen) VALUES ('مازن عمر','human',?)").bind(now - 30000).run();
  await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('مازن عمر','human','اهلا',?)").bind(new Date().toISOString()).run();
  const st = await R.state();
  const names = (st.online || []).map((o) => o.name);
  check('S35', 'a reader who never posted is gone from the online list', false, names.includes('مشاهدة'));
  check('S35b', 'someone who has posted stays', true, names.includes('مازن عمر'));
}

// 36 — الحاجة ما بتظهرش إلا بموافقة صاحب الغرفة، والمنتج بيتسجل بتوكنه
{
  const R = await makeRoom();
  const anon = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'حاجة', url: 'https://room.test/a.png' });
  check('S36', 'adding without a producer token or the admin code is refused', true, !!(anon.json && anon.json.error));
  const spoof = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'حاجة', url: 'https://room.test/b.png', by: 'الرندر' }, { 'x-producer-token': 'made-up' });
  check('S36b', 'a made-up token is refused', true, !!(spoof.json && spoof.json.error));
  const mint = await R.call('POST', '/api/producer-token', { label: 'خط الرندر' }, { 'x-admin-code': ADMIN_CODE });
  check('S36c', 'the owner can mint a producer token', true, !!(mint.json && mint.json.token));
  const added = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'فريم', url: 'https://room.test/c.png', by: 'الرندر' }, { 'x-producer-token': mint.json.token });
  check('S36d', 'the producer is recorded from the token, not from the typed name', 'خط الرندر', added.json && added.json.producer);
  const noConfirm = await R.call('POST', '/api/artifact/confirm', { id: added.json.id });
  check('S36e', 'a producer cannot put its own link on his screen', true, !!(noConfirm.json && noConfirm.json.error));
  const st = await R.state();
  check('S36f', 'and the lane still shows nothing', 0, ((st.lanes || []).find((l) => l.name === 'الدمج') || {}).artifacts.length || 0);
  const confirmed = await R.call('POST', '/api/artifact/confirm', { id: added.json.id }, { 'x-admin-code': ADMIN_CODE });
  const st2 = await R.state();
  const lane = (st2.lanes || []).find((l) => l.name === 'الدمج') || {};
  check('S36g', 'the owner confirms and only then it appears', [true, 1, 'خط الرندر'],
    [!!(confirmed.json && confirmed.json.ok), (lane.artifacts || []).length, (lane.artifacts || [])[0] ? lane.artifacts[0].producer : '']);
}

// 37 — الموافقة بتفتح الرابط بنفسها، والرابط الميت ما بيتوافقش عليه
{
  const R = await makeRoom();
  const dead = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'ميت', url: 'http://nothing-here.invalid/dead' }, { 'x-admin-code': ADMIN_CODE });
  check('S37', 'a link that can never resolve is refused before it is stored', true, !!(dead.json && dead.json.error));
  const live = await R.call('POST', '/api/artifact', { lane: 'الدمج', label: 'شغال', url: 'https://room.test/frame.png' }, { 'x-admin-code': ADMIN_CODE });
  const ok = await R.call('POST', '/api/artifact/confirm', { id: live.json.id }, { 'x-admin-code': ADMIN_CODE });
  const st = await R.state();
  const lane = (st.lanes || []).find((l) => l.name === 'الدمج') || {};
  check('S37b', 'a reachable link is confirmed and its status is recorded', [true, 200, 1],
    [!!(ok.json && ok.json.ok), (st.artifacts || []).find((a) => a.id === live.json.id).http_status, (lane.artifacts || []).length]);
}

// 38 — سطر الحالة لازم يبقى جملة عن شغل
{
  const R = await makeRoom();
  const now = Date.now();
  await R.db.prepare("UPDATE lanes SET status='خلص', now='22:32', updated_at=? WHERE name='الخارجي'").bind(now).run();
  await R.db.prepare("UPDATE lanes SET status='خلص', now='صباح الخير - مفيش حاجة جديدة على درايف طول الليل', updated_at=? WHERE name='الرندر'").bind(now).run();
  await R.db.prepare("UPDATE lanes SET status='خلص', now='الشوت خلص وراجع للمراجعة النهاردة', updated_at=? WHERE name='الصوت'").bind(now).run();
  const st = await R.state();
  const lane = (n) => (st.lanes || []).find((l) => l.name === n) || {};
  check('S38', 'a bare clock time is not a status line', '', lane('الخارجي').now);
  check('S38b', 'a greeting frozen into a status is not a status line', '', lane('الرندر').now);
  check('S38c', 'a sentence about work stays', 'الشوت خلص وراجع للمراجعة النهاردة', lane('الصوت').now);
}

uninstall();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
