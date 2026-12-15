// نهاية لنهاية على الووركر الحقيقي: اللينك اللي السيرفر رجّعه بنفسه، في متصفح جديد،
// قبل التفعيل وبعده، ومع دعوة قراءة، ومع استرجاع بعد انتهاء الجلسة.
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
const flush = async (n = 14) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function browser(R, url, stored = {}) {
  const seen = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const dom = new JSDOM(ROOM_HTML, {
    virtualConsole: vc,
    url: new URL(url, 'https://room.test').toString(),
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      Object.entries(stored).forEach(([k, v]) => w.localStorage.setItem(k, v));
      w.fetch = (u, init) => {
        const abs = new URL(String(u), 'https://room.test');
        seen.push(abs.toString());
        return R.worker.fetch(new Request(abs.toString(), init), R.env, R.ctx);
      };
      w.setInterval = () => 0;
      w.setTimeout = (fn) => { setTimeout(fn, 0); return 0; };
      w.confirm = () => true;
      w.alert = () => {};
    },
  });
  const visible = () => !dom.window.document.getElementById('app').classList.contains('hidden');
  return { dom, w: dom.window, seen, visible };
}

const R = await makeRoom();
await R.db.prepare("INSERT INTO messages (sender, kind, body, created_at) VALUES ('مازن عمر','human','يلا نشتغل',?)").bind(new Date().toISOString()).run();

// ١) قبل التفعيل: الغرفة مفتوحة، وصاحب الغرفة بيثبت نفسه باللينك اللي السيرفر رجّعه.
const open = await R.call('GET', '/api/privacy');
rec('E0', 'the room starts open and unactivated', ['open', false], [(open.json || {}).mode, (open.json || {}).activated]);

const link = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
rec('E1', 'the minted URL carries the token in the fragment only', true,
  typeof link.json.url === 'string' && link.json.url.includes('#t=') && !link.json.url.includes('?'));

const owner = browser(R, link.json.url);
await flush(40);
rec('E2', 'the exact server URL opens the room in a fresh browser', true, owner.visible() && owner.w.document.querySelectorAll('.msg').length > 0);
rec('E3', 'and no request ever carried the token', [], owner.seen.filter((u) => u.includes(link.json.token)));
rec('E4', 'the fragment is gone from the address bar', '', owner.w.location.hash);
const ownerSession = owner.w.localStorage.getItem('room_session');
rec('E5', 'the owner keeps a session', true, !!ownerSession);

// ٢) التفعيل: بيتأكد إنه وقع فعلًا، والجلسة اللي معاه بتفضل شغالة.
const act = await R.call('POST', '/api/privacy/activate', {}, { 'x-admin-code': ADMIN_CODE });
rec('E6', 'activation reports the effective mode, not just ok', 'private', (act.json || {}).mode);
const after = await R.call('GET', '/api/privacy');
rec('E7', 'and the room really is private afterwards', ['private', true], [(after.json || {}).mode, (after.json || {}).activated]);

const sameBrowser = browser(R, '/', { room_session: ownerSession });
await flush();
rec('E8', 'the owner session survives enforcement', true, sameBrowser.visible());

// ٣) متصفح جديد بعد التفعيل: مقفول.
const stranger = browser(R, '/');
await flush();
const gated = stranger.w.document.getElementById('gateMsg').textContent || '';
rec('E9', 'a fresh browser after enforcement is locked out', true, !stranger.visible() && gated.includes('مقفولة'));

// ٤) دعوة قراءة باللينك اللي السيرفر رجّعه: بتقرأ وما بتكتبش.
const grant = await R.call('POST', '/api/grant', { scope: 'read', hours: 2 }, { 'x-session': ownerSession });
rec('E10', 'the invite URL also carries its token in the fragment', true,
  typeof grant.json.url === 'string' && grant.json.url.includes('#g=') && !grant.json.url.includes('?'));
const guest = browser(R, grant.json.url);
await flush();
rec('E11', 'the invite URL opens the room for reading', true, guest.visible());
const guestSay = await R.call('POST', '/api/say', { name: 'ضيف', body: 'أهلاً', client: 'g' },
  { 'x-session': guest.w.localStorage.getItem('room_session') });
rec('E12', 'and the invite cannot post', 403, guestSay.status);

// ٥) الجلسة تنتهي: مقفول، ولينك جديد بيرجّعه.
await R.db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(Date.now() - 1000, ownerSession).run();
const expired = browser(R, '/', { room_session: ownerSession });
await flush();
rec('E13', 'an expired owner session is locked out', true, !expired.visible());
const link2 = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
const recovered = browser(R, link2.json.url);
await flush();
rec('E14', 'a fresh link brings the owner back', true, recovered.visible());

// ٦) إعداد مفقود بعد التفعيل ما بيفتحش الغرفة.
await R.db.prepare("DELETE FROM settings WHERE key = 'private_mode'").run();
const missing = await R.call('GET', '/api/privacy');
rec('E15', 'a missing setting after activation stays closed', 'private', (missing.json || {}).mode);

// ٧) استرجاع نسخة قاعدة قديمة من قبل التفعيل: شرط النشر بيمنع إعادة الفتح.
{
  // النسخة القديمة = إعدادات الغرفة رجعت لحالتها الأولى.
  await R.db.prepare("DELETE FROM settings WHERE key IN ('private_mode','private_activated')").run();
  const restored = await R.call('GET', '/api/privacy');
  rec('E16', 'a restored pre-activation copy would look open on its own', 'open', (restored.json || {}).mode);

  // شرط النشر بيتغلب على الإعدادات.
  R.env.PRIVATE_REQUIRED = '1';
  const forced = await R.call('GET', '/api/privacy');
  rec('E17', 'the deployment requirement keeps the room private after a restore', ['private', true],
    [(forced.json || {}).mode, (forced.json || {}).forced]);
  const anon = await R.call('GET', '/api/state');
  rec('E18', 'and an unauthenticated request is refused', 403, anon.status);

  // صاحب الغرفة لسه بيدخل: اللينك بيتولّد بكود الإدارة وبيشتغل على القاعدة المرجوعة.
  const l3 = await R.call('POST', '/api/owner/claim-link', {}, { 'x-admin-code': ADMIN_CODE });
  const rec3 = browser(R, l3.json.url);
  await flush(40);
  rec('E19', 'and the owner can still recover into the restored room', true, rec3.visible());
  rec3.dom.window.close();
  delete R.env.PRIVATE_REQUIRED;
}

[owner, sameBrowser, stranger, guest, expired, recovered].forEach((b) => b.dom.window.close());
const failed = out.filter((o) => !o.ok).length;
console.log(`\n${out.length - failed}/${out.length} passed`);
if (failed) process.exitCode = 1;
