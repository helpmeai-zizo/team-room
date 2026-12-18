// Client-side checks: the real ROOM_HTML in jsdom with a scripted fetch.
// Every case here failed on main (see REPORT.md). Run: node test/client.test.mjs
import { JSDOM, VirtualConsole } from 'jsdom';
import { ROOM_HTML } from '../src/page.js';

// The page's own script must parse. A syntax error here leaves the join screen
// standing and the whole app dead, which is exactly what shipped once.
{
  const scripts = [...ROOM_HTML.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let parseError = '';
  for (const code of scripts) {
    try { new Function(code); } catch (e) { parseError = e.message; }
  }
  if (parseError) { console.error('FAIL  C0  the page script parses:', parseError); process.exitCode = 1; }
  else console.log('PASS  C0  the page script parses');
}

const unhandled = [];
process.on('unhandledRejection', (e) => unhandled.push(e));
const jsdomErrors = [];

const out = [];
const rec = (id, what, expected, actual) => {
  const ok = expected === actual;
  out.push({ id, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${what}`);
  if (!ok) console.log(`        expected ${JSON.stringify(expected)} · got ${JSON.stringify(actual)}`);
};

const fixture = (over = {}) => ({
  messages: [
    { id: 1, sender: 'Mazen', kind: 'human', body: 'ابدأ', created_at: new Date().toISOString() },
    { id: 2, sender: 'جيميناي', kind: 'bot', body: 'تمام', created_at: new Date().toISOString() },
  ],
  tasks: [],
  online: [],
  pending: 0,
  paused: false,
  lanes: [
    { name: 'الإضاءة', status: 'شغال', now: 'بسترندر', updated_at: Date.now(), stopped: 0 },
    { name: 'الصوت', status: 'مستني', now: '', updated_at: Date.now(), stopped: 0 },
  ],
  steps: [{ id: 1, lane: 'الإضاءة', body: 'خطوة', created_at: new Date().toISOString() }],
  roster: [{ id: 1, name: 'جيميناي', provider: 'gemini', model: 'm', enabled: 1 }],
  providers: [{ slug: 'gemini', label: 'Gemini', signup: '', hasKey: false }],
  maxBots: 4,
  bots: [],
  ...over,
});

function boot({ handler, state = fixture() }) {
  const calls = [];
  const intervals = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => jsdomErrors.push(e));
  const dom = new JSDOM(ROOM_HTML, {
    virtualConsole: vc,
    url: 'https://room.test/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      w.localStorage.setItem('room_name', 'Mazen');
      w.localStorage.setItem('room_code', 'code');
      w.localStorage.setItem('room_client', 'c1');
      w.fetch = (url, init) => {
        calls.push({ url: String(url), init });
        return handler(String(url), init, state);
      };
      w.setInterval = (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; };
      w.setTimeout = (fn, ms) => { const id = setTimeout(fn, 0); intervals.push({ fn, ms: -1, ran: true }); return id; };
      w.confirm = () => true;
      w.alert = () => {};
    },
  });
  return { dom, w: dom.window, calls, intervals };
}
const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const poll = (h) => { const p = h.intervals.find((i) => i.ms === 2500); if (p) p.fn(); };
const okJson = (obj) => ({ ok: true, status: 200, headers: { get: () => '' }, json: async () => obj, text: async () => JSON.stringify(obj) });

// ------------------------------------------------------- C1 poll wipes a half-typed task
{
  const h = boot({ handler: async () => okJson(fixture()) });
  await flush();
  const row = h.w.document.querySelector('.lrow[data-open]');
  row.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  await flush();
  const inp = h.w.document.querySelector('#laneTask');
  rec('C1a', 'tapping a lane opens its sheet', true, !!inp);
  inp.value = 'رندر المشهد الأول';
  poll(h);
  await flush();
  const after = h.w.document.querySelector('#laneTask');
  rec('C1b', 'a background poll keeps what he typed in the lane sheet', 'رندر المشهد الأول', after ? after.value : '(input gone)');
  h.dom.window.close();
}

// ------------------------------------------------------- C1c poll wipes a provider key
{
  const h = boot({ handler: async () => okJson(fixture()) });
  await flush();
  h.w.document.querySelector('#gearBtn').dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  await flush();
  const keyInp = h.w.document.querySelector('[data-provkey="gemini"]');
  rec('C1c', 'the providers panel offers a key field for a missing key', true, !!keyInp);
  if (keyInp) {
    keyInp.value = 'AIzaSyTypedButWiped';
    poll(h);
    await flush();
    const after = h.w.document.querySelector('[data-provkey="gemini"]');
    rec('C1d', 'a background poll keeps a half-typed API key', 'AIzaSyTypedButWiped', after ? after.value : '(field gone)');
  }
  h.dom.window.close();
}

// ------------------------------------------------------- C2 network drop on send
{
  const h = boot({
    handler: async (url) => {
      if (url.includes('/api/say')) return Promise.reject(new TypeError('Failed to fetch'));
      return okJson(fixture());
    },
  });
  await flush();
  const inp = h.w.document.querySelector('#input');
  inp.value = 'رسالة مهمة جدا';
  h.w.document.querySelector('#send').dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  await flush();
  rec('C2', 'a send that fails on the network keeps the text so he can retry', 'رسالة مهمة جدا', inp.value || '(cleared, message lost)');
  rec('C2b', 'a failed send is handled, not an unhandled rejection', 0, unhandled.length + jsdomErrors.length);
  h.dom.window.close();
}

// ------------------------------------------------------- C3 double tap sends twice
{
  const h = boot({
    handler: async (url) => (url.includes('/api/say') ? okJson({ ok: true, id: 5 }) : okJson(fixture())),
  });
  await flush();
  h.w.document.querySelector('#input').value = 'مرة واحدة';
  const btn = h.w.document.querySelector('#send');
  btn.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  btn.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  await flush();
  const says = h.calls.filter((c) => c.url.includes('/api/say')).length;
  rec('C3', 'a double tap on إرسال posts one message', 1, says);
  h.dom.window.close();
}

// ------------------------------------------------------- C4 a hung tick latches the client
{
  const h = boot({
    handler: async (url) => {
      if (url.includes('/api/tick')) return new Promise(() => {}); // never settles, like a frozen tab
      return okJson(fixture({ pending: 2 }));
    },
  });
  await flush();
  poll(h); await flush();
  const first = h.calls.filter((c) => c.url.includes('/api/tick')).length;
  // the tab comes back an hour later
  h.w.eval('Date.now = (function(){var t=Date.now();return function(){return t+3600000;};})()');
  poll(h); await flush();
  poll(h); await flush();
  const later = h.calls.filter((c) => c.url.includes('/api/tick')).length;
  rec('C4', 'a tick killed by a frozen tab does not stop the room driving itself', 'more', later > first ? 'more' : 'stuck');
  h.dom.window.close();
}

// ------------------------------------------------------- C5 DOM churn
{
  let steps = [{ id: 1, lane: 'الإضاءة', body: 'خطوة', created_at: new Date().toISOString() }];
  const h = boot({ handler: async () => okJson(fixture({ steps })) });
  await flush();
  const box = h.w.document.querySelector('#messages');
  const firstBubble = box.children[0];
  steps = steps.concat([{ id: 2, lane: 'الإضاءة', body: 'خطوة تانية', created_at: new Date().toISOString() }]);
  poll(h); await flush();
  rec('C5', 'a poll where only a lane step changed leaves the message list alone', 'kept',
    firstBubble.isConnected ? 'kept' : 'every bubble rebuilt');
  h.dom.window.close();
}

// ------------------------------------------------------- C10 the summary and the rail agree
{
  const stale = Date.now() - 3 * 60 * 60 * 1000; // ساعة وشوية من غير تحديث
  const h = boot({
    handler: async () => okJson(fixture({
      lanes: [
        { name: 'الدمج', status: 'شغال', now: 'S5 مقفول والجاي S62', updated_at: stale, stopped: 0 },
        { name: 'الصوت', status: 'خلص', now: 'المكساج اتسلم', updated_at: Date.now(), stopped: 0 },
      ],
    })),
  });
  await flush();
  const sum = h.w.document.querySelector('#railSum').textContent;
  h.w.document.querySelector('#railBtn').dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  await flush();
  const strip = h.w.document.querySelector('#strip').textContent;
  rec('C10', 'a lane the summary calls silent says ساكت on its own card', true, sum.includes('ساكت') && strip.includes('ساكت'));
  rec('C10b', 'and the summary does not claim nobody is working while a lane reports work', false,
    sum.includes('مفيش حد شغال') && strip.includes('شغال'));
  h.dom.window.close();
}

// ------------------------------------------------------- C11 what he can open, and what he cannot
{
  const h = boot({
    handler: async () => okJson(fixture({
      lanes: [
        { name: 'الدمج', status: 'شغال', now: '', updated_at: Date.now(), stopped: 0, needsProof: true, artifacts: [] },
        { name: 'الصوت', status: 'شغال', now: 'المكساج اتسلم', updated_at: Date.now(), stopped: 0, needsProof: false,
          artifacts: [{ id: 7, lane: 'الصوت', label: 'لقطة المكساج', url: 'https://example.com/frame.png' }] },
      ],
    })),
  });
  await flush();
  h.w.document.querySelector('#railBtn').dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
  await flush();
  const strip = h.w.document.querySelector('#strip');
  const chip = strip.querySelector('a.chip');
  rec('C11', 'a lane with something to open shows a tappable chip', true, !!chip && chip.getAttribute('href') === 'https://example.com/frame.png');
  rec('C11b', 'and the chip opens away from the room', '_blank', chip ? chip.getAttribute('target') : 'none');
  rec('C11c', 'a lane working with nothing to open says so instead of pretending', true, strip.textContent.includes('مفيش حاجة تتفتح لسه'));
  h.dom.window.close();
}

// ------------------------------------------------------- C12 a board nobody touched is not a shift
{
  const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
  const staleLanes = [
    { name: 'الدمج', status: 'ساكت', now: '', updated_at: threeDaysAgo, stopped: 0 },
    { name: 'الإضاءة', status: 'خلص', now: '٣ أنوار جاهزة', updated_at: threeDaysAgo, stopped: 0 },
  ];
  const h = boot({ handler: async () => okJson(fixture({ lanes: staleLanes })) });
  await flush();
  const d = h.w.document;
  rec('C12a', 'a board older than 12h says the board is old, not that a lane is stalled',
    'المسارات آخر تحديث قبل ٣ يوم · مفيش شغل', d.querySelector('#railSum').textContent);
  rec('C12b', 'a fresh bot message does not raise a stall alarm on an old board', true,
    d.querySelector('#stall').classList.contains('hidden'));
  const rows = [...d.querySelectorAll('.lrow')];
  rec('C12c', 'stale rows carry no status and no open action', 'idle/none',
    rows.length ? rows[0].className.replace('lrow ', '') + '/' + (rows[0].hasAttribute('data-open') ? 'open' : 'none') : 'no rows');
  h.dom.window.close();
}

// ------------------------------------------------------- C13 a live board still raises the alarm
{
  const h = boot({
    handler: async () => okJson(fixture({
      lanes: [
        { name: 'الدمج', status: 'شغال', now: 'بيدمج', updated_at: Date.now() - 3 * 60 * 60 * 1000, stopped: 0 },
        { name: 'الإضاءة', status: 'شغال', now: 'بسترندر', updated_at: Date.now(), stopped: 0 },
      ],
    })),
  });
  await flush();
  const d = h.w.document;
  rec('C13a', 'a live board names the working lane instead of the board age', true,
    String(d.querySelector('#railSum').textContent).indexOf('آخر تحديث قبل') < 0);
  rec('C13b', 'a live board still warns about a lane stalled three hours', false,
    d.querySelector('#stall').classList.contains('hidden'));
  h.dom.window.close();
}

const bad = out.filter((o) => !o.ok).length;
console.log(`\n${out.length - bad}/${out.length} passed`);
process.exit(bad ? 1 : 0);
