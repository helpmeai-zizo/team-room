p='src/bots.js'; b=open(p,encoding='utf-8').read()
old="""export function systemPrompt(bot, topic) {
  return ["""
new="""export function systemPrompt(bot, topic, directive) {
  const lines = ["""
assert old in b
b=b.replace(old,new,1)
old2="""    '7) اكتب بنفس لغة آخر رسالة من مازن (عربي أو إنجليزي).',
  ].join('\\n');
}"""
new2="""    '7) اكتب بنفس لغة آخر رسالة من مازن (عربي أو إنجليزي).',
  ];
  if (directive) lines.push('', directive);
  return lines.join('\\n');
}"""
assert old2 in b
b=b.replace(old2,new2,1)
open(p,'w',encoding='utf-8').write(b)

p='src/worker.js'; s=open(p,encoding='utf-8').read()
def rw(a,c):
    global s; assert a in s, 'W MISS: '+a[:70]; s=s.replace(a,c,1)

# عدّ مرات السكوت المتتالية
rw("""// سبب مختصر للمزوّد""",
"""// كام دور ورا بعض البوت ده مرّهم من غير ما يتكلم؟ (كلام البوت التاني مش بيقطع السلسلة)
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

// سبب مختصر للمزوّد""")

old_block = """  let reply = '';
  try {
    const topic = (await getSetting(env, 'topic')) || DEFAULT_TOPIC;
    reply = await askModel(provider, bot, systemPrompt(bot, topic), userPrompt(bot, msgs.results.reverse(), tasks.results, laneRows.results), keys[provider.slug]);
  } catch (e) {"""
new_block = """  const topic = (await getSetting(env, 'topic')) || DEFAULT_TOPIC;
  const spec = BOTS.find((b) => b.name === bot.name) || {};
  const aliases = [bot.name].concat(spec.aliases || []);
  const lastHuman = await env.DB.prepare("SELECT body FROM messages WHERE kind = 'human' ORDER BY id DESC LIMIT 1").first();
  const mentioned = !!lastHuman && aliases.some((a) => String(lastHuman.body || '').toLowerCase().includes(String(a).toLowerCase()));
  const streak = await passStreak(env, bot);
  // مازن نادى عليه بالاسم، أو سكت كتير ورا بعض: لازم يتكلم. السكوت مش رد آمن.
  const mustSpeak = mentioned || streak >= 2;
  let directive = '';
  if (mentioned) directive = 'مازن ناداك بالاسم في آخر رسالة. لازم ترد عليه دلوقتي بجملة مفيدة. ممنوع تكتب PASS.';
  else if (streak >= 2) directive = 'أنت ساكت من ' + streak + ' أدوار ورا بعض. لازم تتكلم دلوقتي عن: ' + topic + '. جملة أو جملتين. ممنوع تكتب PASS.';

  let reply = '';
  let parsed = { body: '', tasks: [], dones: [] };
  for (let attempt = 0; attempt < (mustSpeak ? 2 : 1); attempt++) {
  try {
    reply = await askModel(provider, bot, systemPrompt(bot, topic, directive), userPrompt(bot, msgs.results.reverse(), tasks.results, laneRows.results), keys[provider.slug]);
  } catch (e) {"""
rw(old_block, new_block)

rw("""    await addMessage(env, 'النظام', 'system', '⚠️ ' + bot.name + ' مش قادر يرد: ' + providerReason(e));
    return { ran: true, bot: bot.name, error: true };
  }
  await clearProviderStalled(env, bot);
  const { body, tasks: newTasks, dones } = parseActions(reply);
  if (body) {
    const why = await repeatedAsk(env, bot, body);
    if (why) {
      await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
      return { ran: true, bot: bot.name, pass: true, dup: why };
    }
  }""",
"""    await addMessage(env, 'النظام', 'system', '⚠️ ' + bot.name + ' مش قادر يرد: ' + providerReason(e));
    return { ran: true, bot: bot.name, error: true };
  }
    parsed = parseActions(reply);
    if (parsed.body && !/^PASS$/i.test(parsed.body)) break;
    if (!mustSpeak) break;
    directive = 'لسه مطلوب منك تتكلم. اكتب ردك دلوقتي في جملة واحدة عن: ' + topic + '. ممنوع تكتب PASS.';
  }
  await clearProviderStalled(env, bot);
  const body = parsed.body, newTasks = parsed.tasks, dones = parsed.dones;
  if (body && !mustSpeak) {
    const why = await repeatedAsk(env, bot, body);
    if (why) {
      await addMessage(env, 'النظام', 'system', '… ' + bot.name + ' مرّر الدور');
      return { ran: true, bot: bot.name, pass: true, dup: why };
    }
  }""")
open(p,'w',encoding='utf-8').write(s)
print('worker speak ok')
