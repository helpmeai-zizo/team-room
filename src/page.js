// واجهة الغرفة: الدردشة هي الباب، وفوقها شريط حالة رفيع لكل lane.
const STYLE = `
:root{--bg:#080c16;--panel:#0f1729;--panel2:#16213a;--panel3:#1b2847;--text:#eaf0ff;--muted:#8b9ac0;--accent:#5b8cff;--ok:#2ecc71;--warn:#ffb84d;--idle:#7c8bb0;--bad:#ff6b6b;--line:#1d2a47}
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%}
body{background:radial-gradient(900px 420px at 85% -10%,#16264f 0%,var(--bg) 62%);color:var(--text);font-family:system-ui,"Segoe UI",Tahoma,Arial,sans-serif;direction:rtl;-webkit-font-smoothing:antialiased}
.hidden{display:none!important}
.overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,8,16,.94);z-index:60}
.card{background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:22px;width:100%;max-width:380px;box-shadow:0 24px 70px rgba(0,0,0,.5)}
.card h1{margin:0 0 8px;font-size:22px}
.card p{margin:0 0 12px;color:var(--muted);font-size:13.5px;line-height:1.7}
.card input{width:100%;padding:12px 13px;border-radius:13px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;margin-bottom:9px;font-family:inherit}
.card button{width:100%;padding:12px;border-radius:13px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:16px;font-weight:700;font-family:inherit}
.hint{font-size:12px!important;color:var(--muted);margin-top:10px!important}
#app{display:flex;flex-direction:column;height:100dvh;max-width:720px;margin:0 auto;width:100%}
header{padding:10px 12px 6px;border-bottom:1px solid var(--line);background:rgba(8,12,22,.9);backdrop-filter:blur(10px)}
.title{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.title h1{font-size:16px;margin:0;font-weight:800}
.dot{width:8px;height:8px;border-radius:50%;background:#4a5570}
.dot.on{background:var(--ok);box-shadow:0 0 8px var(--ok)}
.hbtn{margin-inline-start:auto;font-size:12px;padding:5px 10px;border-radius:999px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-family:inherit}
.hbtn.on{background:#4a3a12;color:#ffd479;border-color:#6b551c}
.strip{display:flex;flex-direction:column;gap:1px}
.lrow{display:flex;align-items:center;gap:6px;font-size:11.5px;padding:3px 2px;line-height:1.35}
.lrow .ld{width:7px;height:7px;border-radius:50%;flex:0 0 auto;background:var(--idle)}
.lrow .ln{font-weight:700;white-space:nowrap}
.lrow .lw{flex:1;min-width:0;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lrow .la{color:#5f6f95;font-size:10px;white-space:nowrap}
.lrow.work .ld{background:var(--accent);box-shadow:0 0 7px var(--accent)}
.lrow.done .ld{background:var(--ok)}
.lrow.stop .ld{background:var(--bad)}
.lrow.stall .ld{background:var(--warn)}
.messages{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px}
.msg{max-width:88%;padding:8px 11px;border-radius:14px;background:var(--panel);border:1px solid var(--line);font-size:14.5px;line-height:1.65;white-space:pre-wrap;word-break:break-word}
.msg .meta{font-size:10.5px;color:var(--muted);margin-bottom:2px}
.msg.me{align-self:flex-start;background:#1a2a52;border-color:#2c4275}
.msg.bot{align-self:flex-end}
.msg.bot.gem{border-color:rgba(62,166,255,.4)}
.msg.bot.groq{border-color:rgba(255,157,77,.4)}
.msg.sys{align-self:center;background:transparent;border:0;color:var(--muted);font-size:11.5px;text-align:center}
.typing{font-size:11.5px;color:var(--muted);padding:0 12px 4px}
footer{border-top:1px solid var(--line);padding:7px 10px calc(9px + env(safe-area-inset-bottom));background:rgba(8,12,22,.94)}
.composer{display:flex;gap:7px;align-items:flex-end}
.composer textarea{flex:1;resize:none;max-height:100px;padding:10px 12px;border-radius:15px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:16px;font-family:inherit;line-height:1.45}
.composer button{padding:10px 15px;border-radius:15px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:14.5px;font-weight:700;font-family:inherit}
.sheet{position:fixed;inset:0;background:rgba(4,7,14,.72);z-index:40;display:flex;align-items:flex-end;justify-content:center}
.sheet .panel{width:100%;max-width:720px;max-height:82vh;overflow-y:auto;background:var(--panel);border:1px solid var(--line);border-radius:18px 18px 0 0;padding:16px}
.sheet h2{margin:0 0 10px;font-size:16px}
.sheet .row{display:flex;gap:7px;align-items:center;margin-bottom:8px;flex-wrap:wrap}
.sheet .row input{flex:1;min-width:80px;padding:9px 11px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:14px;font-family:inherit}
.sheet .row select{padding:9px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:13px;font-family:inherit}
.sheet button.act{padding:8px 12px;border-radius:11px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:13px;font-weight:700;font-family:inherit}
.sheet button.ghost{padding:7px 11px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:12.5px;font-family:inherit}
.sheet .pill{font-size:11px;padding:3px 9px;border-radius:999px;font-weight:700}
.pill.work{background:#12345a;color:#7fc4ff}.pill.wait{background:#2a2f47;color:#a9b6d8}
.pill.done{background:#123a24;color:#7ee2a8}.pill.stop{background:#3a1a1a;color:#ff9b9b}
.pill.stall{background:#3a2a12;color:#ffc078}
.sheet .sub{font-size:12px;color:var(--muted);margin:6px 0 12px;line-height:1.6}
.sheet .sep{height:1px;background:var(--line);margin:12px 0}
.step{font-size:12.5px;padding:6px 0;border-bottom:1px dashed rgba(45,62,100,.5);line-height:1.5}
.step .tm{color:var(--muted);font-size:10.5px}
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
    <p>اكتب كود الغرفة واسمك. الكود بيتحفظ في المتصفح بعد أول مرة.</p>
    <input id="codeInput" type="password" placeholder="كود الغرفة" autocomplete="off">
    <input id="nameInput" maxlength="24" placeholder="اسمك" autocomplete="off">
    <button id="joinBtn">دخول الغرفة</button>
    <p class="hint" id="gateMsg"></p>
  </div>
</div>

<div id="app" class="hidden">
  <header>
    <div class="title">
      <span class="dot" id="conn"></span>
      <h1>غرفة الفريق</h1>
      <button id="pauseBtn" class="hbtn">⏸ إيقاف</button>
      <button id="gearBtn" class="hbtn">⚙</button>
    </div>
    <div class="strip" id="strip"></div>
  </header>
  <main class="messages" id="messages"></main>
  <div class="typing" id="typing"></div>
  <footer>
    <div class="composer">
      <textarea id="input" rows="1" placeholder="اكتب رسالتك..."></textarea>
      <button id="send">إرسال</button>
    </div>
  </footer>
</div>

<div class="sheet hidden" id="laneSheet">
  <div class="panel" id="lanePanel"></div>
</div>

<div class="sheet hidden" id="settingsSheet">
  <div class="panel">
    <h2>الذكاءات والمفاتيح</h2>
    <div class="sub" id="rosterNote"></div>
    <div id="rosterList"></div>
    <div class="sep"></div>
    <div class="row">
      <input id="botName" maxlength="24" placeholder="اسم البوت">
      <select id="botProvider"></select>
      <input id="botModel" maxlength="80" placeholder="اسم الموديل">
      <button class="act" id="botAdd">أضف</button>
    </div>
    <div class="sep"></div>
    <h2>المزوّدين والمفاتيح</h2>
    <div class="sub" id="provCount"></div>
    <div id="provList"></div>
    <div class="row">
      <input id="provLabel" maxlength="30" placeholder="اسم المزوّد">
      <input id="provUrl" maxlength="120" placeholder="https://api.example.com/v1">
      <input id="provKey" maxlength="200" placeholder="المفتاح">
      <button class="act" id="provAdd">أضف مزوّد</button>
    </div>
    <div class="sub" id="provNote">OpenRouter و Cerebras و Mistral عندهم طبقة مجانية.</div>
    <div class="row"><button class="ghost" id="closeSettings" style="width:100%">إغلاق</button></div>
  </div>
</div>

<script>
(function(){
  var st = { name: localStorage.getItem('room_name') || '', code: localStorage.getItem('room_code') || '',
             client: localStorage.getItem('room_client') || '', paused: false, pending: 0, busy: false, key: '', data: null, lane: '' };
  if(!st.client){ st.client = 'c' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('room_client', st.client); }
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function hdr(){ return {'content-type':'application/json','x-room-code':st.code,'x-client':st.client}; }
  function gate(m){ $('join').classList.remove('hidden'); $('app').classList.add('hidden'); $('gateMsg').textContent = m || ''; }
  function hm(iso){ try{ return new Date(iso).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}); }catch(e){ return ''; } }
  function ago(ts){ var s = Math.floor((Date.now()-ts)/1000); if(s<60) return 'دلوقتي'; var m=Math.floor(s/60); if(m<60) return 'منذ '+m+'د'; var h=Math.floor(m/60); if(h<24) return 'منذ '+h+'س'; return 'منذ '+Math.floor(h/24)+'ي'; }
  var CLS = {'شغال':'work','مستني':'wait','خلص':'done','واقف':'stop'};

  function strip(s){
    var out = '';
    (s.lanes||[]).forEach(function(L){
      var stale = (L.status==='شغال') && (Date.now()-L.updated_at > 15*60*1000);
      var cls = stale ? 'stall' : (CLS[L.status]||'wait');
      var txt = stale ? 'متوقف؟' : (L.now || 'مفيش تحديث');
      out += '<div class="lrow ' + cls + '" data-open="' + esc(L.name) + '"><span class="ld"></span>' +
             '<span class="ln">' + esc(L.name) + '</span><span class="lw">' + esc(txt) + '</span>' +
             (L.now ? '<span class="la">' + ago(L.updated_at) + '</span>' : '') + '</div>';
    });
    return out || '<div class="lrow"><span class="lw">مفيش lanes لسه</span></div>';
  }

  function messages(s){
    var box = $('messages');
    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    box.innerHTML = (s.messages||[]).map(function(m){
      if(m.kind==='system') return '<div class="msg sys">' + esc(m.body) + '</div>';
      var cls = 'msg ' + (m.kind==='bot' ? 'bot ' + (m.sender==='جيميناي'?'gem':'groq') : (m.sender===st.name?'me':''));
      return '<div class="' + cls + '"><div class="meta"><b>' + esc(m.sender) + '</b> · ' + hm(m.created_at) + '</div>' + esc(m.body) + '</div>';
    }).join('');
    if(near) box.scrollTop = box.scrollHeight;
  }

  function render(s){
    st.data = s; st.paused = !!s.paused; st.pending = s.pending||0;
    $('strip').innerHTML = strip(s);
    var k = (s.messages.length? s.messages[s.messages.length-1].id:0) + '|' + (s.steps||[]).length;
    if(k !== st.key){ st.key = k; messages(s); }
    $('pauseBtn').className = 'hbtn' + (s.paused ? ' on' : '');
    $('pauseBtn').textContent = s.paused ? '▶ تشغيل' : '⏸ إيقاف';
    $('typing').textContent = s.paused ? 'البوتات موقوفة' : (s.pending>0 ? 'البوتات بتتكلم...' : '');
    if(st.lane) openLane(st.lane, true);
  }

  function openLane(name, quiet){
    st.lane = name;
    var s = st.data || {}; var L = (s.lanes||[]).filter(function(x){ return x.name===name; })[0];
    if(!L) return;
    var stale = (L.status==='شغال') && (Date.now()-L.updated_at > 15*60*1000);
    var cls = stale ? 'stall' : (CLS[L.status]||'wait');
    var steps = (s.steps||[]).filter(function(x){ return x.lane===name; }).slice(0,8);
    $('lanePanel').innerHTML = '<h2>' + esc(L.name) + ' <span class="pill ' + cls + '">' + esc(stale?'متوقف؟':L.status) + '</span></h2>' +
      '<div class="sub">' + (L.now ? esc(L.now) : 'مفيش تحديث لسه') + (L.now ? ' · ' + ago(L.updated_at) : '') + '</div>' +
      '<div class="row"><button class="ghost" data-toggle="' + esc(L.name) + '" data-stop="' + (L.stopped?0:1) + '">' + (L.stopped ? '▶ تشغيل الlane' : '⏹ إيقاف الlane') + '</button></div>' +
      '<div class="row"><input id="laneTask" placeholder="كلّفه بمهمة..."><button class="act" data-assign="' + esc(L.name) + '">كلّف</button></div>' +
      '<div class="sep"></div><div class="sub">خطواته</div>' +
      (steps.length ? steps.map(function(x){ return '<div class="step">' + esc(x.body) + ' <span class="tm">' + hm(x.created_at) + '</span></div>'; }).join('') : '<div class="sub">مفيش خطوات منه لسه.</div>') +
      '<div class="row" style="margin-top:12px"><button class="ghost" id="closeLane" style="width:100%">إغلاق</button></div>';
    if(!quiet) $('laneSheet').classList.remove('hidden');
  }

  function renderSettings(s){
    var roster = s.roster||[], provs = s.providers||[];
    var keysHeld = provs.filter(function(p){ return p.hasKey; }).length;
    $('rosterNote').textContent = roster.length + ' بوتات في الغرفة · الحد ' + (s.maxBots||4) + ' على ' + keysHeld + ' مفاتيح';
    $('rosterList').innerHTML = roster.map(function(b){
      return '<div class="row"><b>' + esc(b.name) + '</b><span class="sub" style="margin:0">' + esc(b.provider) + ' · ' + esc(b.model) + '</span>' +
        '<button class="ghost" data-bot="' + b.id + '">' + (b.enabled?'إيقاف':'تشغيل') + '</button>' +
        '<button class="ghost" style="color:#ff9b9b" data-remove="' + b.id + '">حذف</button></div>';
    }).join('');
    $('botProvider').innerHTML = provs.map(function(p){ return '<option value="' + esc(p.slug) + '">' + esc(p.label) + (p.hasKey?'':' (مفتاح ناقص)') + '</option>'; }).join('');
    $('provCount').textContent = keysHeld + ' من ' + provs.length + ' مزوّد عندهم مفاتيح';
    $('provList').innerHTML = provs.map(function(p){
      return '<div class="row"><b>' + esc(p.label) + '</b>' +
        (p.hasKey ? '<span class="sub" style="margin:0;color:#7ee2a8">✓ مفتاح موجود</span>'
                  : '<span class="sub" style="margin:0;color:#ffc078">✗ ناقص</span><input data-provkey="' + esc(p.slug) + '" placeholder="حط المفتاح"><button class="act" data-savekey="' + esc(p.slug) + '">حفظ</button>') +
        '</div>';
    }).join('');
  }

  function load(){
    var q = st.name ? ('?name=' + encodeURIComponent(st.name)) : '';
    return fetch('/api/state' + q, {headers: hdr()}).then(function(r){
      if(r.status === 401){ gate('اكتب كود الغرفة علشان تدخل'); return null; }
      return r.json();
    }).then(function(j){
      if(!j) return null;
      $('conn').classList.add('on'); render(j);
      if(!$('settingsSheet').classList.contains('hidden')) renderSettings(j);
      if(j.pending>0 && !st.busy && !j.paused) tick();
      return j;
    }).catch(function(){ $('conn').classList.remove('on'); });
  }

  function tick(){
    st.busy = true; var n = 0;
    function step(){
      if(st.pending<=0 || n>=8){ st.busy=false; return; }
      n++;
      fetch('/api/tick',{method:'POST',headers:hdr()}).then(function(r){ return r.json(); }).then(function(j){
        return load().then(function(){ if(j.idle||j.error){ st.busy=false; return; } setTimeout(step, 2600); });
      }).catch(function(){ st.busy=false; });
    }
    step();
  }

  function join(){
    var n = $('nameInput').value.trim(), c = $('codeInput').value.trim() || st.code;
    if(!c){ $('gateMsg').textContent = 'اكتب كود الغرفة الأول'; $('codeInput').focus(); return; }
    if(!n){ $('nameInput').focus(); return; }
    st.code = c;
    fetch('/api/join',{method:'POST',headers:hdr(),body:JSON.stringify({name:n, client:st.client})}).then(function(r){ return r.json(); }).then(function(j){
      if(j.error === 'code'){ $('gateMsg').textContent = 'كود الغرفة غلط'; return; }
      if(j.error){ $('gateMsg').textContent = j.error; return; }
      st.name = j.name; localStorage.setItem('room_name', j.name); localStorage.setItem('room_code', st.code);
      $('gateMsg').textContent=''; $('join').classList.add('hidden'); $('app').classList.remove('hidden'); load();
    });
  }

  function send(){
    var t = $('input').value.trim();
    if(!t || !st.name) return;
    $('input').value=''; $('input').style.height='auto';
    fetch('/api/say',{method:'POST',headers:hdr(),body:JSON.stringify({name:st.name, body:t, client:st.client})})
      .then(function(r){ return r.json(); }).then(function(j){
        if(j && j.error){ $('typing').textContent = j.message || 'مش قادر أبعت'; return load(); }
        return load().then(function(){ setTimeout(load, 1400); });
      });
  }

  function post(url, body, after){
    fetch(url,{method:'POST',headers:hdr(),body:JSON.stringify(body)}).then(function(r){ return r.json(); }).then(function(j){
      if(after) after(j); st.key=''; load();
    });
  }

  document.addEventListener('click', function(e){
    var t = e.target;
    if(t.id==='joinBtn') join();
    if(t.id==='send') send();
    if(t.id==='pauseBtn') post('/api/pause',{paused: !st.paused});
    if(t.id==='gearBtn'){ $('settingsSheet').classList.remove('hidden'); if(st.data) renderSettings(st.data); }
    if(t.id==='closeSettings') $('settingsSheet').classList.add('hidden');
    if(t.id==='closeLane'){ st.lane=''; $('laneSheet').classList.add('hidden'); }
    if(t.dataset && t.dataset.open) openLane(t.dataset.open);
    if(t.dataset && t.dataset.toggle) post('/api/lane',{lane:t.dataset.toggle, stopped: t.dataset.stop==='1'});
    if(t.dataset && t.dataset.assign){
      var v = $('laneTask') ? $('laneTask').value.trim() : '';
      if(v) post('/api/assign',{lane:t.dataset.assign, text:v});
    }
    if(t.dataset && t.dataset.bot) post('/api/bots',{toggle: Number(t.dataset.bot)});
    if(t.dataset && t.dataset.remove){
      if(confirm('أشيل البوت ده من الغرفة؟')) post('/api/bots',{remove: Number(t.dataset.remove)}, function(j){ if(j&&j.error) alert(j.error); });
    }
    if(t.dataset && t.dataset.savekey){
      var inp = document.querySelector('[data-provkey="' + t.dataset.savekey + '"]');
      var k = inp ? inp.value.trim() : '';
      if(k) post('/api/providers',{setKey: t.dataset.savekey, key: k}, function(j){ if(j&&j.error) alert(j.error); });
    }
    if(t.id==='botAdd'){
      var bn=$('botName').value.trim(), bp=$('botProvider').value, bm=$('botModel').value.trim();
      if(bn&&bm) post('/api/bots',{name:bn,provider:bp,model:bm}, function(j){
        if(j&&j.error){ $('provNote').textContent = '⚠️ ' + j.error; return; }
        $('botName').value=''; $('botModel').value='';
      });
    }
    if(t.id==='provAdd'){
      var pl=$('provLabel').value.trim(), pu=$('provUrl').value.trim(), pk=$('provKey').value.trim();
      if(pl&&pu&&pk) post('/api/providers',{label:pl,baseUrl:pu,key:pk}, function(j){
        if(j&&j.error){ $('provNote').textContent = '⚠️ ' + j.error; return; }
        $('provLabel').value=''; $('provUrl').value=''; $('provKey').value='';
      });
    }
  });
  $('nameInput').addEventListener('keydown', function(e){ if(e.key==='Enter') join(); });
  $('input').addEventListener('keydown', function(e){ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
  $('input').addEventListener('input', function(e){ e.target.style.height='auto'; e.target.style.height = Math.min(e.target.scrollHeight,100)+'px'; });

  if(st.name && st.code){ $('join').classList.add('hidden'); $('app').classList.remove('hidden'); }
  load(); setInterval(load, 2500); setInterval(function(){ if(st.data) $('strip').innerHTML = strip(st.data); }, 30000);
})();

</script>
</body>
</html>`;

export const ADMIN_HTML = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>إدارة الغرفة</title><style>${STYLE}
body{padding:24px}.wrap{max-width:520px;margin:0 auto}
label{display:block;font-size:13px;color:var(--muted);margin:14px 0 6px}
.wrap input{width:100%;padding:12px;border-radius:11px;border:1px solid var(--line);background:var(--panel2);color:var(--text);font-size:15px;font-family:inherit}
.wrap button{margin-top:16px;width:100%;padding:13px;border-radius:13px;border:0;background:linear-gradient(180deg,#6b97ff,#4a78f0);color:#fff;font-size:16px;font-weight:700;font-family:inherit}
#msg{margin-top:14px;font-size:14px;color:var(--muted);line-height:1.7}
</style></head><body><div class="wrap card">
<h1>إدارة الغرفة</h1><p>المفاتيح بتتخزن على السيرفر ومش بتوصل للمتصفح.</p>
<label>كود الإدارة</label><input id="code" type="password" placeholder="كود الإدارة">
<label>مفتاح جيميناي</label><input id="gemini" placeholder="AIza...">
<label>مفتاح جروق</label><input id="groq" placeholder="gsk_...">
<button id="save">حفظ</button><div id="msg"></div></div>
<script>
(function(){
  function $(id){ return document.getElementById(id); }
  fetch('/api/health').then(function(r){ return r.json(); }).then(function(j){
    $('msg').textContent = 'جيميناي ' + (j.gemini?'مفعّل ✅':'ناقص ❌') + ' · جروق ' + (j.groq?'مفعّل ✅':'ناقص ❌');
  });
  $('save').addEventListener('click', function(){
    var b = {};
    if($('gemini').value.trim()) b.gemini = $('gemini').value.trim();
    if($('groq').value.trim()) b.groq = $('groq').value.trim();
    fetch('/api/admin/keys',{method:'POST',headers:{'content-type':'application/json','x-admin-code':$('code').value},body:JSON.stringify(b)})
      .then(function(r){ return r.json(); }).then(function(j){
        if(j.error){ $('msg').textContent = '❌ ' + j.error; return; }
        $('gemini').value=''; $('groq').value='';
        $('msg').textContent = '✅ اتحفظ';
      });
  });
})();
</script></body></html>`;
