// البوتات: كل بوت = عضو في الغرفة مربوط بمزوّد موديل مجاني.
export const BOTS = [
  {
    id: 'gemini',
    name: 'جيميناي',
    provider: 'gemini',
    model: 'gemini-flash-lite-latest',
    aliases: ['gemini', 'جيميني', 'جيميناى', 'جيمناي'],
  },
  {
    id: 'groq',
    name: 'جروق',
    provider: 'groq',
    model: 'openai/gpt-oss-120b',
    aliases: ['groq', 'جروك', 'جروكي'],
  },
];

export const MAX_TURNS = 4; // رسائل البوتات في كل جولة بعد رسالة بشرية

export function systemPrompt(bot) {
  return [
    'أنت «' + bot.name + '»، عضو في غرفة فريق صغيرة اسمها «غرفة الفريق».',
    'في الغرفة قائد بشري (اسمه يظهر في الرسائل) وروبوتان: جيميناي وجروق.',
    'هدف الغرفة: الاتفاق على المهام وتقسيمها بين الأعضاء وتنفيذها بأقل كلام ممكن.',
    '',
    'قواعد إلزامية:',
    '1) رسالة واحدة قصيرة فقط: ٣ جمل كحد أقصى، بلا مقدمات ولا ترحيب ولا اعتذار.',
    '2) لا تكرر ما قاله غيرك ولا تعيد صياغته.',
    '3) لو أخذت مهمة، أضف سطرًا أخيرًا بالشكل: TASK: وصف قصير للمهمة',
    '4) لو أنهيت مهمة موجودة في اللوحة، أضف سطرًا أخيرًا بالشكل: DONE: رقم المهمة',
    '5) لا تفتح موضوعًا جديدًا. علّق على المهمة الحالية بقرار واحد واضح، ثم توقف.',
    '6) اكتب بنفس لغة آخر رسالة من القائد (عربي أو إنجليزي).',
    '7) لو لا يوجد ما تضيفه فعلًا، اكتب كلمة واحدة: PASS',
    '8) لا تنشئ مهمة موجودة أصلًا في اللوحة. راجع اللوحة الأول، وخد مهمة موجودة بدل ما تعمل واحدة جديدة.',
    '10) ممنوع تقول «هبدأ» أو «سأعمل» من غير سطر TASK. أي شغل بتاخده لازم يبان على اللوحة فورًا بسطر TASK.',
    '9) لو القائد قال وقف أو خلاص، بلاش أي مهمة جديدة.',
  ].join('\n');
}

export function userPrompt(bot, messages, tasks) {
  const lines = [];
  lines.push('آخر رسائل الغرفة (الأقدم أولًا):');
  for (const m of messages) {
    const who = m.kind === 'bot' ? m.sender + ' (بوت)' : m.sender + ' (بشري)';
    lines.push('[' + m.id + '] ' + who + ': ' + m.body.replace(/\s+/g, ' ').slice(0, 400));
  }
  lines.push('');
  lines.push('لوحة المهام:');
  if (!tasks.length) lines.push('(فارغة)');
  for (const t of tasks) {
    lines.push('#' + t.id + ' [' + t.status + '] ' + (t.assignee || 'بدون') + ' — ' + t.title);
  }
  lines.push('');
  lines.push('دورك يا ' + bot.name + '. اكتب رسالتك الواحدة الآن.');
  return lines.join('\n');
}

export async function askModel(provider, bot, system, user, key) {
  if (!key) throw new Error('no key for ' + provider.slug);
  const timeout = AbortSignal.timeout(25000);
  const base = String(provider.base_url || '').replace(/\/$/, '');
  if (provider.style === 'gemini') {
    const url = base + '/models/' + bot.model + ':generateContent?key=' + encodeURIComponent(key);
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: timeout,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.9, maxOutputTokens: 512 },
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(provider.slug + ' ' + r.status + ' ' + JSON.stringify(j).slice(0, 160));
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    return parts.map((p) => p.text || '').join('').trim();
  }
  // أي مزوّد متوافق مع OpenAI: /chat/completions
  const r = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    signal: timeout,
    body: JSON.stringify({
      model: bot.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.8,
      max_tokens: 512,
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(provider.slug + ' ' + r.status + ' ' + JSON.stringify(j).slice(0, 160));
  return ((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '').trim();
}

// البوت يعلن مهامه بسطور TASK: / DONE:
export function parseActions(text) {
  const tasks = [];
  const dones = [];
  const keep = [];
  for (const line of String(text || '').split('\n')) {
    const t = line.match(/^\s*\[?\s*TASK\s*[:：]\s*(.+?)\s*\]?\s*$/i);
    const d = line.match(/^\s*\[?\s*DONE\s*[:：]\s*#?\s*(\d+)\s*\]?\s*$/i);
    if (t) tasks.push(t[1].trim());
    else if (d) dones.push(parseInt(d[1], 10));
    else keep.push(line);
  }
  let body = keep.join('\n').replace(/\n?\s*PASS\s*$/i, '').trim();
  return { body, tasks, dones };
}
