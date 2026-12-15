// بوّابة النشر. بتفشل (exit 1) مش بتنبّه.
// --locked (الافتراضي): الخصوصية إلزامية في [env.locked.vars] نفسها، والهدف لازم يطابق.
// --prep: نشر التحضير مرة واحدة، وبيرفض لو الغرفة اتفعّلت.
import { readFileSync } from 'node:fs';
import { ROOM_HTML } from '../src/page.js';

const prep = process.argv.includes('--prep');
const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const scripts = [...ROOM_HTML.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!scripts.length) { console.error('predeploy: مفيش سكريبت في الصفحة'); process.exit(1); }
for (const code of scripts) {
  try { new Function(code); } catch (e) { console.error('predeploy: سكريبت الصفحة مش بيتحلّل — ' + e.message); process.exit(1); }
}

const section = (head) => {
  const i = toml.indexOf(head);
  if (i < 0) return null;
  const rest = toml.slice(i + head.length);
  const next = rest.search(/\n\[/);
  return next < 0 ? rest : rest.slice(0, next);
};
const val = (block, key) => {
  if (!block) return null;
  const m = block.match(new RegExp(key + '\\s*=\\s*"([^"]*)"'));
  return m ? m[1] : null;
};

const topName = val(toml.split('\n[[', 1)[0], 'name');
const topDb = val(section('[[d1_databases]]'), 'database_id');
const lockName = val(section('[env.locked]'), 'name');
const lockDb = val(section('[[env.locked.d1_databases]]'), 'database_id');
const lockVars = section('[env.locked.vars]');
const lockReq = val(lockVars, 'PRIVATE_REQUIRED');

if (lockName !== topName) { console.error('predeploy: النشر المقفول بيستهدف وركر مختلف (' + lockName + ' ≠ ' + topName + '). اتوقف.'); process.exit(1); }
if (lockDb !== topDb) { console.error('predeploy: النشر المقفول بيستهدف قاعدة مختلفة (' + lockDb + ' ≠ ' + topDb + '). اتوقف.'); process.exit(1); }

if (!prep) {
  if (!lockVars) { console.error('predeploy: مفيش [env.locked.vars] — النشر المقفول مرفوض'); process.exit(1); }
  if (lockReq !== '1') {
    console.error('predeploy: [env.locked.vars] لازم PRIVATE_REQUIRED = "1". النشر اتوقف.');
    process.exit(1);
  }
} else {
  const prepReq = val(section('[vars]'), 'PRIVATE_REQUIRED');
  if (prepReq !== '0') { console.error('predeploy: نشر التحضير لازم [vars] PRIVATE_REQUIRED = "0". اتوقف.'); process.exit(1); }
}
console.log('predeploy: سليم (' + (prep ? 'prep' : 'locked') + '، وركر ' + topName + '، قاعدة ' + String(topDb).slice(0, 8) + '…)');
