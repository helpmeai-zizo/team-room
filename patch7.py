p='src/bots.js'; b=open(p,encoding='utf-8').read()
old="""    '7) اكتب بنفس لغة آخر رسالة من مازن (عربي أو إنجليزي).',
  ];"""
new="""    '7) اكتب بنفس لغة آخر رسالة من مازن (عربي أو إنجليزي).',
    '8) المسارات اللي فوق هي اللي بتشتغل. أنت مش بتنفّذ الشغل: أنت بتتكلم عنه، بترد على مازن، وبتقترح اللي بعده.',
    '9) ممنوع تمامًا تقول إنك بدأت أو خلّصت أو شغال دلوقتي أو هتخلص بعد شويّة. ممنوع «هبدأ»، «شغال دلوقتي»، «خلال دقيقة»، «هبعتلك». لو في شغل محتاج يتعمل، قول مين يعمله وإيه هو، وسيبه لمازن يكلّفه.',
    '10) ممنوع تقول أي حقيقة عن تقدّم الفيلم مش موجودة في شريط المسارات. لو الشريط بيقول «مستني»، يبقى مستني — مفيش دمج شغال ولا رندر خلص من عندك.',
    '11) لو عندك اقتراح شغل، اكتبه في سطر أخير بالشكل: SUGGEST: اسم المسار — الاقتراح. ده اقتراح لمازن يوافق عليه، مش حاجة عملتها.',
  ];"""
assert old in b
b=b.replace(old,new,1)

old2="""export function parseActions(text) {
  const tasks = [];
  const dones = [];
  const keep = [];
  for (const line of String(text || '').split('\\n')) {
    const t = line.match(/^\\s*\\[?\\s*TASK\\s*[:：]\\s*(.+?)\\s*\\]?\\s*$/i);
    const d = line.match(/^\\s*\\[?\\s*DONE\\s*[:：]\\s*#?\\s*(\\d+)\\s*\\]?\\s*$/i);
    if (t) tasks.push(t[1].trim());
    else if (d) dones.push(parseInt(d[1], 10));
    else keep.push(line);
  }
  let body = keep.join('\\n').replace(/\\n?\\s*PASS\\s*$/i, '').trim();
  return { body, tasks, dones };
}"""
new2="""export function parseActions(text) {
  const tasks = [];
  const dones = [];
  const suggests = [];
  const keep = [];
  for (const line of String(text || '').split('\\n')) {
    const t = line.match(/^\\s*\\[?\\s*TASK\\s*[:：]\\s*(.+?)\\s*\\]?\\s*$/i);
    const d = line.match(/^\\s*\\[?\\s*DONE\\s*[:：]\\s*#?\\s*(\\d+)\\s*\\]?\\s*$/i);
    const g = line.match(/^\\s*\\[?\\s*SUGGEST\\s*[:：]\\s*(.+?)\\s*\\]?\\s*$/i);
    if (t) tasks.push(t[1].trim());
    else if (d) dones.push(parseInt(d[1], 10));
    else if (g) {
      const raw = g[1];
      const m = raw.split(/\\s*[—–]\\s*/);
      const lane = (m[0] || '').trim().slice(0, 40);
      const body2 = (m.length > 1 ? m.slice(1).join(' — ') : raw).trim().slice(0, 200);
      if (body2) suggests.push({ lane, text: body2 });
    } else keep.push(line);
  }
  let body = keep.join('\\n').replace(/\\n?\\s*PASS\\s*$/i, '').trim();
  return { body, tasks, dones, suggests };
}"""
assert old2 in b
b=b.replace(old2,new2,1)
open(p,'w',encoding='utf-8').write(b)

p='src/worker.js'; s=open(p,encoding='utf-8').read()
def rw(a,c):
    global s; assert a in s, 'W MISS: '+a[:70]; s=s.replace(a,c,1)

rw("""    env.DB.prepare('CREATE TABLE IF NOT EXISTS dedupe (k TEXT PRIMARY KEY, msg_id INTEGER NOT NULL, created_at TEXT NOT NULL)'),""",
"""    env.DB.prepare('CREATE TABLE IF NOT EXISTS dedupe (k TEXT PRIMARY KEY, msg_id INTEGER NOT NULL, created_at TEXT NOT NULL)'),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, lane TEXT NOT NULL, bot TEXT NOT NULL, text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL)"),""")

rw("""    steps: steps.results,""",
"""    steps: steps.results,
    suggestions: (await env.DB.prepare("SELECT id, lane, bot, text FROM suggestions WHERE status = 'open' ORDER BY id DESC LIMIT 12").all()).results,""")

rw("""  const body = parsed.body, newTasks = parsed.tasks, dones = parsed.dones;""",
"""  const body = parsed.body, newTasks = parsed.tasks, dones = parsed.dones;
  if (parsed.suggests && parsed.suggests.length) {
    const sg = parsed.suggests[0];
    if (sg.text) {
      await env.DB.prepare("INSERT INTO suggestions (lane, bot, text, created_at) VALUES (?, ?, ?, ?)")
        .bind(String(sg.lane || '').slice(0, 40), bot.name, sg.text, new Date().toISOString())
        .run();
    }
  }""")

rw("""async function assignTask(env, request) {
  const body = await request.json().catch(() => ({}));""",
"""async function assignTask(env, request) {
  const body = await request.json().catch(() => ({}));
  const sugId = parseInt(body.suggestId, 10) || 0;""")
open(p,'w',encoding='utf-8').write(s)
print('brief+suggest ok')
