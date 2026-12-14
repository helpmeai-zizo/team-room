p='src/page.js'; s=open(p,encoding='utf-8').read()
def rp(a,c):
    global s; assert a in s, 'MISS: '+a[:70]; s=s.replace(a,c,1)

# 5) باك سلاش ناقص في railSum
rp("""    var top=work[0], txt=String(top.now||'').replace(/\\s+/g,' ').trim();""",
"""    var top=work[0], txt=String(top.now||'').replace(/\\\\s+/g,' ').trim();""")

# 2) وقت الرسالة بنفس توكن عمر المسار
rp(""".msg .meta{display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--tx3);margin:0 5px 4px}
.msg .meta b{font-size:11.5px;font-weight:600;color:var(--tx2)}""",
""".msg .meta{display:flex;align-items:center;gap:6px;font-size:11px;color:#8b96ab;margin:0 5px 4px}
.msg .meta b{font-size:12px;font-weight:600;color:#c3cbdb}""")

# 3) نسخ الإعدادات
rp("""    $('rosterNote').textContent=(roster.length? roster.map(function(b){ return b.name; }).join(' و ')+' في الغرفة' : 'مفيش بوتات لسه');
    $('provCount').textContent='مفاتيح عند '+ar(keysHeld)+' من '+ar(provs.length)+' مزوّدين';""",
"""    $('rosterNote').textContent=(roster.length? roster.map(function(b){ return b.name; }).join(' و')+' في الغرفة' : 'مفيش بوتات لسه');
    $('provCount').textContent=ar(keysHeld)+' من '+ar(provs.length)+' مزوّدين عندهم مفاتيح';""")

# 4) قلم الموضوع ٤٤
rp(""".icon-btn.xs{width:28px;height:28px;font-size:12px;flex:0 0 auto;border:0;background:transparent;color:var(--tx3)}""",
""".icon-btn.xs{width:44px;height:44px;font-size:16px;flex:0 0 auto;border:0;background:transparent;color:var(--tx3)}""")

# 1) تجميع تكرار البوت في العرض
rp("""  function visible(s){""",
"""  function normBody(x){
    var str=String(x||'').toLowerCase(), out='';
    for(var i=0;i<str.length;i++){
      var c=str.charCodeAt(i);
      if(c>=0x064B&&c<=0x0652) continue;
      if((c>=48&&c<=57)||(c>=0x0600&&c<=0x06FF)||(c>=97&&c<=122)||c===32) out+=str[i];
      else out+=' ';
    }
    return out.replace(/ +/g,' ').trim();
  }
  function nearSame(a,b,t){
    var A=normBody(a), B=normBody(b);
    if(!A||!B) return false;
    if(A===B) return true;
    var ta=A.split(' '), tb=B.split(' '), set={}, inter=0;
    for(var i=0;i<tb.length;i++) set[tb[i]]=1;
    for(var j=0;j<ta.length;j++){ if(set[ta[j]]) inter++; }
    var denom=Math.min(ta.length,tb.length);
    return denom>0 && inter/denom >= (t||0.6);
  }

  function visible(s){""")
rp("""      if(m.kind==='system'){ var b=String(m.body||''); if(b===lastSys) return; lastSys=b; } else { lastSys=''; }
      out.push(m);
    });
    return out;
  }""",
"""      if(m.kind==='system'){ var b=String(m.body||''); if(b===lastSys) return; lastSys=b; out.push(m); return; }
      lastSys='';
      var prev=out[out.length-1];
      if(prev && m.kind==='bot' && prev.kind==='bot' && prev.sender===m.sender){
        var dt=Math.abs((Date.parse(m.created_at)||0)-(Date.parse(prev.created_at)||0));
        if(dt<=10*60*1000 && nearSame(prev.body, m.body, 0.6)){ prev.dup=(prev.dup||1)+1; prev.id=m.id; return; }
      }
      out.push({id:m.id,sender:m.sender,kind:m.kind,body:m.body,created_at:m.created_at,dup:1});
    });
    return out;
  }""")
rp("""      '<div class="meta"><b>'+esc(who)+'</b><span class="tm">'+hm(m.created_at)+'</span></div>'+""",
"""      '<div class="meta"><b>'+esc(who)+'</b><span class="tm">'+hm(m.created_at)+'</span>'+
        ((m.dup&&m.dup>1)?'<span class="dup">×'+ar(m.dup)+'</span>':'')+'</div>'+""")
rp(""".msg .tm{font-variant-numeric:tabular-nums}""",
""".msg .tm{font-variant-numeric:tabular-nums}
.dup{font-size:10.5px;font-weight:600;color:#9aa6b8;background:rgba(255,255,255,.06);
border:1px solid var(--line);border-radius:999px;padding:1px 6px;line-height:1.4}""")
open(p,'w',encoding='utf-8').write(s)
print('patch5 ok')
