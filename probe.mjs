import { readFileSync } from 'node:fs';
import { BOTS, systemPrompt, userPrompt } from './src/bots.js';
const key = readFileSync('/home/sandbox/.vault/nvidia-api-key-a8b9aa/password', 'utf8').trim();
const st = await (await fetch('https://team-room.mazenomar1973.workers.dev/api/state', {
  headers: { 'x-room-code': 'room-BwAqSrfh', 'x-client': 'probe' },
})).json();
const bot = BOTS.find((b) => b.id === 'nvidia');
const sys = systemPrompt(bot, st.topic, '');
const usr = userPrompt(bot, (st.messages || []).slice(-20), st.tasks || [], st.lanes || []);
console.log('prompt chars', sys.length, usr.length);
for (let i = 0; i < 3; i++) {
  const t0 = Date.now();
  const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify({ model: bot.model, messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }], temperature: 0.8, max_tokens: 1200 }),
  });
  const j = await r.json();
  const c = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  console.log('run', i + 1, 'status', r.status, 'ms', Date.now() - t0, 'content_len', c.length, 'finish', j.choices && j.choices[0] && j.choices[0].finish_reason);
  console.log('  text:', c.replace(/\s+/g, ' ').slice(0, 200));
}
