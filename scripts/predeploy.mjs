// بوّابة النشر: سكريبت الصفحة لازم يتحلّل قبل أي deploy.
// خطأ syntax هنا بيخلّي شاشة الدخول واقفة والصفحة ميتة (حصل مرة، واتصلح).
import { ROOM_HTML } from '../src/page.js';

const scripts = [...ROOM_HTML.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!scripts.length) {
  console.error('predeploy: مفيش سكريبت في الصفحة');
  process.exit(1);
}
for (const code of scripts) {
  try {
    new Function(code);
  } catch (e) {
    console.error('predeploy: سكريبت الصفحة مش بيتحلّل — ' + e.message);
    process.exit(1);
  }
}
console.log('predeploy: سكريبت الصفحة سليم (' + scripts.length + ' script, ' + scripts.reduce((n, s) => n + s.length, 0) + ' chars)');
