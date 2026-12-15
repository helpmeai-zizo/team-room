// بوّابة النشر. بتفشل (exit 1) مش بتنبّه، في الحالتين:
// ١) سكريبت الصفحة لازم يتحلّل.
// ٢) النشر المقفول لازم يكون فيه PRIVATE_REQUIRED=1 في إعداد النشر نفسه.
import { readFileSync } from 'node:fs';
import { ROOM_HTML } from '../src/page.js';

const locked = process.argv.includes('--locked');
const scripts = [...ROOM_HTML.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!scripts.length) { console.error('predeploy: مفيش سكريبت في الصفحة'); process.exit(1); }
for (const code of scripts) {
  try { new Function(code); } catch (e) { console.error('predeploy: سكريبت الصفحة مش بيتحلّل — ' + e.message); process.exit(1); }
}

if (locked) {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  const block = toml.split('[env.locked]')[1];
  if (!block) { console.error('predeploy: مفيش إعداد [env.locked] — النشر المقفول مرفوض'); process.exit(1); }
  const m = block.match(/PRIVATE_REQUIRED\s*=\s*"([^"]*)"/);
  if (!m || m[1] !== '1') {
    console.error('predeploy: النشر المقفول لازم PRIVATE_REQUIRED = "1" في [env.locked.vars]. النشر اتوقف.');
    process.exit(1);
  }
  if (/\bPRIVATE_REQUIRED\s*=\s*"0"/.test(block)) {
    console.error('predeploy: PRIVATE_REQUIRED متساوي "0" في إعداد النشر المقفول. النشر اتوقف.');
    process.exit(1);
  }
}
console.log('predeploy: سليم (' + (locked ? 'locked' : 'prep') + '، ' + scripts[0].length + ' حرف سكريبت)');
