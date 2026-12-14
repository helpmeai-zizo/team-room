p='src/page.js'; s=open(p,encoding='utf-8').read()
def rp(a,c):
    global s; assert a in s, 'P MISS: '+a[:70]; s=s.replace(a,c,1)

rp("""    <button class="rail" id="railBtn" aria-expanded="false" aria-controls="strip">
      <span class="rail-dots" id="railDots"></span>
      <span class="rail-sum" id="railSum">بجيب حالة المسارات…</span>
      <span class="rail-chev" aria-hidden="true">▼</span>
    </button>""",
"""    <div class="topic" id="topicWrap">
      <span class="topic-k">بنشتغل على</span>
      <button class="topic-tx" id="topicBtn" type="button"></button>
      <button class="icon-btn xs" id="topicEdit" type="button" aria-label="غيّر الموضوع">✎</button>
    </div>
    <button class="rail" id="railBtn" aria-expanded="false" aria-controls="strip">
      <span class="rail-sum" id="railSum">بجيب حالة المسارات…</span>
      <span class="rail-chev" aria-hidden="true">▼</span>
    </button>
    <div class="stall hidden" id="stall">
      <span class="stall-tx" id="stallTx"></span>
      <button class="btn ghost sm" data-stall-assign="1">كلّفه بمهمة</button>
      <button class="btn ghost sm" data-stall-stop="1">وقّفه</button>
    </div>""")

rp(""".rail-dots{display:flex;gap:4px;align-items:center;flex:0 0 auto}""",
""".topic{display:flex;align-items:center;gap:8px;padding:6px 7px;min-height:36px}
.topic-k{font-size:10.5px;font-weight:600;letter-spacing:.04em;color:var(--tx3);flex:0 0 auto}
.topic-tx{flex:1;min-width:0;text-align:start;background:none;border:0;font-family:inherit;
font-size:12.5px;font-weight:500;color:var(--tx);cursor:pointer;white-space:nowrap;overflow:hidden;
text-overflow:ellipsis;padding:4px 0;border-radius:8px}
.topic-tx:hover{color:#fff}
.topic input{flex:1;min-width:0;padding:8px 10px;border-radius:10px;border:1px solid rgba(125,140,255,.5);
background:var(--s2);color:var(--tx);font-size:13px;font-family:inherit;outline:none}
.icon-btn.xs{width:30px;height:30px;font-size:12px;flex:0 0 auto}
.stall{display:flex;align-items:center;gap:6px;padding:4px 7px 8px;flex-wrap:wrap}
.stall-tx{font-size:11.5px;color:#e0a75a;line-height:1.7;flex:1;min-width:140px}
.stall-tx b{font-weight:600;color:#f8c87c}
.stall .btn{min-height:36px}
.rail-dots{display:flex;gap:4px;align-items:center;flex:0 0 auto}""")
rp(""".la{font-size:10.5px;color:var(--tx3);white-space:nowrap;font-variant-numeric:tabular-nums}""",
""".la{font-size:11px;color:#8b96ab;white-space:nowrap;font-variant-numeric:tabular-nums}""")
rp(""".icon-btn{width:36px;height:36px;""", """.icon-btn{width:44px;height:44px;""")
rp(""".btn.sm{font-size:12.5px;padding:8px 12px;border-radius:10px}""",
""".btn.sm{font-size:12.5px;padding:10px 13px;border-radius:10px;min-height:44px}""")
rp(""".row select{padding:10px;border-radius:11px;border:1px solid var(--line2);background:var(--s2);
color:var(--tx);font-size:13px;font-family:var(--f);outline:none}""",
""".row select{padding:10px 12px;border-radius:11px;border:1px solid var(--line2);background:var(--s2);
color:var(--tx);font-size:13px;font-family:var(--f);outline:none;appearance:none;-webkit-appearance:none;
padding-inline-end:30px;background-image:linear-gradient(45deg,transparent 50%,#8b96ab 50%),linear-gradient(135deg,#8b96ab 50%,transparent 50%);
background-position:calc(0% + 14px) 18px,calc(0% + 19px) 18px;background-size:5px 5px,5px 5px;background-repeat:no-repeat;min-height:44px}""")

rp("""  function hm(iso){""",
"""  function ar(n){ try{ return Number(n).toLocaleString('ar-EG'); }catch(e){ return String(n); } }
  function hm(iso){""")
rp("""  function ago(ts){ var s=Math.floor((Date.now()-ts)/1000); if(s<60) return 'دلوقتي'; var m=Math.floor(s/60);
    if(m<60) return 'منذ '+m+'د'; var h=Math.floor(m/60); if(h<24) return 'منذ '+h+'س'; return 'منذ '+Math.floor(h/24)+'ي'; }""",
"""  function ago(ts){ var s=Math.floor((Date.now()-ts)/1000); if(s<60) return 'دلوقتي'; var m=Math.floor(s/60);
    if(m<60) return 'منذ '+ar(m)+'د'; var h=Math.floor(m/60); if(h<24) return 'منذ '+ar(h)+'س'; return 'منذ '+ar(Math.floor(h/24))+'ي'; }
  function silentFor(ts){ var m=Math.floor((Date.now()-ts)/60000);
    if(m<60) return ar(m)+' دقيقة'; var h=Math.floor(m/60);
    if(h<24) return ar(h)+(h===1?' ساعة':' ساعات'); return ar(Math.floor(h/24))+' يوم'; }""")

rp("""  function railSum(s){
    var lanes=s.lanes||[], c={work:0,done:0,wait:0,stop:0,stall:0};
    lanes.forEach(function(L){ c[laneState(L)]++; });
    if(!lanes.length) return 'مفيش مسارات لسه';
    var p=[];
    if(c.work) p.push(c.work+(c.work===1?' شغال':' شغالين'));
    if(c.stall) p.push(c.stall+(c.stall===1?' ساكت':' ساكتين'));
    if(c.stop) p.push(c.stop+(c.stop===1?' واقف':' واقفين'));
    if(!p.length) p.push(c.done? c.done+(c.done===1?' خلص':' خلصوا'):'مفيش حد شغال');
    p.push('من '+lanes.length+' مسارات');
    return p.join(' · ');
  }""",
"""  function railSum(s){
    var lanes=s.lanes||[];
    if(!lanes.length) return 'مفيش مسارات لسه';
    var work=lanes.filter(function(L){ return laneState(L)==='work'; });
    if(!work.length){
      var stl=lanes.filter(function(L){ return laneState(L)==='stall'; }).length;
      return stl ? 'مفيش حد شغال دلوقتي · '+ar(stl)+(stl===1?' ساكت':' ساكتين') : 'مفيش حد شغال دلوقتي';
    }
    work.sort(function(a,b){ return (b.updated_at||0)-(a.updated_at||0); });
    var top=work[0], txt=String(top.now||'').replace(/\\s+/g,' ').trim();
    if(txt.length>32) txt=txt.slice(0,31)+'…';
    var rest=work.length-1;
    return top.name+(txt?' · '+txt:'')+(rest>0?' · +'+ar(rest)+' شغالين':'');
  }

  function renderTopic(s){
    var w=$('topicWrap'); if(!w || w.classList.contains('editing')) return;
    var t=String(s.topic||'').trim();
    $('topicBtn').textContent=t||'حدّد موضوع الغرفة';
    $('topicBtn').title=t;
  }

  function renderStall(s){
    var el=$('stall'); if(!el) return;
    var best=null;
    (s.lanes||[]).forEach(function(L){ if(laneState(L)==='stall' && (!best || (L.updated_at||0)<(best.updated_at||0))) best=L; });
    if(!best){ el.classList.add('hidden'); el.dataset.lane=''; return; }
    el.dataset.lane=best.name;
    $('stallTx').innerHTML='<b>'+esc(best.name)+'</b> ساكت من '+silentFor(best.updated_at)+' — مش بيشتغل';
    el.classList.remove('hidden');
  }

  function editTopic(){
    var w=$('topicWrap'); if(!w) return;
    w.classList.add('editing');
    var cur=String((st.data&&st.data.topic)||'');
    w.innerHTML='<span class="topic-k">الموضوع</span>'+
      '<input id="topicInput" maxlength="160" value="'+esc(cur)+'" aria-label="موضوع الغرفة">'+
      '<button class="btn primary sm" id="topicSave">حفظ</button>'+
      '<button class="btn ghost sm" id="topicCancel">إلغاء</button>';
    var i=$('topicInput'); if(i){ i.focus(); i.select(); }
  }

  function closeTopic(){
    var w=$('topicWrap'); if(!w) return;
    w.classList.remove('editing');
    w.innerHTML='<span class="topic-k">بنشتغل على</span>'+
      '<button class="topic-tx" id="topicBtn" type="button"></button>'+
      '<button class="icon-btn xs" id="topicEdit" type="button" aria-label="غيّر الموضوع">✎</button>';
    if(st.data) renderTopic(st.data);
  }

  function saveTopic(){
    var i=$('topicInput'); if(!i) return;
    var v=i.value.trim(); if(!v){ i.focus(); return; }
    fetch('/api/topic',{method:'POST',headers:hdr(),body:JSON.stringify({text:v})})
      .then(function(r){ return r.json(); })
      .then(function(j){
        closeTopic();
        if(j && j.error){ note(j.message||'مش قادر أغيّر الموضوع'); return; }
        note('الموضوع اتغيّر — البوتات هتمشي عليه من أول رد', 9000);
        st.etag=''; st.key=''; load();
      })
      .catch(function(){ note('مش قادر أغيّر الموضوع — جرّب تاني'); });
  }""")
rp("""    $('railSum').textContent=railSum(s);
    var ls=s.lanes||[], cap=6, dots=ls.slice(0,cap).map(function(L){ return '<i style="background:'+DOT[laneState(L)]+'"></i>'; }).join('');
    $('railDots').innerHTML = ls.length>cap ? dots+'<i class="more">+'+(ls.length-cap)+'</i>' : dots;""",
"""    $('railSum').textContent=railSum(s);
    renderTopic(s); renderStall(s);""")

rp("""  function visible(s){
    var reseed=0;
    (s.messages||[]).forEach(function(m){ if(m.kind==='system' && String(m.body).indexOf('سياق جديد')>-1) reseed=m.id; });
    return (s.messages||[]).filter(function(m){
      if(m.kind==='system' && PASS_RE.test(m.body)) return false;
      if(reseed && m.id<reseed && m.kind==='bot') return false;
      return true;
    });
  }""",
"""  function visible(s){
    var reseed=0;
    (s.messages||[]).forEach(function(m){ if(m.kind==='system' && String(m.body).indexOf('سياق جديد')>-1) reseed=m.id; });
    var out=[], lastSys='';
    (s.messages||[]).forEach(function(m){
      if(m.kind==='system' && (PASS_RE.test(m.body) || String(m.body).indexOf('سياق جديد')>-1)) return;
      if(reseed && m.id<reseed && m.kind==='bot') return;
      if(m.kind==='system'){ var b=String(m.body||''); if(b===lastSys) return; lastSys=b; } else { lastSys=''; }
      out.push(m);
    });
    return out;
  }""")
rp("""    if(m.kind==='system'){
      var b=String(m.body||''); if(b.length>140) b=b.slice(0,138)+'…';
      return '<div class="msg sys'+(fresh?' fresh':'')+'">'+esc(b)+'</div>';
    }""",
"""    if(m.kind==='system'){
      return '<div class="msg sys'+(fresh?' fresh':'')+'" dir="auto">'+esc(m.body)+'</div>';
    }""")

rp("""    $('rosterNote').textContent=botsWord(roster.length)+' في الغرفة · سقف الغرفة '+(s.maxBots||4);
    $('provCount').textContent=keysHeld+' من '+provs.length+' مزوّدين عندهم مفاتيح';""",
"""    $('rosterNote').textContent=(roster.length? roster.map(function(b){ return b.name; }).join(' و ')+' في الغرفة' : 'مفيش بوتات لسه');
    $('provCount').textContent='مفاتيح عند '+ar(keysHeld)+' من '+ar(provs.length)+' مزوّدين';""")
rp("""        '<div><div class="nm">'+esc(b.name)+'</div><div class="mt">'+esc(b.provider)+' · <span class="mono">'+esc(shortModel(b.model))+'</span></div></div>'+""",
"""        '<div><div class="nm">'+esc(b.name)+'</div><div class="mt">'+esc(b.provider)+'</div></div>'+""")

rp("""    if(t.id==='olderBtn'){ return loadOlder(); }""",
"""    if(t.id==='olderBtn'){ return loadOlder(); }
    if(t.id==='topicBtn'||t.id==='topicEdit'){ return editTopic(); }
    if(t.id==='topicSave'){ return saveTopic(); }
    if(t.id==='topicCancel'){ return closeTopic(); }
    if(t.closest('[data-stall-assign]')){ var sn=$('stall').dataset.lane; if(sn){ openLane(sn); var si=$('laneTask'); if(si) si.focus(); } return; }
    if(t.closest('[data-stall-stop]')){ var sn2=$('stall').dataset.lane; if(sn2) return post('/api/lane',{lane:sn2, stopped:true}); }""")
open(p,'w',encoding='utf-8').write(s)
print('page list2 ok')
