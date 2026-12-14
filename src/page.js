// واجهة الغرفة (صفحة واحدة) + صفحة الإدارة.
const STYLE = `
:root{--bg:#0b1020;--panel:#121a33;--panel2:#182246;--text:#eaf0ff;--muted:#8fa0c8;--accent:#4f7cff;--gem:#3ea6ff;--groq:#ff9d4d;--ok:#2ecc71;--line:#22305a}
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%}
body{background:radial-gradient(1200px 600px at 80% -10%,#1b2a5e 0%,var(--bg) 60%);color:var(--text);font-family:system-ui,"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl}
.hidden{display:none!important}
.overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,10,24,.92);z-index:50}
.card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px;width:100%;max-width:380px;box-shadow:0 20px 60px rgba(0,0,0,.45)}
.card h1{margin:0 0 8px;font-size:22px}
.card p{margin:0 0 14px;color:var(--muted);font-size:14px;line-height:1.6}
.card input{width:100%;padding:13px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;margin-bottom:10px}
.card button{width:100%;padding:13px;border-radius:12px;border:0;background:var(--accent);color:#fff;font-size:16px;font-weight:600}
.hint{font-size:12px!important;color:var(--muted);margin-top:12px!important}
#app{display:flex;flex-direction:column;height:100dvh;max-width:760px;margin:0 auto}
header{display:flex;flex-direction:column;gap:8px;padding:12px 14px 8px;border-bottom:1px solid var(--line);background:rgba(11,16,32,.85);backdrop-filter:blur(8px)}
.title{display:flex;align-items:center;gap:8px}
.title h1{font-size:17px;margin:0;font-weight:700}
.dot{width:9px;height:9px;border-radius:50%;background:#666}
.dot.on{background:var(--ok);box-shadow:0 0 8px var(--ok)}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font-size:12px;padding:3px 9px;border-radius:999px;background:var(--panel2);border:1px solid var(--line);color:var(--muted)}
.chip.bot{color:var(--text);border-color:#33457a}
.chip.bot.gem{box-shadow:inset 0 0 0 1px rgba(62,166,255,.4)}
.chip.bot.groq{box-shadow:inset 0 0 0 1px rgba(255,157,77,.4)}
.board{border-bottom:1px solid var(--line);background:rgba(18,26,51,.6);padding:8px 14px}
.board-toggle{background:none;border:0;color:var(--text);font-size:14px;font-weight:600;padding:4px 0;cursor:pointer}
.board-toggle span{background:var(--accent);color:#fff;border-radius:999px;padding:1px 8px;font-size:12px;margin-inline-start:4px}
.tasklist{display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:24vh;overflow:auto}
.task{display:flex;align-items:center;gap:8px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:13px}
.task .t{flex:1;min-width:0;line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.task .who{color:var(--muted);font-size:11px;white-space:nowrap}
.task .st{flex:0 0 auto;border:0;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer}
.st.open{background:#2a3560;color:#c9d6ff}
.st.doing{background:#4a3a12;color:#ffd479}
.st.done{background:#123a24;color:#7ee2a8}
.task.done .t{text-decoration:line-through;color:var(--muted)}
.addtask{display:flex;gap:6px;margin-top:8px}
.addtask input{flex:1;padding:9px 11px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--text);font-size:14px}
.addtask button{padding:9px 14px;border-radius:10px;border:0;background:var(--panel2);color:var(--text);font-size:14px;border:1px solid var(--line)}
.messages{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.msg{max-width:88%;padding:9px 12px;border-radius:14px;background:var(--panel);border:1px solid var(--line);font-size:15px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
.msg .meta{font-size:11px;color:var(--muted);margin-bottom:3px;display:flex;gap:6px;align-items:center}
.msg.me{background:#1d2c5c;border-color:#2f4480}
.msg.bot{align-self:flex-end}
.msg.bot.gem{border-color:rgba(62,166,255,.45)}
.msg.bot.groq{border-color:rgba(255,157,77,.45)}
.msg.sys{align-self:center;background:transparent;border:0;color:var(--muted);font-size:12px;text-align:center;max-width:100%}
footer{border-top:1px solid var(--line);padding:8px 12px calc(10px + env(safe-area-inset-bottom));background:rgba(11,16,32,.92)}
.mentions{display:flex;gap:6px;margin-bottom:6px}
.mentions button{font-size:12px;padding:4px 10px;border-radius:999px;background:var(--panel2);border:1px solid var(--line);color:var(--muted)}
.composer{display:flex;gap:8px;align-items:flex-end}
.composer textarea{flex:1;resize:none;max-height:120px;padding:11px 12px;border-radius:14px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;font-family:inherit;line-height:1.5}
.composer button{padding:11px 16px;border-radius:14px;border:0;background:var(--accent);color:#fff;font-size:15px;font-weight:600}
.composer button:disabled{opacity:.5}
.typing{font-size:12px;color:var(--muted);padding:0 14px 6px}
@media (min-width:900px){
  #app{max-width:1080px;display:grid;grid-template-columns:330px 1fr;grid-template-rows:auto 1fr auto;
       grid-template-areas:"head head" "board main" "board foot";height:100dvh}
  header{grid-area:head}
  .board{grid-area:board;border-bottom:0;border-inline-end:1px solid var(--line);overflow:auto;padding:12px 14px}
  .messages{grid-area:main}
  .typing{display:none}
  footer{grid-area:foot}
  .tasklist{max-height:none}
}
`;

export const ROOM_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>غرفة الفريق</title>
<style>${STYLE}</style>
</head>
<body>
<div id="join" class="overlay">
  <div class="card">
    <h1>غرفة الفريق</h1>
    <p>اكتب اسمك وادخل. مفيش كلمة سر ومفيش تسجيل — الاسم هو هويتك في الغرفة.</p>
    <input id="codeInput" type="password" placeholder="كود الغرفة" autocomplete="off">
    <input id="nameInput" maxlength="24" placeholder="اسمك" autocomplete="off">
    <button id="joinBtn">دخول الغرفة</button>
    <p class="hint" id="gateMsg"></p>
    <p class="hint">جوه الغرفة بوتان: جيميناي وجروق. اكتب رسالة، وهم هيتكلموا مع بعض ويقسّموا المهام، وانت القائد.</p>
  </div>
</div>

<div id="app" class="hidden">
  <header>
    <div class="title"><span class="dot" id="conn"></span><h1>غرفة الفريق</h1></div>
    <div id="online" class="chips"></div>
  </header>
  <section class="board">
    <button class="board-toggle" id="boardToggle">📋 لوحة المهام <span id="taskCount">0</span></button>
    <div id="taskList" class="tasklist"></div>
    <div class="addtask">
      <input id="taskInput" maxlength="200" placeholder="مهمة جديدة...">
      <button id="taskBtn">أضف</button>
    </div>
  </section>
  <main id="messages" class="messages"></main>
  <div class="typing" id="typing"></div>
  <footer>
    <div class="mentions">
      <button data-mention="@جيميناي ">@جيميناي</button>
      <button data-mention="@جروق ">@جروق</button>
    </div>
    <div class="composer">
      <textarea id="input" rows="1" placeholder="اكتب رسالتك..."></textarea>
      <button id="send">إرسال</button>
    </div>
  </footer>
</div>

<script>
(function(){
  var st = { name: localStorage.getItem('room_name') || '', code: localStorage.getItem('room_code') || '',
             client: localStorage.getItem('room_client') || '', pending: 0, busy: false, lastKey: '' };
  if(!st.client){
    st.client = 'c' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('room_client', st.client);
  }
  function hdr(){ return {'content-type':'application/json', 'x-room-code': st.code, 'x-client': st.client}; }
  function gate(msg){
    $('join').classList.remove('hidden'); $('app').classList.add('hidden');
    $('gateMsg').textContent = msg || '';
  }
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function time(iso){ try { return new Date(iso).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}); } catch(e){ return ''; } }

  function join(){
    var n = $('nameInput').value.trim();
    var c = $('codeInput').value.trim() || st.code;
    if(!c){ $('gateMsg').textContent = 'اكتب كود الغرفة الأول'; $('codeInput').focus(); return; }
    if(!n){ $('nameInput').focus(); return; }
    st.code = c;
    fetch('/api/join',{method:'POST',headers:hdr(),body:JSON.stringify({name:n, client:st.client})})
      .then(function(r){ return r.json(); })
      .then(function(j){
        if(j.error === 'code'){ $('gateMsg').textContent = 'كود الغرفة غلط'; return; }
        if(j.error){ $('gateMsg').textContent = j.error; return; }
        st.name = j.name;
        localStorage.setItem('room_name', j.name);
        localStorage.setItem('room_code', st.code);
        $('gateMsg').textContent = '';
        $('join').classList.add('hidden'); $('app').classList.remove('hidden');
        load();
      });
  }

  function render(state){
    var key = state.messages.map(function(m){ return m.id; }).join(',') + '|' + state.tasks.map(function(t){ return t.id+':'+t.status; }).join(',') + '|' + state.online.map(function(o){ return o.name; }).join(',');
    if(key === st.lastKey) { st.pending = state.pending; return; }
    st.lastKey = key; st.pending = state.pending;

    var box = $('messages');
    var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    var html = '';
    state.messages.forEach(function(m){
      if(m.kind === 'system'){ html += '<div class="msg sys">' + esc(m.body) + '</div>'; return; }
      var cls = 'msg ' + (m.kind === 'bot' ? 'bot ' + (m.sender === 'جيميناي' ? 'gem' : 'groq') : (m.sender === st.name ? 'me' : ''));
      html += '<div class="' + cls + '"><div class="meta"><b>' + esc(m.sender) + '</b> · ' + time(m.created_at) + '</div>' + esc(m.body) + '</div>';
    });
    box.innerHTML = html;
    if(nearBottom) box.scrollTop = box.scrollHeight;

    var chips = state.online.map(function(o){
      var c = o.kind === 'bot' ? (o.name === 'جيميناي' ? 'chip bot gem' : 'chip bot groq') : 'chip';
      return '<span class="' + c + '">' + (o.kind === 'bot' ? '🤖 ' : '🟢 ') + esc(o.name) + '</span>';
    });
    state.bots.forEach(function(b){ if(!b.ready){ chips.push('<span class="chip">⚠️ ' + esc(b.name) + ' بدون مفتاح</span>'); } });
    $('online').innerHTML = chips.join('');

    var tasks = state.tasks;
    $('taskCount').textContent = tasks.filter(function(t){ return t.status !== 'done'; }).length;
    $('taskList').innerHTML = tasks.map(function(t){
      return '<div class="task ' + t.status + '"><span class="t">#' + t.id + ' ' + esc(t.title) + '</span><span class="who">' + esc(t.assignee || '—') + '</span>' +
        '<button class="st ' + t.status + '" data-id="' + t.id + '" data-next="' + (t.status === 'open' ? 'doing' : (t.status === 'doing' ? 'done' : 'open')) + '">' +
        (t.status === 'open' ? 'مفتوحة' : (t.status === 'doing' ? 'شغال عليها' : 'خلصت')) + '</button></div>';
    }).join('') || '<div class="task"><span class="t">مفيش مهام لسه. اكتب مهمة أو اطلب من البوتات تقسّم الشغل.</span></div>';

    $('typing').textContent = state.pending > 0 ? 'البوتات بتتكلم...' : '';
  }

  function load(){
    var q = st.name ? ('?name=' + encodeURIComponent(st.name)) : '';
    return fetch('/api/state' + q, {headers: hdr()}).then(function(r){
      if(r.status === 401){ gate('اكتب كود الغرفة علشان تدخل'); return null; }
      return r.json();
    }).then(function(j){
      if(!j) return null;
      $('conn').classList.add('on');
      render(j);
      if(j.pending > 0 && !st.busy) tickLoop();
      return j;
    }).catch(function(){ $('conn').classList.remove('on'); });
  }

  function tickLoop(){
    st.busy = true;
    var n = 0;
    function step(){
      if(st.pending <= 0 || n >= 8){ st.busy = false; return; }
      n++;
      fetch('/api/tick',{method:'POST',headers:hdr()}).then(function(r){ return r.json(); }).then(function(j){
        return load().then(function(){
          if(j.idle || j.error){ st.busy = false; return; }
          setTimeout(step, 300);
        });
      }).catch(function(){ st.busy = false; });
    }
    step();
  }

  function send(){
    var t = $('input').value.trim();
    if(!t || !st.name) return;
    $('input').value = ''; $('input').style.height = 'auto';
    fetch('/api/say',{method:'POST',headers:hdr(),body:JSON.stringify({name:st.name, body:t, client:st.client})})
      .then(function(r){ return r.json(); })
      .then(function(j){
        if(j && j.error){ $('typing').textContent = j.message || 'مش قادر أبعت دلوقتي'; return load(); }
        return load().then(function(){ setTimeout(load, 1200); });
      });
  }

  function addTask(){
    var t = $('taskInput').value.trim();
    if(!t) return;
    $('taskInput').value = '';
    fetch('/api/task',{method:'POST',headers:hdr(),body:JSON.stringify({title:t})})
      .then(function(){ load(); });
  }

  document.addEventListener('click', function(e){
    var t = e.target;
    if(t.id === 'joinBtn') join();
    if(t.id === 'send') send();
    if(t.id === 'taskBtn') addTask();
    if(t.dataset && t.dataset.mention){ $('input').value = t.dataset.mention + $('input').value; $('input').focus(); }
    if(t.dataset && t.dataset.id && t.classList.contains('st')){
      fetch('/api/task/status',{method:'POST',headers:hdr(),body:JSON.stringify({id:Number(t.dataset.id), status:t.dataset.next})})
        .then(function(){ st.lastKey=''; load(); });
    }
    if(t.id === 'boardToggle'){ var l = $('taskList'); l.style.display = (l.style.display === 'none' ? 'flex' : 'none'); }
  });
  $('nameInput').addEventListener('keydown', function(e){ if(e.key === 'Enter') join(); });
  $('input').addEventListener('keydown', function(e){ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
  $('input').addEventListener('input', function(e){ e.target.style.height='auto'; e.target.style.height = Math.min(e.target.scrollHeight,120) + 'px'; });
  $('taskInput').addEventListener('keydown', function(e){ if(e.key === 'Enter') addTask(); });

  if(st.name && st.code){ $('join').classList.add('hidden'); $('app').classList.remove('hidden'); }
  load(); setInterval(load, 2500);
})();
</script>
</body>
</html>`;

export const ADMIN_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>إدارة غرفة الفريق</title>
<style>${STYLE}
body{padding:24px}
.wrap{max-width:520px;margin:0 auto}
label{display:block;font-size:13px;color:var(--muted);margin:14px 0 6px}
.wrap input{width:100%;padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:15px}
.wrap button{margin-top:16px;width:100%;padding:13px;border-radius:12px;border:0;background:var(--accent);color:#fff;font-size:16px;font-weight:600}
#msg{margin-top:14px;font-size:14px;color:var(--muted);line-height:1.6}
</style>
</head>
<body>
<div class="wrap card">
  <h1>إدارة الغرفة</h1>
  <p>هنا تحط مفاتيح الموديلات. المفاتيح بتتخزن على السيرفر ومش بتوصل للمتصفح أبدًا.</p>
  <label>كود الإدارة</label>
  <input id="code" type="password" placeholder="كود الإدارة">
  <label>مفتاح جيميناي (Google AI Studio)</label>
  <input id="gemini" placeholder="AIza...">
  <label>مفتاح جروق (Groq Console)</label>
  <input id="groq" placeholder="gsk_...">
  <button id="save">حفظ المفاتيح</button>
  <div id="msg"></div>
</div>
<script>
(function(){
  function $(id){ return document.getElementById(id); }
  fetch('/api/health').then(function(r){ return r.json(); }).then(function(j){
    $('msg').textContent = 'الحالة الآن: جيميناي ' + (j.gemini ? 'مفعّل ✅' : 'ناقص ❌') + ' · جروق ' + (j.groq ? 'مفعّل ✅' : 'ناقص ❌');
  });
  $('save').addEventListener('click', function(){
    var body = {};
    if($('gemini').value.trim()) body.gemini = $('gemini').value.trim();
    if($('groq').value.trim()) body.groq = $('groq').value.trim();
    fetch('/api/admin/keys',{method:'POST',headers:{'content-type':'application/json','x-admin-code':$('code').value},body:JSON.stringify(body)})
      .then(function(r){ return r.json(); })
      .then(function(j){
        if(j.error){ $('msg').textContent = '❌ ' + j.error; return; }
        $('gemini').value = ''; $('groq').value = '';
        $('msg').textContent = '✅ اتحفظ. جيميناي ' + (j.gemini ? 'مفعّل' : 'ناقص') + ' · جروق ' + (j.groq ? 'مفعّل' : 'ناقص');
      });
  });
})();
</script>
</body>
</html>`;
