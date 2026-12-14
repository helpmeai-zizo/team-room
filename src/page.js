// واجهة الغرفة: لوحة lanes + خطوات حية + دردشة.
const STYLE = `
:root{--bg:#080c16;--panel:#0f1729;--panel2:#16213a;--panel3:#1b2847;--text:#eaf0ff;--muted:#8b9ac0;--accent:#5b8cff;--gem:#3ea6ff;--groq:#ff9d4d;--ok:#2ecc71;--warn:#ffb84d;--idle:#7c8bb0;--bad:#ff6b6b;--line:#1d2a47}
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%}
body{background:radial-gradient(1100px 520px at 85% -10%,#16264f 0%,var(--bg) 62%);color:var(--text);font-family:system-ui,"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;-webkit-font-smoothing:antialiased}
.hidden{display:none!important}
.overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,8,16,.94);z-index:50}
.card{background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:24px;width:100%;max-width:390px;box-shadow:0 24px 70px rgba(0,0,0,.5)}
.card h1{margin:0 0 8px;font-size:23px;letter-spacing:-.2px}
.card p{margin:0 0 14px;color:var(--muted);font-size:14px;line-height:1.7}
.card input{width:100%;padding:13px 14px;border-radius:13px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;margin-bottom:10px;font-family:inherit}
.card button{width:100%;padding:13px;border-radius:13px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:16px;font-weight:700;font-family:inherit}
.hint{font-size:12.5px!important;color:var(--muted);margin-top:12px!important}
#app{display:flex;flex-direction:column;height:100dvh;max-width:1120px;margin:0 auto;width:100%}
header{display:flex;flex-direction:column;gap:9px;padding:12px 16px 10px;border-bottom:1px solid var(--line);background:rgba(8,12,22,.88);backdrop-filter:blur(10px)}
.title{display:flex;align-items:center;gap:9px}
.title h1{font-size:17px;margin:0;font-weight:800;letter-spacing:-.2px}
.dot{width:9px;height:9px;border-radius:50%;background:#4a5570}
.dot.on{background:var(--ok);box-shadow:0 0 10px var(--ok)}
.pause{margin-inline-start:auto;font-size:12px;padding:7px 12px;border-radius:999px;border:1px solid var(--line);background:var(--panel2);color:var(--text);cursor:pointer;font-family:inherit}
.pause.on{background:#4a3a12;color:#ffd479;border-color:#6b551c}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font-size:12px;padding:4px 10px;border-radius:999px;background:var(--panel2);border:1px solid var(--line);color:var(--muted)}
.chip.bot{color:var(--text)}
.tabs{display:flex;gap:8px;padding:10px 16px 0}
.tabs button{flex:1;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--muted);font-family:inherit;font-size:14px;font-weight:700}
.tabs button.on{background:var(--panel3);color:var(--text);border-color:#2c4275}
.view{flex:1;min-height:0;display:flex;flex-direction:column}
.lanes{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px 16px;min-width:0;overflow-x:hidden}
.lane{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:7px;min-height:96px;min-width:0}
.lane .top{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.lane .nm{font-weight:800;font-size:14.5px}
.pill{font-size:11px;padding:3px 9px;border-radius:999px;font-weight:700;margin-inline-start:auto;white-space:nowrap}
.pill.work{background:#12345a;color:#7fc4ff}
.pill.wait{background:#2a2f47;color:#a9b6d8}
.pill.done{background:#123a24;color:#7ee2a8}
.pill.stop{background:#3a1a1a;color:#ff9b9b}
.pill.stall{background:#3a2a12;color:#ffc078}
.lane .now{font-size:13px;color:var(--text);line-height:1.55;opacity:.92;overflow-wrap:anywhere}
.lane .ago{font-size:11px;color:var(--muted);margin-top:auto}
.assign{display:flex;gap:6px;padding:10px 16px 0}
.assign input{flex:1;min-width:0;padding:9px 11px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:14px;font-family:inherit}
.assign select,.radd select{padding:9px 8px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:13px;font-family:inherit}
.assign button,.radd button{padding:9px 13px;border-radius:11px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:13.5px;font-weight:700;font-family:inherit}
.roster{margin:10px 16px 0;border:1px solid var(--line);border-radius:14px;background:var(--panel)}
.roster summary{padding:10px 12px;font-size:13px;font-weight:700;cursor:pointer;display:flex;gap:8px;align-items:center;list-style:none}
.roster summary::-webkit-details-marker{display:none}
.roster summary .cnt{margin-inline-start:auto;font-size:11.5px;color:var(--muted);font-weight:600}
.rlist{display:flex;flex-direction:column;gap:6px;padding:0 12px 10px}
.rrow{display:flex;gap:8px;align-items:center;font-size:13px}
.rrow .rm{color:var(--muted);font-size:11px}
.rrow button{margin-inline-start:auto;font-size:11px;padding:4px 9px;border-radius:999px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-family:inherit}
.radd{display:flex;gap:6px;padding:0 12px 10px;flex-wrap:wrap}
.radd input{flex:1;min-width:70px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:13px;font-family:inherit}
.rnote{padding:0 12px 10px;font-size:11.5px;color:var(--muted);line-height:1.65}
.lstop{font-size:11px;padding:4px 9px;border-radius:999px;border:1px solid var(--line);background:var(--panel3);color:var(--text);font-family:inherit;margin-inline-start:6px}
.lstop.on{background:#3a1a1a;color:#ff9b9b;border-color:#5c2626}
.feed{flex:1;min-height:110px;overflow-y:auto;padding:4px 16px 16px}
.feed h2,.chatview h2{font-size:12px;color:var(--muted);margin:10px 0 8px;font-weight:700;letter-spacing:.2px}
.step{display:flex;gap:9px;padding:8px 0;border-bottom:1px dashed rgba(45,62,100,.5);font-size:13.5px;line-height:1.55}
.step .who{color:var(--gem);font-weight:700;white-space:nowrap}
.step .tm{color:var(--muted);font-size:11px;white-space:nowrap;margin-inline-start:auto}
.messages{flex:1;overflow-y:auto;padding:12px 16px;display:flex;flex-direction:column;gap:9px}
.msg{max-width:88%;padding:9px 12px;border-radius:15px;background:var(--panel);border:1px solid var(--line);font-size:14.5px;line-height:1.65;white-space:pre-wrap;word-break:break-word}
.msg .meta{font-size:11px;color:var(--muted);margin-bottom:3px}
.msg.me{align-self:flex-start;background:#1a2a52;border-color:#2c4275}
.msg.bot{align-self:flex-end}
.msg.bot.gem{border-color:rgba(62,166,255,.4)}
.msg.bot.groq{border-color:rgba(255,157,77,.4)}
.msg.sys{align-self:center;background:transparent;border:0;color:var(--muted);font-size:12px;text-align:center}
footer{border-top:1px solid var(--line);padding:8px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(8,12,22,.94)}
.composer{display:flex;gap:8px;align-items:flex-end}
.composer textarea{flex:1;resize:none;max-height:110px;padding:11px 13px;border-radius:15px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;font-family:inherit;line-height:1.5}
.composer button{padding:11px 17px;border-radius:15px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:15px;font-weight:700;font-family:inherit}
.typing{font-size:12px;color:var(--muted);padding:0 16px 6px}
@media (min-width:900px){
  #app{display:grid;grid-template-columns:1fr 420px;grid-template-rows:auto 1fr;grid-template-areas:"head head" "chat board";height:100dvh}
  header{grid-area:head}
  .tabs{display:none}
  .boardview{grid-area:board;border-inline-start:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
  .chatview{grid-area:chat;display:flex;flex-direction:column;min-height:0}
  .lanes{grid-template-columns:1fr 1fr;max-height:44vh;overflow-y:auto;align-content:start}
}
@media (max-width:899px){
  .boardview,.chatview{flex:1;min-height:0}
  .boardview{display:none}
  .boardview.on{display:flex}
  .chatview.off{display:none}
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
    <p>اكتب كود الغرفة واسمك. مفيش تسجيل ولا كلمة سر — الكود بيتحفظ في المتصفح بعد أول مرة.</p>
    <input id="codeInput" type="password" placeholder="كود الغرفة" autocomplete="off">
    <input id="nameInput" maxlength="24" placeholder="اسمك" autocomplete="off">
    <button id="joinBtn">دخول الغرفة</button>
    <p class="hint" id="gateMsg"></p>
    <p class="hint">اللوحة بتوريك كل lane شغال على إيه، والخطوات بتتكتب أول ما تحصل. والدردشة تحت.</p>
  </div>
</div>

<div id="app" class="hidden">
  <header>
    <div class="title">
      <span class="dot" id="conn"></span>
      <h1>غرفة الفريق</h1>
      <button id="pauseBtn" class="pause">⏸ إيقاف البوتات</button>
    </div>
    <div id="online" class="chips"></div>
  </header>

  <div class="tabs">
    <button id="tabBoard" class="on">📋 اللوحة</button>
    <button id="tabChat">💬 الدردشة</button>
  </div>

  <section class="view boardview on" id="boardview">
    <div class="assign">
      <input id="assignText" maxlength="200" placeholder="مهمة لمين؟ اكتب المهمة...">
      <select id="assignLane"></select>
      <button id="assignBtn">كلّف</button>
    </div>
    <div id="lanes" class="lanes"></div>
    <details class="roster" id="roster">
      <summary>🧠 الذكاءات في الغرفة <span class="cnt" id="rosterCount"></span></summary>
      <div class="rlist" id="rosterList"></div>
      <div class="radd">
        <input id="botName" maxlength="24" placeholder="اسم البوت">
        <select id="botProvider"><option value="gemini">Gemini</option><option value="groq">Groq</option></select>
        <input id="botModel" maxlength="80" placeholder="اسم الموديل">
        <button id="botAdd">أضف</button>
      </div>
      <div class="rnote" id="rosterNote"></div>
    </details>
    <div class="feed" id="feed">
      <h2>الخطوات</h2>
      <div id="steps"></div>
    </div>
  </section>

  <section class="view chatview off" id="chatview">
    <main class="messages" id="messages"></main>
    <div class="typing" id="typing"></div>
    <footer>
      <div class="composer">
        <textarea id="input" rows="1" placeholder="اكتب رسالتك... (اكتب وقف لو عايز توقّفهم)"></textarea>
        <button id="send">إرسال</button>
      </div>
    </footer>
  </section>
</div>

<script>
(function(){
  var st = { name: localStorage.getItem('room_name') || '', code: localStorage.getItem('room_code') || '',
             client: localStorage.getItem('room_client') || '', paused: false, pending: 0, busy: false, key: '' };
  if(!st.client){ st.client = 'c' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('room_client', st.client); }
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function hdr(){ return {'content-type':'application/json','x-room-code':st.code,'x-client':st.client}; }
  function gate(m){ $('join').classList.remove('hidden'); $('app').classList.add('hidden'); $('gateMsg').textContent = m || ''; }
  function hm(iso){ try{ return new Date(iso).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}); }catch(e){ return ''; } }
  function ago(ts){
    var s = Math.floor((Date.now() - ts)/1000);
    if(s < 60) return 'دلوقتي';
    var m = Math.floor(s/60); if(m < 60) return 'منذ ' + m + ' د';
    var h = Math.floor(m/60); if(h < 24) return 'منذ ' + h + ' س';
    return 'منذ ' + Math.floor(h/24) + ' يوم';
  }
  var STATUS = { 'شغال':'work', 'مستني':'wait', 'خلص':'done', 'واقف':'stop' };

  function renderLanes(lanes){
    var out = '';
    for(var i=0;i<lanes.length;i++){
      var L = lanes[i];
      var stale = (L.status === 'شغال') && (Date.now() - L.updated_at > 15*60*1000);
      var cls = stale ? 'stall' : (STATUS[L.status] || 'wait');
      var label = stale ? 'متوقف؟' : L.status;
      out += '<div class="lane"><div class="top"><span class="nm">' + esc(L.name) + '</span>' +
             '<span class="pill ' + cls + '">' + esc(label) + '</span>' +
             '<button class="lstop' + (L.stopped ? ' on' : '') + '" data-lane="' + esc(L.name) + '" data-stop="' + (L.stopped ? '0' : '1') + '">' +
             (L.stopped ? '▶ تشغيل' : '⏹ إيقاف') + '</button></div>' +
             '<div class="now">' + (L.now ? esc(L.now) : '<span style="color:var(--muted)">مفيش تحديث لسه</span>') + '</div>' +
             (L.now ? '<div class="ago">' + ago(L.updated_at) + '</div>' : '') + '</div>';
    }
    return out || '<div class="lane"><div class="now" style="color:var(--muted)">مفيش lanes لسه.</div></div>';
  }

  function renderSteps(steps){
    if(!steps.length) return '<div class="step" style="color:var(--muted);border:0">مفيش خطوات لسه. أول ما أي lane يبدأ هيكتب هنا.</div>';
    return steps.map(function(s){
      return '<div class="step"><span class="who">' + esc(s.lane) + '</span><span>' + esc(s.body) + '</span><span class="tm">' + hm(s.created_at) + '</span></div>';
    }).join('');
  }

  function renderMessages(msgs){
    return msgs.map(function(m){
      if(m.kind === 'system') return '<div class="msg sys">' + esc(m.body) + '</div>';
      var cls = 'msg ' + (m.kind === 'bot' ? 'bot ' + (m.sender === 'جيميناي' ? 'gem' : 'groq') : (m.sender === st.name ? 'me' : ''));
      return '<div class="' + cls + '"><div class="meta"><b>' + esc(m.sender) + '</b> · ' + hm(m.created_at) + '</div>' + esc(m.body) + '</div>';
    }).join('');
  }

  function render(s){
    st.paused = !!s.paused; st.pending = s.pending || 0;
    var key = (s.messages.length ? s.messages[s.messages.length-1].id : 0) + '|' + s.steps.length + '|' +
              s.lanes.map(function(l){ return l.name + l.status + l.updated_at; }).join(',') + '|p' + (s.paused?1:0) + '|' + s.online.length;
    if(key !== st.key){
      st.key = key;
      $('lanes').innerHTML = renderLanes(s.lanes || []);
      var sel = $('assignLane'), keep = sel.value;
      sel.innerHTML = (s.lanes || []).map(function(l){ return '<option>' + esc(l.name) + '</option>'; }).join('');
      if(keep) sel.value = keep;
      var roster = s.roster || [];
      $('rosterCount').textContent = roster.length + ' من ' + (s.maxBots || 4) + ' بوتات';
      $('rosterList').innerHTML = roster.map(function(b){
        return '<div class="rrow"><b>' + esc(b.name) + '</b><span class="rm">' + esc(b.provider) + ' · ' + esc(b.model) + '</span>' +
               '<button data-bot="' + b.id + '">' + (b.enabled ? 'إيقاف' : 'تشغيل') + '</button>' +
               '<button data-remove="' + b.id + '" style="color:#ff9b9b">حذف</button></div>';
      }).join('');
      $('rosterNote').textContent = roster.length >= (s.maxBots || 4)
        ? 'الحد ' + (s.maxBots || 4) + ' بوتات على المفتاحين اللي عندنا (جيميناي وجروق). لو عايز أكتر، محتاجين مفتاح جديد.'
        : 'المتاح: ' + (s.maxBots || 4) + ' بوتات على المفتاحين اللي عندنا. البوت الجديد بياخد دوره في الردود.';
      $('steps').innerHTML = renderSteps(s.steps || []);
      var box = $('messages');
      var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
      box.innerHTML = renderMessages(s.messages || []);
      if(nearBottom) box.scrollTop = box.scrollHeight;
      var chips = (s.online || []).map(function(o){
        return '<span class="chip' + (o.kind === 'bot' ? ' bot' : '') + '">' + (o.kind === 'bot' ? '🤖 ' : '🟢 ') + esc(o.name) + '</span>';
      });
      (s.bots || []).forEach(function(b){ if(!b.ready) chips.push('<span class="chip">⚠️ ' + esc(b.name) + ' بدون مفتاح</span>'); });
      $('online').innerHTML = chips.join('');
    }
    var pb = $('pauseBtn');
    pb.textContent = st.paused ? '▶ تشغيل البوتات' : '⏸ إيقاف البوتات';
    pb.className = 'pause' + (st.paused ? ' on' : '');
    $('typing').textContent = st.paused ? 'البوتات موقوفة.' : (st.pending > 0 ? 'البوتات بتتكلم...' : '');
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
      if(j.pending > 0 && !st.busy && !j.paused) tick();
      return j;
    }).catch(function(){ $('conn').classList.remove('on'); });
  }

  function tick(){
    st.busy = true; var n = 0;
    function step(){
      if(st.pending <= 0 || n >= 8){ st.busy = false; return; }
      n++;
      fetch('/api/tick',{method:'POST',headers:hdr()}).then(function(r){ return r.json(); }).then(function(j){
        return load().then(function(){ if(j.idle || j.error){ st.busy = false; return; } setTimeout(step, 300); });
      }).catch(function(){ st.busy = false; });
    }
    step();
  }

  function join(){
    var n = $('nameInput').value.trim();
    var c = $('codeInput').value.trim() || st.code;
    if(!c){ $('gateMsg').textContent = 'اكتب كود الغرفة الأول'; $('codeInput').focus(); return; }
    if(!n){ $('nameInput').focus(); return; }
    st.code = c;
    fetch('/api/join',{method:'POST',headers:hdr(),body:JSON.stringify({name:n, client:st.client})}).then(function(r){ return r.json(); }).then(function(j){
      if(j.error === 'code'){ $('gateMsg').textContent = 'كود الغرفة غلط'; return; }
      if(j.error){ $('gateMsg').textContent = j.error; return; }
      st.name = j.name; localStorage.setItem('room_name', j.name); localStorage.setItem('room_code', st.code);
      $('gateMsg').textContent = ''; $('join').classList.add('hidden'); $('app').classList.remove('hidden'); load();
    });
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

  function showTab(which){
    var board = which === 'board';
    $('tabBoard').className = board ? 'on' : '';
    $('tabChat').className = board ? '' : 'on';
    $('boardview').className = 'view boardview' + (board ? ' on' : '');
    $('chatview').className = 'view chatview' + (board ? ' off' : '');
  }

  document.addEventListener('click', function(e){
    var t = e.target;
    if(t.id === 'joinBtn') join();
    if(t.id === 'send') send();
    if(t.id === 'tabBoard') showTab('board');
    if(t.id === 'tabChat') showTab('chat');
    if(t.dataset && t.dataset.lane && t.dataset.stop !== undefined){
      fetch('/api/lane',{method:'POST',headers:hdr(),body:JSON.stringify({lane:t.dataset.lane, stopped: t.dataset.stop === '1'})}).then(function(){ st.key=''; return load(); });
    }
    if(t.dataset && t.dataset.remove){
      if(confirm('أشيل البوت ده من الغرفة؟')){
        fetch('/api/bots',{method:'POST',headers:hdr(),body:JSON.stringify({remove: Number(t.dataset.remove)})}).then(function(r){ return r.json(); }).then(function(j){
          if(j && j.error){ $('rosterNote').textContent = '⚠️ ' + j.error; return; }
          st.key=''; load();
        });
      }
    }
    if(t.dataset && t.dataset.bot){
      fetch('/api/bots',{method:'POST',headers:hdr(),body:JSON.stringify({toggle: Number(t.dataset.bot)})}).then(function(){ st.key=''; return load(); });
    }
    if(t.id === 'assignBtn'){
      var tx = $('assignText').value.trim(), ln = $('assignLane').value;
      if(tx && ln){
        fetch('/api/assign',{method:'POST',headers:hdr(),body:JSON.stringify({lane:ln, text:tx})}).then(function(){ $('assignText').value=''; st.key=''; return load(); });
      }
    }
    if(t.id === 'botAdd'){
      var bn = $('botName').value.trim(), bp = $('botProvider').value, bm = $('botModel').value.trim();
      if(bn && bm){
        fetch('/api/bots',{method:'POST',headers:hdr(),body:JSON.stringify({name:bn, provider:bp, model:bm})}).then(function(r){ return r.json(); }).then(function(j){
          if(j && j.error){ $('rosterNote').textContent = '⚠️ ' + j.error; return; }
          $('botName').value=''; $('botModel').value=''; st.key=''; load();
        });
      }
    }
    if(t.id === 'pauseBtn'){
      fetch('/api/pause',{method:'POST',headers:hdr(),body:JSON.stringify({paused: !st.paused})}).then(function(){ st.key=''; return load(); });
    }
  });
  $('nameInput').addEventListener('keydown', function(e){ if(e.key === 'Enter') join(); });
  $('input').addEventListener('keydown', function(e){ if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
  $('input').addEventListener('input', function(e){ e.target.style.height='auto'; e.target.style.height = Math.min(e.target.scrollHeight,110) + 'px'; });

  if(st.name && st.code){ $('join').classList.add('hidden'); $('app').classList.remove('hidden'); }
  load(); setInterval(load, 2500);
})();

</script>
</body>
</html>`;

export const ADMIN_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>إدارة غرفة الفريق</title><style>${STYLE}
body{padding:24px}.wrap{max-width:520px;margin:0 auto}
label{display:block;font-size:13px;color:var(--muted);margin:14px 0 6px}
.wrap input{width:100%;padding:12px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:15px;font-family:inherit}
.wrap button{margin-top:16px;width:100%;padding:13px;border-radius:13px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:16px;font-weight:700;font-family:inherit}
#msg{margin-top:14px;font-size:14px;color:var(--muted);line-height:1.7}
</style></head>
<body><div class="wrap card">
<h1>إدارة الغرفة</h1>
<p>هنا تحط مفاتيح الموديلات. بتتخزن على السيرفر ومش بتوصل للمتصفح أبدًا.</p>
<label>كود الإدارة</label><input id="code" type="password" placeholder="كود الإدارة">
<label>مفتاح جيميناي (Google AI Studio)</label><input id="gemini" placeholder="AIza...">
<label>مفتاح جروق (Groq Console)</label><input id="groq" placeholder="gsk_...">
<button id="save">حفظ المفاتيح</button><div id="msg"></div>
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
      .then(function(r){ return r.json(); }).then(function(j){
        if(j.error){ $('msg').textContent = '❌ ' + j.error; return; }
        $('gemini').value=''; $('groq').value='';
        $('msg').textContent = '✅ اتحفظ. جيميناي ' + (j.gemini?'مفعّل':'ناقص') + ' · جروق ' + (j.groq?'مفعّل':'ناقص');
      });
  });
})();
</script></body></html>`;
