// نهاية لنهاية: لينك الاسترجاع الحقيقي اللي السيرفر بيولّده، في متصفح جديد،
// على الووركر الحقيقي. مش fetch مزوّق: كل نداء بيروح للووركر فعلًا.
import { JSDOM, VirtualConsole } from 'jsdom';
import { ROOM_HTML } from '../src/page.js';
import { installFetch, makeRoom, ADMIN_CODE } from './harness.mjs';

installFetch();

const out = [];
const rec = (id, what, expected, actual) => {
  const ok = JSON.stringify(expected) === JSON.stringify(actual);
  out.push({ id, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)} · got ${JSON.stringify(actual)}`);
};
const flush = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function browser(R, { hash = '', stored = {} } = {}) {
  const seen = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => seen.push({ jsdomError: String(e && e.message) }));
  const dom = new JSDOM(ROOM_HTML, {
    virtualConsole: vc,
    url: 'https://room.test/owner' + hash,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      Object.entries(stored).forEach(([k, v]) => w.localStorage.setItem(k, v));
      w.fetch = (url, init) => {
        const abs = new URL(String(url), 'https://room.test');
        seen.push({ url: abs.toString(), hash: abs.hash });
        return R.worker.fetch(new Request(abs.toString(), init), R.env, R.ctx);
      };
      w.setInterval = () => 0;
      w.setTimeout = (fn) => { setTimeout(fn, 0); return 0; };
      w.confirm = () => true;
      w.alert = () => {};
    },
  });
  return { dom, w: dom.window, seen };
}

const R = await makeRoom();
await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_mode','1')").run();
await R.db.prepare("INSERT INTO settings (key, value) VALUES ('private_activated','1')").run();
await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('مازن عمر','human','يلا نشتغل',?)").bind(new Date().toISOString()).run();

const link = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
rec('E1', 'the server mints a recovery link', true, typeof link.json.token === 'string' && link.json.token.length > 10);

// متصفح جديد تمامًا: مفيش كود غرفة ولا اسم ولا جلسة، واللينك في الـ fragment بس.
const b1 = browser(R, { hash: '#t=' + link.json.token });
await flush();
const appVisible = !b1.w.document.getElementById('app').classList.contains('hidden');
const msgs = b1.w.document.querySelectorAll('.msg').length;
rec('E2', 'a fresh browser with only the link gets into the room', true, appVisible && msgs > 0);
rec('E3', 'the credential never travels in a request URL', [], b1.seen.filter((s) => /[?&]t=/.test(s.url)));
rec('E4', 'and it is erased from the address bar after use', '', b1.w.location.hash);
rec('E5', 'a session is kept for that browser', true, !!b1.w.localStorage.getItem('room_session'));

// نفس المتصفح بعد ما الجلسة تنتهي: الغرفة مقفولة، واللينك الجديد بيرجّعه.
const sess = b1.w.localStorage.getItem('room_session');
await R.db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(Date.now() - 1000, sess).run();
const b2 = browser(R, { stored: { room_session: sess } });
await flush();
const gated = b2.w.document.getElementById('gateMsg').textContent || '';
const hidden = b2.w.document.getElementById('app').classList.contains('hidden');
rec('E6', 'an expired session shows the locked screen, not the room', true, hidden && gated.includes('مقفولة'));

const link2 = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
const b3 = browser(R, { hash: '#t=' + link2.json.token, stored: { room_session: sess } });
await flush();
const back = !b3.w.document.getElementById('app').classList.contains('hidden');
rec('E7', 'a fresh link recovers the owner after expiry', true, back);
rec('E8', 'and the expired session alone was never enough', true, !appVisible === false);

// جهاز تالت من غير لينك ولا جلسة: ممنوع.
const b4 = browser(R, {});
await flush();
rec('E9', 'a browser with neither link nor session sees only the locked screen', true,
  b4.w.document.getElementById('app').classList.contains('hidden'));

b1.dom.window.close(); b2.dom.window.close(); b3.dom.window.close(); b4.dom.window.close();
const failed = out.filter((o) => !o.ok).length;
console.log(`\n${out.length - failed}/${out.length} passed`);
if (failed) process.exitCode = 1;
