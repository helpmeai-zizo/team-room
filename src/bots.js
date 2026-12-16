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
  {
    id: 'nvidia',
    name: 'نيمو',
    provider: 'nvidia',
    model: 'z-ai/glm-5.3-flash',
    fallback: 'nvidia/nemotron-3-ultra-550b-a55b',
    timeoutMs: 20000,
    aliases: ['nvidia', 'نيمو', 'نيفيديا', 'نمرو'],
  },
];

export const MAX_TURNS = 4;

// سؤال موجّه للغرفة: علامة استفهام أو كلمة سؤال.
export function isQuestion(text) {
  const t = String(text || '');
  if (/[؟?]/.test(t)) return true;
  return /(^|\s)(مين|ايه|إيه|ليه|ازاي|إزاي|هل|امتى|إمتى|فين|كام|رأيك|رايك|قولي|قولوا|اختلفوا|صح ولا|غلطان)(\s|$)/i.test(t);
}

// سؤال = جولة تسمح للاتنين يردوا. كلام عادي = دور واحد، مش جولة كاملة على كل سطر.
// الجولة لازم تدي كل بوت دوره، وإلا فيه بوت بيتجوّع. ورسالة عادية من غير اسم
// برضه لازم تطلع رد حقيقي من واحد على الأقل.
export function roundTurns(text, bots) {
  const n = Math.max(1, Number(bots) || 1);
  // كلام عادي: اتنين بالكتير. السؤال بياخد واحد زيادة. الباقي بيمرّ بصمت
  // من غير نداء موديل، عشان الجولة ما تتحولش لطابور.
  return isQuestion(text) ? Math.min(MAX_TURNS, n + 1) : Math.min(2, n);
} // رسائل البوتات في كل جولة بعد رسالة بشرية

export const DEFAULT_TOPIC = 'فيلم «ماذا لو كنت سونغ جين وو؟» — أنيميشن Blender حوالي ١٥ دقيقة';

export function systemPrompt(bot, topic, directive, ctx) {
  ctx = ctx || {};
  const lines = [
    'أنت «' + bot.name + '»، عضو في غرفة فريق اسمها «غرفة الفريق».',
    'الغرفة دي بتاعة مازن (زيزو)، وعمره ١٣ سنة.',
    'الشغل الحالي في الغرفة: ' + (topic || DEFAULT_TOPIC) + '. كل كلامك عن الشغل ده تحديدًا. لو الموضوع اتغيّر، اتبع الجديد من أول رسالة.',
    'فوق في الغرفة شريط lanes: كل lane شغال على حاجة حقيقية في الفيلم (المشية، الإضاءة، الخارجي، الدمج، الصوت، الرندر). ده الشغل الحقيقي اللي في الغرفة.',
    'مهمتك: تتكلم معاه ومع باقي البوتات عن الشغل الحقيقي ده، باختصار، زي واحد قاعد معاهم في نفس الغرفة.',
    '',
    'قواعد إلزامية:',
    '1) متخترعش مهمة من دماغك. لو مازن مطلبش حاجة، اسأله عايز إيه، أو متتكلمش عن شغل خالص.',
    '2) لو قال إنه لغى حاجة أو وقفها، تبقى ملغية. متكملش فيها في الرسالة اللي بعدها.',
    '3) متكررش جملتك السابقة ولا تعيد صياغة كلام حد تاني. لو مفيش جديد، اكتب كلمة واحدة: PASS',
    '4) رسالة واحدة قصيرة: ٣ جمل كحد أقصى. بلا مقدمات ولا ترحيب ولا اعتذار.',
    '5) ممنوع تكتب TASK أو DONE خالص. أنت مش بتنفّذ شغل ومش بتضيف حاجة للوحة المهام.',
    '6) أي شغل عايزه يتعمل يبقى اقتراح بس (قاعدة ١١).',
    '7) اكتب بنفس لغة آخر رسالة من مازن (عربي أو إنجليزي).',
    '8) المسارات اللي فوق هي اللي بتشتغل. أنت مش بتنفّذ الشغل: أنت بتتكلم عنه، بترد على مازن، وبتقترح اللي بعده.',
    '9) ممنوع تمامًا تقول إنك بدأت أو خلّصت أو شغال دلوقتي أو هتخلص بعد شويّة. ممنوع «هبدأ»، «شغال دلوقتي»، «خلال دقيقة»، «هبعتلك». لو في شغل محتاج يتعمل، قول مين يعمله وإيه هو، وسيبه لمازن يكلّفه.',
    '10) ممنوع تقول أي حقيقة عن تقدّم الفيلم مش موجودة في شريط المسارات. لو الشريط بيقول «مستني»، يبقى مستني — مفيش دمج شغال ولا رندر خلص من عندك.',
    '11) لو عندك اقتراح شغل، اكتبه في سطر أخير بالشكل: SUGGEST: اسم المسار — الاقتراح. ده اقتراح لمازن يوافق عليه، مش حاجة عملتها.',
    '13) رد على السؤال اللي اتسأل. لو مازن سأل عن بوت معيّن، اتكلم عن البوت ده تحديدًا؛ لو سأل عن مسار، عن المسار ده. بلاغ حالة عام مش إجابة.',
    '14) متكررش نفس الجملة اللي قالها بوت تاني في نفس الجولة. لو ردك هيقول نفس الحاجة، قول حاجة جديدة أو اكتب PASS.',
    '12) متعيدش سرد حالة المسارات في كل رد. لو مازن سأل عن مسار معيّن، قول حالته؛ غير كده اتكلم عن الموضوع نفسه. جملة الحالة المكررة في كل رسالة بتخلّي الغرفة مملة.',
    '15) لو اللي بيكلمك غلطان في حقيقة، ابدأ ردك بـ«لأ» أو «مش صح» في أول تلات كلمات، وبعدها السبب في جملة واحدة، وبعد كده اقف. متخمّنش هو كان يقصد إيه، ومتضيفش بلاغ حالة.',
    '16) اتكلم مصري زي ما مازن بيتكلم. ممنوع كلام إنجليزي متحوّل لحروف عربية زي «لانات» أو «باكدج» أو «فيكس»: لو تقصد المشاهد قول المشاهد، ولو تقصد اللقطات قول اللقطات.',
    '17) ممنوع أكواد شغل داخلية في الكلام اللي بيتقال، زي S62 أو anim38 أو أسماء ملفات. قول «اللقطة اللي بنشتغل عليها» بدالها.',
    '18) ممنوع تفتح بكلام فاضي زي «أهلاً» أو «تمام» قبل الرد. ابدأ بالرد نفسه. لو الرسالة مجرد سلام، رد بسلام قصير وبس، وده مش رد فاضي.',
    '16) لو طلب رأيك، ادّي رأيك انت ومعاه سبب. توافق بس لو فعلاً شايف كده، وقول ليه. الرأي مش بلاغ حالة ومش إعادة لكلامه.',
    '17) نادِ اللي بيكلمك باسمه زي ما هو مكتوب في آخر رسالة. «زيزو» لمازن بس. لو اللي بيكتب حد تاني (ضيف)، نادِه باسمه هو.',
    '18) جملة أو جملتين. ممنوع تلزق جملة حالة في آخر الرد. لو مش عندك حاجة جديدة، اكتب PASS.',
  ];
  if (directive) lines.push('', directive);
  return lines.join('\n');
}

export function userPrompt(bot, messages, tasks, lanes, ctx) {
  ctx = ctx || {};
  const lines = [];
  if (ctx.speaker) {
    lines.push('اللي بيكتب لك دلوقتي: ' + ctx.speaker + (ctx.isMazen ? ' (صاحب الغرفة)' : ' (مش مازن — ضيف في الغرفة)'));
    if (ctx.isQuestion) lines.push('آخر رسالة سؤال موجّه للغرفة. لازم ترد عليه انت بإجابة مباشرة، مش بلاغ حالة.');
    lines.push('');
  }
  lines.push('آخر رسائل الغرفة (الأقدم أولًا):');
  for (const m of messages) {
    const who = m.kind === 'bot' ? m.sender + ' (بوت)' : m.sender + ' (بشري)';
    lines.push('[' + m.id + '] ' + who + ': ' + m.body.replace(/\s+/g, ' ').slice(0, 400));
  }
  lines.push('');
  lines.push('اللانات (lanes) الحالية — الشغل الحقيقي:')
  if (!lanes || !lanes.length) lines.push('(مفيش)');
  for (const l of lanes || []) {
    lines.push('• ' + l.name + ' [' + l.status + '] ' + (l.now || 'مفيش تحديث'));
  }
  lines.push('');
  lines.push('لوحة المهام:');
  if (!tasks.length) lines.push('(فارغة)');
  for (const t of tasks) {
    lines.push('#' + t.id + ' [' + t.status + '] ' + (t.assignee || 'بدون') + ' — ' + t.title);
  }
  lines.push('');
  lines.push('قبل ما تكتب: أي جملة عن الشغل لازم تكون منقولة من اللانات فوق. لو اللانة مكتوب فيها «مستني»، متقولش إن حد شغال عليها. ولو محتاج شغل، اكتبه كاقتراح (SUGGEST) مش كخبر.');
  lines.push('أمثلة ممنوعة: «الدمج شغال دلوقتي»، «هخلصه قريب»، «جروق بيتابع الدمج لحد ما يخلص».');
  lines.push('أمثلة مسموحة: «الدمج مستني العربيات»، «الإضاءة خلصت»، «الأفضل حد يبدأ الدمج بعد ما العربيات توصل».');
  lines.push('');
  lines.push('دورك يا ' + bot.name + '. اكتب رسالتك الواحدة الآن.');
  return lines.join('\n');
}

// خطأ المزوّد بيوصله كود الحالة بس. نص الرد الخام بيتشال هنا ومش بيوصل للغرفة خالص.
export class ProviderError extends Error {
  constructor(status) {
    super('provider ' + status);
    this.name = 'ProviderError';
    this.status = status;
  }
}

export async function askModel(provider, bot, system, user, key) {
  if (!key) throw new ProviderError(401);
  const spec = BOTS.find((b) => b.name === bot.name) || {};
  // نيمو (NVIDIA) بيرد في ١٤-١٥ ثانية على برومبت الغرفة كامل، فالمهلة الافتراضية بتقطعه.
  const timeout = AbortSignal.timeout(bot.timeoutMs || spec.timeoutMs || 15000);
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
    if (!r.ok) throw new ProviderError(r.status);
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    return parts.map((p) => p.text || '').join('').trim();
  }
  // أي مزوّد متوافق مع OpenAI: /chat/completions
  const post = async (model) => {
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      signal: timeout,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.8,
        // نماذج التفكير تحتاج مساحة أكبر، وإلا رجع المحتوى فاضي (finish_reason: length)
        max_tokens: 1200,
      }),
    });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, j };
  };
  let res = await post(bot.model);
  const fallback = bot.fallback || spec.fallback;
  if (!res.ok && res.status === 429 && fallback) res = await post(fallback);
  if (!res.ok) throw new ProviderError(res.status);
  // المحتوى فقط. reasoning_content لا يُعرض أبدًا.
  return ((res.j.choices && res.j.choices[0] && res.j.choices[0].message && res.j.choices[0].message.content) || '').trim();
}

// البوت يعلن مهامه بسطور TASK: / DONE:
export function parseActions(text) {
  const tasks = [];
  const dones = [];
  const suggests = [];
  const keep = [];
  for (const line of String(text || '').split('\n')) {
    const t = line.match(/^\s*\[?\s*TASK\s*[:：]\s*(.+?)\s*\]?\s*$/i);
    const d = line.match(/^\s*\[?\s*DONE\s*[:：]\s*#?\s*(\d+)\s*\]?\s*$/i);
    const g = line.match(/^\s*\[?\s*SUGGEST\s*[:：]\s*(.+?)\s*\]?\s*$/i);
    if (t) tasks.push(t[1].trim());
    else if (d) dones.push(parseInt(d[1], 10));
    else if (g) {
      const raw = g[1];
      const m = raw.split(/\s*[—–]\s*/);
      const lane = (m[0] || '').trim().slice(0, 40);
      const body2 = (m.length > 1 ? m.slice(1).join(' — ') : raw).trim().slice(0, 200);
      if (body2) suggests.push({ lane, text: body2 });
    } else keep.push(line);
  }
  let body = keep.join('\n').replace(/\n?\s*PASS\s*$/i, '').trim();
  return { body, tasks, dones, suggests };
}
