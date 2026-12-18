// واجهة الغرفة: الدردشة هي الباب، وفوقها شريط حالة رفيع لكل lane.
// التصميم: خط عربي واحد (IBM Plex Sans Arabic) بمقاسات مقصودة، سطح داكن هادي،
// عمق من حدود وظلال مش من ألوان كتير، وحركة صغيرة على قدها.
const STYLE = `
:root{
--bg:#07090e;--s1:#0b1017;--s2:#111823;--s3:#17202e;
--line:rgba(255,255,255,.065);--line2:rgba(255,255,255,.11);
--tx:#e8edf6;--tx2:#94a0b4;--tx3:#5f6a7d;
--ac:#7d8cff;--ac2:#5a6bff;
--ok:#37d99b;--wk:#6aa8ff;--wn:#f0b45c;--bd:#f0736f;--id:#586479;
--r1:10px;--r2:14px;--r3:18px;--r4:22px;
--e:cubic-bezier(.2,.7,.3,1);--d:.22s;
--sh1:0 1px 2px rgba(0,0,0,.45);
--sh2:0 10px 30px -14px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.03);
--sh3:0 30px 80px -24px rgba(0,0,0,.85);
--f:"IBM Plex Sans Arabic",system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif;
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;height:100%}
html{color-scheme:dark}
body{background:var(--bg);color:var(--tx);font-family:var(--f);direction:rtl;
-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow:hidden}
body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;
background:radial-gradient(920px 520px at 100% -14%,rgba(90,107,255,.15),transparent 62%),
radial-gradient(680px 420px at 0% 112%,rgba(55,217,155,.05),transparent 60%)}
::selection{background:rgba(125,140,255,.32)}
:focus-visible{outline:2px solid rgba(125,140,255,.75);outline-offset:2px}
.hidden{display:none!important}
h1,h2,h3{margin:0;font-weight:600;letter-spacing:.005em}

/* ── أزرار ───────────────────────────────────────────── */
.btn{font-family:var(--f);font-size:14px;font-weight:600;line-height:1.2;border-radius:12px;
border:1px solid transparent;padding:9px 14px;cursor:pointer;color:var(--tx);background:var(--s3);
transition:transform .12s var(--e),background var(--d) var(--e),border-color var(--d) var(--e),color var(--d) var(--e),opacity var(--d) var(--e)}
.btn:active{transform:scale(.985)}
.btn.primary{background:linear-gradient(180deg,#8290ff,#5a6bff);color:#fff;border-color:rgba(255,255,255,.13);box-shadow:0 6px 18px -9px rgba(90,107,255,.95)}
.btn.primary:hover{background:linear-gradient(180deg,#8f9cff,#6374ff)}
.btn.ghost{background:rgba(255,255,255,.035);border-color:var(--line);color:var(--tx2)}
.btn.ghost:hover{background:rgba(255,255,255,.07);color:var(--tx)}
.btn.danger{background:rgba(240,115,111,.09);border-color:rgba(240,115,111,.28);color:#ff9d99}
.btn.sm{font-size:12.5px;padding:10px 13px;border-radius:10px;min-height:44px}
.btn.wide{width:100%;padding:12px;font-size:15px;border-radius:13px}
.btn.on{background:rgba(240,180,92,.13);border-color:rgba(240,180,92,.38);color:#f8c87c}
.btn:disabled{opacity:.4;cursor:default}
.icon-btn{width:44px;height:44px;border-radius:10px;border:1px solid var(--line);
background:rgba(255,255,255,.03);color:var(--tx2);font-size:15px;display:grid;place-items:center;cursor:pointer;
transition:background var(--d) var(--e),color var(--d) var(--e)}
.icon-btn:hover{background:rgba(255,255,255,.07);color:var(--tx)}

/* ── بوابة الدخول ────────────────────────────────────── */
.gate{position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:22px;background:var(--bg)}
.gate-card{width:100%;max-width:352px;background:var(--s1);border:1px solid var(--line2);
border-radius:var(--r4);padding:26px 22px 22px;box-shadow:var(--sh3);animation:up .3s var(--e)}
.brand{display:flex;align-items:center;gap:9px;min-width:0}
.brand h1{font-size:15px}
.mark{width:30px;height:30px;border-radius:9px;flex:0 0 auto;display:grid;place-items:center;
background:linear-gradient(180deg,#8290ff,#5a6bff);color:#fff;font-size:14px;font-weight:700;
box-shadow:0 6px 16px -8px rgba(90,107,255,.9)}
.gate-card .brand{margin-bottom:14px}
.gate-card .brand h1{font-size:18px}
.gate-sub{margin:0 0 20px;font-size:12.5px;line-height:1.8;color:var(--tx2)}
.field{display:block;margin-bottom:13px}
.field>span{display:block;font-size:12px;font-weight:500;color:var(--tx2);margin-bottom:6px}
.field input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line2);
background:var(--s2);color:var(--tx);font-size:16px;font-family:var(--f);outline:none;
transition:border-color var(--d) var(--e),box-shadow var(--d) var(--e)}
.field input::placeholder{color:var(--tx3)}
.field input:focus{border-color:rgba(125,140,255,.55);box-shadow:0 0 0 3px rgba(125,140,255,.14)}
.gate-msg{margin:12px 0 0;font-size:12.5px;line-height:1.7;color:#ff9d99;min-height:18px}

/* ── الهيكل ──────────────────────────────────────────── */
#app{position:relative;z-index:1;display:flex;flex-direction:column;height:100dvh;
max-width:760px;margin:0 auto;width:100%}
.top{flex:0 0 auto;background:rgba(7,9,14,.9);backdrop-filter:blur(16px);
border-bottom:1px solid var(--line);padding:7px 12px 0}
.bar{display:flex;align-items:center;gap:10px;padding:2px 1px 8px;min-height:44px}
.dot{width:7px;height:7px;border-radius:50%;background:var(--id);flex:0 0 auto;
transition:background var(--d) var(--e),box-shadow var(--d) var(--e)}
.dot.on{background:var(--ok);box-shadow:0 0 10px rgba(55,217,155,.65)}
.bar-actions{margin-inline-start:auto;display:flex;gap:6px;align-items:center}

/* ── شريط المسارات ───────────────────────────────────── */
.rail-head{display:flex;align-items:center;justify-content:space-between;padding:3px 2px 5px}
.rail-title{font-size:10.5px;font-weight:600;letter-spacing:.06em;color:var(--tx3)}
.rail-sum{font-size:10.5px;color:var(--tx3);font-variant-numeric:tabular-nums}
.strip{display:flex;flex-direction:column;gap:1px;max-height:36vh;overflow-y:auto;
padding:0 0 7px;scrollbar-width:thin}
.lrow{display:grid;grid-template-columns:9px minmax(52px,auto) 1fr auto;align-items:center;gap:9px;
padding:5px 7px;border-radius:9px;cursor:pointer;
transition:background var(--d) var(--e)}
.lrow:hover{background:rgba(255,255,255,.04)}
.ld{width:8px;height:8px;border-radius:50%;background:var(--id);transition:background var(--d) var(--e)}
.ln{font-size:12.5px;font-weight:600;color:var(--tx);white-space:nowrap;line-height:1.6}
.lw{font-size:12px;color:var(--tx2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.6}
.la{font-size:11px;color:#8b96ab;white-space:nowrap;font-variant-numeric:tabular-nums}
.lrow.work .ld{background:var(--wk);box-shadow:0 0 0 3px rgba(106,168,255,.13);animation:breathe 3.2s var(--e) infinite}
.lrow.done .ld{background:var(--ok)}
.rep{font-size:9.5px;padding:2px 5px;border-radius:5px;background:rgba(240,180,92,.12);color:#e0a75a;
  border:1px solid rgba(240,180,92,.24);margin-inline-start:5px;vertical-align:middle;font-weight:600}
.lrow.stop .ld{background:var(--bd)}
.lrow.stop .ln{color:var(--tx2)}
.lrow.stall .ld{background:var(--wn)}
.lrow.stall .lw{color:#d9a45f}
.lrow.idle .ld{background:var(--id)}
.lrow.idle .lw{color:var(--tx3)}
.rail-empty{display:flex;align-items:center;gap:8px;padding:9px 8px;font-size:12px;color:var(--tx3)}
.rail-empty .dash{flex:1;height:1px;background:var(--line)}

/* ── الرسايل ─────────────────────────────────────────── */
.messages{flex:1;min-height:0;overflow-y:auto;padding:16px 14px 8px;
display:flex;flex-direction:column;gap:11px;scrollbar-width:thin;overscroll-behavior:contain}
.messages::before{content:'';margin-top:auto}
*::-webkit-scrollbar{width:8px;height:8px}
*::-webkit-scrollbar-track{background:transparent}
*::-webkit-scrollbar-thumb{background:rgba(255,255,255,.13);border-radius:99px}
*::-webkit-scrollbar-thumb:hover{background:rgba(255,255,255,.22)}
.msg{max-width:86%;font-size:14.5px;line-height:1.78;word-break:break-word;animation:msgIn .26s var(--e) both}
.msg .meta{display:flex;align-items:center;gap:6px;font-size:11px;color:#8b96ab;margin:0 5px 4px}
.msg .meta b{font-size:12px;font-weight:600;color:#c3cbdb}
.msg .bubble{padding:9px 12px;border-radius:16px;border:1px solid var(--line);
background:var(--s2);box-shadow:var(--sh1);white-space:pre-wrap}
.msg.me{align-self:flex-start;display:flex;flex-direction:column;align-items:flex-start}
.msg.me .bubble{border-top-right-radius:6px;background:#18213c;border-color:rgba(125,140,255,.26)}
.msg.me .meta b{color:#a9b4ff}
.you{font-size:10.5px;line-height:1;padding:3px 7px;border-radius:999px;background:rgba(125,140,255,.16);
  color:#c3caff;border:1px solid rgba(125,140,255,.3);margin-inline-end:6px;font-weight:600}
.msg.bot{align-self:flex-end;display:flex;flex-direction:column;align-items:flex-end}
.msg.bot .bubble{border-top-left-radius:6px}
.msg.bot.gem .meta b{color:#8fb6ff}
.msg.bot.groq .meta b{color:#efb45f}
.msg.sys{align-self:center;max-width:92%;text-align:center;font-size:11px;line-height:1.7;
color:var(--tx3);padding:3px 12px;border-radius:999px;background:rgba(255,255,255,.028);
border:1px solid rgba(255,255,255,.04)}
.msg .tm{font-variant-numeric:tabular-nums}
.dup{font-size:10.5px;font-weight:600;color:#9aa6b8;background:rgba(255,255,255,.06);
border:1px solid var(--line);border-radius:999px;padding:1px 6px;line-height:1.4}

/* فاضي / تحميل / خطأ */
.empty{margin:auto;text-align:center;padding:30px 20px;max-width:290px;animation:msgIn .3s var(--e) both}
.empty .glyph{width:46px;height:46px;margin:0 auto 14px;border-radius:15px;border:1px solid var(--line2);
display:grid;place-items:center;font-size:17px;color:var(--tx3);background:var(--s1);box-shadow:var(--sh2)}
.empty h3{font-size:14.5px;margin-bottom:7px;color:var(--tx)}
.empty p{margin:0;font-size:12.5px;line-height:1.8;color:var(--tx3)}
.sk{background:linear-gradient(90deg,rgba(255,255,255,.035),rgba(255,255,255,.075),rgba(255,255,255,.035));
background-size:220% 100%;animation:sk 1.5s linear infinite;border-radius:9px}
.sk-row{height:22px;margin:3px 7px;border-radius:8px}
.sk-msg{height:56px;max-width:70%;border-radius:16px}
.sk-msg.me{align-self:flex-start}.sk-msg.bot{align-self:flex-end}
.netbar{display:flex;align-items:center;gap:10px;padding:8px 14px;font-size:12px;
color:#f8c87c;background:rgba(240,180,92,.08);border-bottom:1px solid rgba(240,180,92,.2)}
.netbar .btn{margin-inline-start:auto}

/* ── الكتابة ─────────────────────────────────────────── */
.typing{flex:0 0 auto;display:flex;align-items:center;gap:7px;min-height:20px;
padding:0 16px 6px;font-size:11.5px;color:var(--tx3)}
.dots{display:inline-flex;gap:3px;align-items:center}
.dots i{width:4px;height:4px;border-radius:50%;background:var(--tx2);animation:blink 1.25s infinite}
.dots i:nth-child(2){animation-delay:.16s}.dots i:nth-child(3){animation-delay:.32s}

/* ── الكومبوزر ───────────────────────────────────────── */
.composer-wrap{flex:0 0 auto;border-top:1px solid var(--line);
background:rgba(7,9,14,.9);backdrop-filter:blur(14px);
padding:8px 12px calc(10px + env(safe-area-inset-bottom))}
.composer{display:flex;gap:8px;align-items:flex-end}
.composer textarea{flex:1;resize:none;max-height:120px;padding:11px 14px;border-radius:16px;
border:1px solid var(--line2);background:var(--s2);color:var(--tx);font-size:16px;line-height:1.5;
font-family:var(--f);outline:none;transition:border-color var(--d) var(--e),box-shadow var(--d) var(--e)}
.composer textarea::placeholder{color:var(--tx3)}
.composer textarea:focus{border-color:rgba(125,140,255,.5);box-shadow:0 0 0 3px rgba(125,140,255,.13)}
.composer .btn{padding:11px 16px;border-radius:16px;font-size:14px}

/* ── الشيت ───────────────────────────────────────────── */
.sheet{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;
background:rgba(3,5,9,.62);backdrop-filter:blur(3px);animation:fade .2s var(--e) both}
.sheet .panel{width:100%;max-width:760px;max-height:78vh;overflow-y:auto;background:var(--s1);
border:1px solid var(--line2);border-bottom:0;border-radius:var(--r4) var(--r4) 0 0;
padding:8px 18px calc(22px + env(safe-area-inset-bottom));box-shadow:var(--sh3);
animation:up .26s var(--e) both;scrollbar-width:thin}
.grab{width:38px;height:4px;border-radius:99px;background:rgba(255,255,255,.16);margin:2px auto 14px}
.panel h2{font-size:15.5px;display:flex;align-items:center;gap:8px}
.sub{font-size:12px;color:var(--tx2);line-height:1.8;margin:6px 0 14px}
.sub.tight{margin:0}
.note{color:#d9a45f}
.sep{height:1px;background:var(--line);margin:16px 0}
.row{display:flex;gap:8px;align-items:center;margin-bottom:9px;flex-wrap:wrap}
.row input{flex:1;min-width:90px;padding:10px 12px;border-radius:11px;border:1px solid var(--line2);
background:var(--s2);color:var(--tx);font-size:14px;font-family:var(--f);outline:none}
.row input::placeholder{color:var(--tx3)}
.row input:focus{border-color:rgba(125,140,255,.5)}
.row select{padding:10px 12px;border-radius:11px;border:1px solid var(--line2);background:var(--s2);
color:var(--tx);font-size:13px;font-family:var(--f);outline:none;appearance:none;-webkit-appearance:none;
padding-inline-end:30px;background-image:linear-gradient(45deg,transparent 50%,#8b96ab 50%),linear-gradient(135deg,#8b96ab 50%,transparent 50%);
background-position:calc(0% + 14px) 18px,calc(0% + 19px) 18px;background-size:5px 5px,5px 5px;background-repeat:no-repeat;min-height:44px}
.pill{font-size:10.5px;font-weight:600;padding:3px 9px;border-radius:999px;white-space:nowrap;
border:1px solid transparent}
.pill.work{background:rgba(106,168,255,.12);color:#9cc7ff;border-color:rgba(106,168,255,.22)}
.pill.wait{background:rgba(255,255,255,.05);color:var(--tx2);border-color:var(--line)}
.pill.done{background:rgba(55,217,155,.1);color:#79e8ba;border-color:rgba(55,217,155,.22)}
.pill.stop{background:rgba(240,115,111,.1);color:#ff9d99;border-color:rgba(240,115,111,.24)}
.pill.stall{background:rgba(240,180,92,.1);color:#f8c87c;border-color:rgba(240,180,92,.24)}
.sug{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:0 0 10px;border-radius:12px;
background:rgba(125,140,255,.08);border:1px solid rgba(125,140,255,.22)}
.sug-t{flex:1;min-width:0;font-size:12.5px;line-height:1.7;color:var(--tx);display:flex;gap:6px;flex-wrap:wrap;align-items:baseline}
.sug-t b{font-weight:600}
.sug-d{color:var(--tx3)}
.sug-a{display:flex;gap:6px;flex:0 0 auto}
.bdot{width:7px;height:7px;border-radius:50%;background:var(--bc,#9aa4b2);display:inline-block;margin-inline-end:6px}
.msg.bot .bubble{border-inline-start:2px solid var(--bc,#9aa4b2)}
.step{display:flex;gap:10px;align-items:baseline;font-size:12.5px;line-height:1.7;
padding:8px 0;border-bottom:1px solid rgba(255,255,255,.04);color:var(--tx2)}
.step:last-child{border-bottom:0}
.step .tm{font-size:10.5px;color:var(--tx3);white-space:nowrap;font-variant-numeric:tabular-nums}
.sect{font-size:10.5px;font-weight:600;letter-spacing:.06em;color:var(--tx3);margin:0 0 9px}
.who{width:28px;height:28px;border-radius:9px;flex:0 0 auto;display:grid;place-items:center;
font-size:12px;font-weight:700;background:rgba(255,255,255,.05);color:var(--tx2);border:1px solid var(--line)}
.who.ac{background:rgba(125,140,255,.16);color:#b9c2ff;border-color:rgba(125,140,255,.26)}
.who.on{background:rgba(55,217,155,.14);color:#7ee8bc;border-color:rgba(55,217,155,.24)}
.card-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.04)}
.card-row:last-child{border-bottom:0}
.card-row .nm{font-size:13px;font-weight:600;color:var(--tx)}
.card-row .mt{font-size:11px;color:var(--tx3);line-height:1.5}
.card-row .acts{margin-inline-start:auto;display:flex;gap:6px;align-items:center}
.ok-key{font-size:11px;color:#79e8ba}

/* ── حركة ────────────────────────────────────────────── */
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes up{from{opacity:.5;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes msgIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}
@keyframes sk{from{background-position:220% 0}to{background-position:-220% 0}}
@keyframes breathe{0%,100%{box-shadow:0 0 0 3px rgba(106,168,255,.1)}50%{box-shadow:0 0 0 5px rgba(106,168,255,.22)}}
@keyframes blink{0%,80%,100%{opacity:.22}40%{opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

/* ── شاشات أوسع ─────────────────────────────────────── */
@media (min-width:620px){
  .top{background:#07090e}
  .strip{display:grid;grid-template-columns:1fr 1fr;gap:1px 14px;max-height:none}
  .messages{padding:20px 22px 10px}
  .msg{max-width:74%}
  .top{padding:9px 18px 0}
  .composer-wrap{padding:10px 18px calc(12px + env(safe-area-inset-bottom))}
}
@media (min-width:900px){
  #app{max-width:820px;border-inline:1px solid var(--line);background:rgba(255,255,255,.012)}
  .sheet .panel{max-width:820px;border-radius:var(--r4);margin-bottom:24px;border-bottom:1px solid var(--line2)}
  .sheet{align-items:center}
}

/* صفحة الإدارة */
.card{background:var(--s1);border:1px solid var(--line2);border-radius:var(--r4);padding:22px;box-shadow:var(--sh3)}
.wrap{max-width:520px;margin:0 auto}
label{display:block;font-size:12.5px;color:var(--tx2);margin:14px 0 6px}
.wrap input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line2);
background:var(--s2);color:var(--tx);font-size:15px;font-family:var(--f);outline:none}
.wrap button{margin-top:16px;width:100%;padding:13px;border-radius:13px;border:0;
background:linear-gradient(180deg,#8290ff,#5a6bff);color:#fff;font-size:15px;font-weight:600;font-family:var(--f)}
.wrap h1{font-size:19px;margin-bottom:6px}
.wrap p{font-size:12.5px;line-height:1.8;color:var(--tx2);margin:0}
#msg{margin-top:14px;font-size:13px;color:var(--tx2);line-height:1.8}
`;

const STYLE_EXTRA = `
/* شريط المسارات: سطر ملخص دايمًا، والقايمة بتتفتح بالضغط */
.rail{display:flex;align-items:center;gap:9px;width:100%;padding:7px 7px;background:none;border:0;
color:inherit;font-family:inherit;cursor:pointer;border-radius:10px;text-align:start;
transition:background var(--d) var(--e)}
.rail:hover{background:rgba(255,255,255,.035)}
.rail:active{background:rgba(255,255,255,.06)}
.topic{display:flex;align-items:flex-start;gap:8px;padding:7px 7px 6px}
.topic .topic-k{padding-top:4px}
.topic .icon-btn.xs{margin-top:1px}
.topic-k{font-size:10.5px;font-weight:600;letter-spacing:.04em;color:var(--tx3);flex:0 0 auto}
.topic-tx{flex:1;min-width:0;text-align:start;background:none;border:0;font-family:inherit;
font-size:12.5px;font-weight:500;color:var(--tx);cursor:pointer;padding:3px 0;border-radius:8px;
line-height:1.65;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.topic-tx:hover{color:#fff}
.topic input{flex:1;min-width:0;padding:8px 10px;border-radius:10px;border:1px solid rgba(125,140,255,.5);
background:var(--s2);color:var(--tx);font-size:13px;font-family:inherit;outline:none}
.icon-btn.xs{width:44px;height:44px;font-size:16px;flex:0 0 auto;border:0;background:transparent;color:var(--tx3)}
.icon-btn.xs:hover{background:rgba(255,255,255,.06);color:var(--tx)}
.topic-k{font-size:10px}
.chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 8px 8px 30px}
.chip{font-size:11.5px;color:#9ecbff;border:1px solid rgba(120,170,255,.3);border-radius:999px;padding:3px 9px;text-decoration:none;background:rgba(120,170,255,.08)}
.chip:active{background:rgba(120,170,255,.2)}
.stall{display:flex;align-items:center;gap:6px;padding:4px 7px 8px;flex-wrap:wrap}
.stall-tx{font-size:11.5px;color:#e0a75a;line-height:1.7;flex:1;min-width:140px}
.stall-tx b{font-weight:600;color:#f8c87c}

.rail-dots{display:flex;gap:4px;align-items:center;flex:0 0 auto}
.rail-dots i{width:6px;height:6px;border-radius:50%;background:var(--id);display:block}
.rail-dots i.more{width:auto;height:auto;background:none;font-style:normal;font-size:9.5px;color:var(--tx3);line-height:1}
.rail-sum{font-size:12px;color:var(--tx2);font-weight:500;line-height:1.6;min-width:0;
display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rail-chev{margin-inline-start:auto;font-size:9px;color:var(--tx3);transition:transform var(--d) var(--e)}
.rail[aria-expanded="true"] .rail-chev{transform:rotate(180deg)}
[hidden]{display:none!important}
#app.typing .strip{display:none}
.strip{border-top:1px solid var(--line);margin-top:2px;padding-top:4px}
.msg{animation:none;width:fit-content}
.msg.fresh{animation:msgIn .26s var(--e) both}
/* سؤال المسار متعلق فوق الكومبوزر */
.ask{display:grid;grid-template-columns:1fr auto;grid-template-areas:"tx x" "bt bt";align-items:center;gap:6px 8px;padding:9px 11px;margin:0 0 8px;border-radius:13px;
background:linear-gradient(180deg,rgba(125,140,255,.13),rgba(125,140,255,.055));
border:1px solid rgba(125,140,255,.24);animation:msgIn .24s var(--e) both}
.ask-tx{grid-area:tx;min-width:0;font-size:12.5px;color:var(--tx);line-height:1.65;
display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ask-btns{grid-area:bt;display:flex;gap:6px;justify-content:flex-start}
.ask-tx b{font-weight:600;color:#b9c2ff}
.ask .btn{padding:6px 12px;border-radius:10px;font-size:12.5px;flex:0 0 auto}
.ask .x{grid-area:x;width:26px;height:26px;border-radius:8px;border:0;background:transparent;color:var(--tx3);
font-size:15px;cursor:pointer;flex:0 0 auto}
.ask .x:hover{background:rgba(255,255,255,.06);color:var(--tx)}
.mono{font-variant-numeric:tabular-nums;direction:ltr;unicode-bidi:isolate}
.older{display:block;width:100%;background:none;border:0;font-family:inherit;cursor:pointer;
text-align:center;font-size:11px;color:var(--tx3);padding:6px 0 10px}
.older:hover{color:var(--tx2)}
`;

export const ROOM_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#07090e">
<title>غرفة الفريق</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${STYLE}${STYLE_EXTRA}</style>
</head>
<body class="booting">

<div id="join" class="gate">
  <div class="gate-card">
    <div class="brand"><span class="mark">◆</span><h1>غرفة الفريق</h1></div>
    <p class="gate-sub">الغرفة اللي فيها شغلك وشغّالينك. اكتب كود الغرفة واسمك. الاتنين هيتحفظوا في المتصفح، والاسم بيبان لكل اللي في الغرفة.</p>
    <label class="field"><span>كود الغرفة</span><input id="codeInput" type="password" placeholder="••••••••" autocomplete="off"></label>
    <label class="field"><span>اسمك</span><input id="nameInput" maxlength="24" placeholder="اكتب اسمك" autocomplete="off"></label>
    <p class="gate-hint">الاسم ده بيفضل معاك في المتصفح. أسماء البوتات و«Instinct» محجوزة — لو كتبتها هتتضاف لك «(ضيف)».</p>
    <button id="joinBtn" class="btn primary wide">دخول الغرفة</button>
    <p class="gate-msg" id="gateMsg"></p>
  </div>
</div>

<div id="app" class="hidden">
  <header class="top">
    <div class="bar">
      <div class="brand"><span class="dot" id="conn" aria-hidden="true"></span><h1>غرفة الفريق</h1></div>
      <div class="bar-actions">
        <button id="pauseBtn" class="btn ghost sm" aria-pressed="false">إيقاف</button>
        <button id="gearBtn" class="icon-btn" aria-label="الإعدادات">⚙</button>
      </div>
    </div>
    <div class="topic" id="topicWrap">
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
    </div>
    <div class="strip" id="strip" hidden></div>
  </header>
  <div id="netbar" class="netbar hidden"><span>مش قادر أوصل بالسيرفر — بجرّب تاني</span><button class="btn ghost sm" id="retryBtn">جرّب دلوقتي</button></div>
  <main class="messages" id="messages" aria-live="polite">
    <div class="sk sk-msg bot"></div><div class="sk sk-msg me"></div><div class="sk sk-msg bot"></div>
  </main>
  <div class="typing" id="typing"></div>
  <footer class="composer-wrap">
    <div class="composer">
      <textarea id="input" rows="1" placeholder="اكتب رسالتك…" aria-label="رسالتك"></textarea>
      <button id="send" class="btn primary" disabled>إرسال</button>
    </div>
  </footer>
</div>

<div class="sheet hidden" id="laneSheet">
  <div class="panel" id="lanePanel"></div>
</div>

<div class="sheet hidden" id="settingsSheet">
  <div class="panel">
    <div class="grab"></div>
    <h2>الإعدادات</h2>
    <div class="sub" id="rosterNote"></div>
    <div class="sect">البوتات في الغرفة</div>
    <div id="rosterList"></div>
    <div class="sep"></div>
    <div class="sect">ضيف بوت</div>
    <div class="row">
      <input id="botName" maxlength="24" placeholder="اسم البوت">
      <select id="botProvider"></select>
      <input id="botModel" maxlength="80" placeholder="الموديل">
      <button class="btn primary sm" id="botAdd">أضف</button>
    </div>
    <div class="sep"></div>
    <div class="sect">حاجة تتفتح لكل مسار</div>
    <div class="sub">رابط حقيقي بس. ما بيظهرش لحد ما تفتحه وتوافق عليه.</div>
    <div class="row">
      <select id="artLane"></select>
      <input id="artLabel" maxlength="60" placeholder="اسم الحاجة">
      <input id="artUrl" maxlength="500" placeholder="https://...">
      <button class="btn primary sm" id="artAdd">أضف</button>
    </div>
    <div id="artList"></div>
    <div class="sep"></div>
    <div class="sect">المزوّدين والمفاتيح</div>
    <div class="row"><input id="adminCode" type="password" placeholder="كود الإدارة — مطلوب لحفظ أي مفتاح" autocomplete="off"></div>
    <div class="sub" id="provCount"></div>
    <div id="provList"></div>
    <div class="row">
      <input id="provLabel" maxlength="30" placeholder="اسم المزوّد">
      <input id="provUrl" maxlength="120" placeholder="https://api.example.com/v1">
      <input id="provKey" maxlength="200" placeholder="المفتاح">
      <button class="btn primary sm" id="provAdd">أضف مزوّد</button>
    </div>
    <div class="sub" id="provNote">OpenRouter و Cerebras و Mistral عندهم طبقة مجانية.</div>
    <div class="row" style="margin-top:14px"><button class="btn ghost wide" id="closeSettings">إغلاق</button></div>
  </div>
</div>

<script>
(function(){
  var st = { name: localStorage.getItem('room_name') || '', code: localStorage.getItem('room_code') || '',
             client: localStorage.getItem('room_client') || '', paused:false, pending:0, busy:false,
             key:'', data:null, lane:'', maxId:0, booted:false, confirmId:0, dismissed:'', etag:'', admin:'',
             extra:[], oldest:0, more:false, busyAt:0, fails:0, sending:false, note:'', noteUntil:0, laneSig:'' };
  var POLL=null;
  if(!st.client){ st.client='c'+Math.random().toString(36).slice(2)+Date.now().toString(36); localStorage.setItem('room_client',st.client); }
  var PREVIEW=(function(){ try{ return new URLSearchParams(location.search).get('preview'); }catch(e){ return null; } })();
  var CLS={'شغال':'work','مستني':'wait','خلص':'done','واقف':'stop','ساكت':'stall'};
  var DOT={work:'#6aa8ff',done:'#37d99b',wait:'#586479',stop:'#f0736f',stall:'#f0b45c'};
  var PASS_RE=/مرّر الدور/;
  var NAME_MAP={mazen:'مازن عمر',zizo:'زيزو'};
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function hdr(){ var o={'content-type':'application/json','x-room-code':st.code,'x-client':st.client};
    if(st.admin) o['x-admin-code']=st.admin; return o; }
  function busyTyping(){
    var a=document.activeElement; if(!a) return false; var id=a.id||'';
    return id==='input'||id==='laneTask'||id==='botName'||id==='botModel'||id==='provLabel'||id==='provUrl'||id==='provKey'||id==='adminCode'||!!(a.dataset&&a.dataset.provkey);
  }
  function norm(s){ return String(s||'').toLowerCase().replace(/[\\u064B-\\u0652]/g,'').replace(/\\s+/g,' ').trim(); }
  function myNames(){ var n=norm(st.name); if(!n) return []; var out=[n]; if(NAME_MAP[n]) out.push(norm(NAME_MAP[n]));
    for(var k in NAME_MAP){ if(norm(NAME_MAP[k])===n) out.push(k); } return out; }
  function isMine(sender){ var s=norm(sender); if(!s) return false; var vs=myNames();
    for(var i=0;i<vs.length;i++){ var v=vs[i]; if(!v) continue;
      if(s===v || s.indexOf(v+' ')===0 || v.indexOf(s+' ')===0) return true; } return false; }
  function ar(n){ try{ return Number(n).toLocaleString('ar-EG'); }catch(e){ return String(n); } }
  function hm(iso){ try{ return new Date(iso).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}); }catch(e){ return ''; } }
  function ago(ts){ var s=Math.floor((Date.now()-ts)/1000); if(s<60) return 'دلوقتي'; var m=Math.floor(s/60);
    if(m<60) return 'منذ '+ar(m)+'د'; var h=Math.floor(m/60); if(h<24) return 'منذ '+ar(h)+'س'; return 'منذ '+ar(Math.floor(h/24))+'ي'; }
  function silentFor(ts){ var m=Math.floor((Date.now()-ts)/60000);
    if(m<60) return ar(m)+' دقيقة'; var h=Math.floor(m/60);
    if(h<24) return ar(h)+(h===1?' ساعة':' ساعات'); return ar(Math.floor(h/24))+' يوم'; }
  function laneState(L){ var stale=(L.status==='شغال') && (Date.now()-L.updated_at > 45*60*1000); return stale?'stall':(CLS[L.status]||'wait'); }
  // لوحة مسارات مالمسهاش حد ١٢ ساعة مش شيفت فيه مسار واقف: مفيش شغل خالص.
  // بترجع وقت أحدث تحديث في اللوحة لو اللوحة كلها قديمة، وإلا صفر.
  var BOARD_STALE_MS=12*60*60*1000;
  function boardStale(s){
    var lanes=projectLanes(s||{}), newest=0;
    lanes.forEach(function(L){ var t=Number(L.updated_at)||0; if(t>newest) newest=t; });
    if(!newest) return 0;
    return (Date.now()-newest>=BOARD_STALE_MS)?newest:0;
  }
  function botsWord(n){ return n===1?'بوت واحد':(n===2?'بوتين':n+' بوتات'); }
  function shortModel(m){ return String(m||'').replace('-latest','').replace('openai/',''); }
  function note(msg, ms){
    st.note = msg; st.noteUntil = Date.now() + (ms || 8000);
    var el=$('typing'); if(el) el.innerHTML='<span>'+esc(msg)+'</span>';
  }
  function gate(m){ $('join').classList.remove('hidden'); $('app').classList.add('hidden'); $('gateMsg').textContent = m || ''; document.body.classList.remove('booting'); }

  function projectLanes(s){
    // بطاقات البوتات مش مسارات شغل: ما تظهرش في الملخص ولا في إنذار السكوت.
    var roster=(s.roster||[]).map(function(b){ return b.name; });
    return (s.lanes||[]).filter(function(L){ return roster.indexOf(L.name)<0; });
  }

  function railSum(s){
    var lanes=projectLanes(s);
    if(!lanes.length) return 'مفيش مسارات لسه';
    var stale=boardStale(s);
    if(stale) return 'المسارات آخر تحديث قبل '+silentFor(stale)+' · مفيش شغل';
    var work=lanes.filter(function(L){ return laneState(L)==='work'; });
    if(!work.length){
      var stl=lanes.filter(function(L){ return laneState(L)==='stall'; }).length;
      return stl ? 'مفيش حد شغال دلوقتي · '+ar(stl)+(stl===1?' ساكت':' ساكتين') : 'مفيش حد شغال دلوقتي';
    }
    work.sort(function(a,b){ return (b.updated_at||0)-(a.updated_at||0); });
    var top=work[0], txt=String(top.now||'').replace(/\\s+/g,' ').trim();
    if(txt.length>52){ var cut=txt.slice(0,52); var sp=cut.lastIndexOf(' '); txt=(sp>24?cut.slice(0,sp):cut).trim()+'…'; }
    // مين كمان شغال: أسماء مش عدّاد. الرقم اللي مش متأكدين منه أسوأ من سكوت.
    var others=work.slice(1,3).map(function(L){ return L.name; });
    var more=work.length>3?' وغيرهم':'';
    if(!txt) return 'شغل على '+top.name+'، ومفيش تفاصيل عنه'+(others.length?'، ومعاهم '+others.join(' و')+more:'');
    if(others.length) return top.name+' · '+txt+' · ومعاهم '+others.join(' و')+more;
    return top.name+' · '+txt;
  }

  function renderTopic(s){
    var w=$('topicWrap'); if(!w || w.classList.contains('editing')) return;
    var t=String(s.topic||'').trim();
    $('topicBtn').textContent=t||'حدّد موضوع الغرفة';
    $('topicBtn').title=t;
  }

  function renderStall(s){
    var el=$('stall'); if(!el) return;
    // لوحة قديمة: مفيش إنذار سكوت. الإنذار بيدّعي إن فيه شغل جاري ومسار واقف، وده مش صحيح.
    if(boardStale(s)){ el.classList.add('hidden'); el.dataset.lane=''; return; }
    // الإنذار بيظهر بس لما الغرفة فعلًا شغالة: بوت اتكلم في آخر ١٠ دقايق أو في شغل معلّق.
    var lastBot=0;
    (s.messages||[]).forEach(function(m){ if(m.kind==='bot'){ var t=Date.parse(m.created_at)||0; if(t>lastBot) lastBot=t; } });
    var working=(Number(s.pending)||0)>0 || (lastBot && Date.now()-lastBot < 10*60*1000);
    if(!working){ el.classList.add('hidden'); el.dataset.lane=''; return; }
    var best=null;
    projectLanes(s).forEach(function(L){ if(laneState(L)==='stall' && (!best || (L.updated_at||0)<(best.updated_at||0))) best=L; });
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
  }

  function strip(s){
    var lanes=s.lanes||[];
    if(!lanes.length) return '<div class="rail-empty"><span class="dash"></span><span>مفيش مسارات لسه</span><span class="dash"></span></div>';
    // لوحة قديمة: الاسم وعمره بس. مفيش حالة ولا زر، عشان الصفحة ما تدّعيش شغل مش قايم.
    var stale=boardStale(s);
    if(stale) return lanes.map(function(L){
      return '<div class="lrow idle"><span class="ld"></span><span class="ln">'+esc(L.name)+'</span>'+
        '<span class="lw">آخر تحديث قبل '+silentFor(Number(L.updated_at)||stale)+'</span></div>';
    }).join('');
    return lanes.map(function(L){
      var arts=(L.artifacts||[]);
      var k=laneState(L), txt=L.now||'';
      // مسار شغال ومفيش معاه حاجة تتفتح: ما يدّعيش تقدّم، يقول الحقيقة في سطر هادي.
      if(!txt && k==='work') txt='شغال، ومفيش حاجة تتفتح لسه';
      if(!txt) txt='مفيش تحديث';
      var rep=(L.status==='خلص')?'<span class="rep">تقرير</span>':'';
      // المسار اللي بيقول شغال ومابقاش يبعت حاجة بيتكتب عليه ساكت،
      // عشان سطر الملخص فوق ما يقولش حاجة والكارت تحته يقول عكسها.
      var chip=(k==='stall')?'<span class="pill stall">ساكت</span>':'';
      return '<div class="lrow '+k+'" role="button" tabindex="0" data-open="'+esc(L.name)+'" aria-label="'+esc(L.name+'، '+L.status+'، '+txt+'، '+(rep?'تقرير مكتوب بدون ملف':''))+'">'+
        '<span class="ld"></span><span class="ln">'+esc(L.name)+rep+chip+'</span>'+
        '<span class="lw">'+esc(txt)+'</span>'+
        '<span class="la">'+(L.now?ago(L.updated_at):'')+'</span></div>'+
        (arts.length?'<div class="chips">'+arts.map(function(a){
          return '<a class="chip" href="'+esc(a.url)+'" target="_blank" rel="noopener noreferrer">'+esc(a.label)+'</a>';
        }).join('')+'</div>':'');
    }).join('');
  }

  function normBody(x){
    var str=String(x||'').toLowerCase(), out='';
    for(var i=0;i<str.length;i++){
      var c=str.charCodeAt(i);
      if(c>=0x064B&&c<=0x0652) continue;
      if((c>=48&&c<=57)||(c>=0x0600&&c<=0x06FF)||(c>=97&&c<=122)||c===32) out+=str[i];
      else out+=' ';
    }
    return out.replace(/ +/g,' ').trim();
  }
  function nearSame(a,b,t,minInter){
    var A=normBody(a), B=normBody(b);
    if(!A||!B) return false;
    if(A===B) return true;
    var ta=A.split(' '), tb=B.split(' '), set={}, inter=0;
    for(var i=0;i<tb.length;i++) set[tb[i]]=1;
    for(var j=0;j<ta.length;j++){ if(set[ta[j]]) inter++; }
    var denom=Math.min(ta.length,tb.length);
    return denom>0 && inter>=(minInter||0) && inter/denom >= (t||0.6);
  }

  function visible(s){
    var reseed=0;
    (s.messages||[]).forEach(function(m){ if(m.kind==='system' && String(m.body).indexOf('سياق جديد')>-1) reseed=m.id; });
    var out=[], lastSys='';
    (s.messages||[]).forEach(function(m){
      if(m.kind==='system' && (PASS_RE.test(m.body) || String(m.body).indexOf('سياق جديد')>-1)) return;
      if(reseed && m.id<reseed && m.kind==='bot') return;
      // رسايل قديمة لبوتات بتدّعي شغل مش بتعمله (بريف قديم). الشغل في المسارات بس.
      if(m.kind==='bot' && /(شغال دلوقتي|هخلص|هبدأ|بيتابع|هبعتلك|هبعت لك)/.test(String(m.body||''))) return;
      if(m.kind==='system'){ var b=String(m.body||''); if(b===lastSys) return; lastSys=b; out.push(m); return; }
      lastSys='';
      var prev=out[out.length-1];
      if(prev && m.kind==='bot' && prev.kind==='bot' && prev.sender===m.sender){
        var dt=Math.abs((Date.parse(m.created_at)||0)-(Date.parse(prev.created_at)||0));
        // بوت بيتكلم مرتين ورا بعض من غير حد بينهم = دور واحد، مش رسالتين.
        if(dt<=10*60*1000){ prev.dup=(prev.dup||1)+1; prev.id=m.id; prev.body=m.body; prev.created_at=m.created_at; return; }
      }
      out.push({id:m.id,sender:m.sender,kind:m.kind,body:m.body,created_at:m.created_at,dup:1});
    });
    return out;
  }

  // هوية كل بوت من الرoster نفسه: لون وثابت وحرف أول. مش من اسم متكتب في الكود.
  var BOTCOL=['#8fb6ff','#efb45f','#4fd6a8','#b18bff','#f0788c','#67c9f5'];
  function botColor(name){
    var r=(st.data&&st.data.roster)||[];
    for(var i=0;i<r.length;i++){ if(r[i].name===name) return BOTCOL[i%BOTCOL.length]; }
    return '#9aa4b2';
  }
  // حرف مميّز لكل بوت: لو حرفين بيبدأوا بنفس الحرف، التاني بياخد أول حرف مختلف في اسمه.
  function botInitial(name){
    var r=(st.data&&st.data.roster)||[];
    var used={};
    for(var i=0;i<r.length;i++){
      var n=String(r[i].name||'?'), pick=n.charAt(0)||'?';
      for(var k=0;k<n.length;k++){ if(!used[n.charAt(k)]){ pick=n.charAt(k); break; } }
      used[pick]=1;
      if(r[i].name===name) return pick;
    }
    return String(name||'?').charAt(0);
  }
  function msgHTML(m, fresh){
    if(m.kind==='system'){
      return '<div class="msg sys'+(fresh?' fresh':'')+'" dir="auto">'+esc(m.body)+'</div>';
    }
    var mine=isMine(m.sender);
    var cls='msg '+(mine?'me':'bot');
    var who=mine?(NAME_MAP[norm(st.name)]||st.name||'أنت'):m.sender;
    var col=mine?'':botColor(m.sender);
    return '<div class="'+cls+(fresh?' fresh':'')+'"'+(mine?'':' style="--bc:'+col+'"')+'>'+
      '<div class="meta">'+(mine?'<span class="you">أنت</span>':'<span class="bdot"></span>')+'<b'+(mine?'':' style="color:'+col+'"')+'>'+esc(who)+'</b><span class="tm">'+hm(m.created_at)+'</span>'+
        ((m.dup&&m.dup>1)?'<span class="dup">×'+ar(m.dup)+'</span>':'')+'</div>'+
      '<div class="bubble" dir="auto">'+esc(m.body)+'</div></div>';
  }

  function emptyHTML(s){
    var has=(s.lanes||[]).length>0;
    return '<div class="empty"><div class="glyph">◆</div><h3>الغرفة هادية</h3><p>'+
      (has?'المسارات شغالة فوق، ومفيش رسايل لسه.':'لسه مفيش مسارات ولا رسايل.')+
      '</p><p style="margin-top:8px">أي رسالة منك بتبدأ جولة من 4 ردود.</p></div>';
  }

  function messages(s){
    var box=$('messages'); var list=st.extra.concat(visible(s));
    var near=box.scrollHeight-box.scrollTop-box.clientHeight<160;
    if(!list.length){ box.innerHTML=emptyHTML(s); return; }
    var fresh=st.maxId||0;
    var more=st.more||s.hasMore;
    box.innerHTML=(more?'<button class="older" id="olderBtn" type="button">↑ فيه رسائل أقدم — اضغط تشوفها</button>':'')+
      list.map(function(m){ return msgHTML(m, fresh && m.id>fresh); }).join('');
    st.maxId=list[list.length-1].id;
    if(near||!fresh) box.scrollTop=box.scrollHeight;
  }

  function loadOlder(){
    var before=st.oldest||0; if(!before) return;
    var h=hdr(); delete h['if-none-match'];
    note('بجيب اللي أقدم…', 4000);
    fetch('/api/state?before='+before,{headers:h}).then(function(r){ return r.json(); }).then(function(j){
      var add=visible(j).filter(function(m){ return !st.extra.some(function(x){ return x.id===m.id; }); });
      st.extra=add.concat(st.extra);
      st.oldest=j.oldestId||st.oldest; st.more=!!j.hasMore;
      st.key=''; if(st.data) messages(st.data);
      var b=$('olderBtn'); if(b) b.scrollIntoView({block:'center'});
    }).catch(function(){ note('مش قادر أجيب الأقدم — جرّب تاني'); });
  }

  function typing(){
    var el=$('typing');
    if(st.note && Date.now() < st.noteUntil){ el.innerHTML='<span>'+esc(st.note)+'</span>'; return; }
    if(st.paused){ el.innerHTML='<span>البوتات موقوفة</span>'; return; }
    if(st.pending>0){ el.innerHTML='<span class="dots"><i></i><i></i><i></i></span><span>البوتات بتتكلم</span>'; return; }
    el.innerHTML='';
  }

  function render(s){
    st.data=s; st.paused=!!s.paused; st.pending=s.pending||0;
    $('strip').innerHTML=strip(s);
    $('railSum').textContent=railSum(s);
    renderTopic(s); renderStall(s);
    st.oldest=s.oldestId||st.oldest; st.more=!!s.hasMore;
    var k=(s.messages.length?s.messages[0].id:0)+':'+(s.messages.length?s.messages[s.messages.length-1].id:0)+':'+s.messages.length;
    if(k!==st.key){ st.key=k; messages(s); }
    var p=$('pauseBtn');
    p.className='btn sm '+(s.paused?'on':'ghost');
    p.textContent=s.paused?'تشغيل':'إيقاف';
    p.setAttribute('aria-pressed', s.paused?'true':'false');
    typing();
    if(st.lane && !busyTyping()){ var sig=laneSig(st.lane); if(sig!==st.laneSig){ st.laneSig=sig; openLane(st.lane,true); } }
  }

  function laneSig(name){
    var s=st.data||{};
    var L=(s.lanes||[]).filter(function(x){ return x.name===name; })[0]||{};
    var sp=(s.steps||[]).filter(function(x){ return x.lane===name; });
    return [L.name,L.status,L.now,L.stopped,L.updated_at,sp.length,sp.length?sp[0].id:0].join('|');
  }

  function openLane(name, quiet){
    // مسار في لوحة قديمة مالوش شيت: الشيت فيه أزرار تكليف وإيقاف بتدّعي شغل حي.
    if(boardStale(st.data||{})) return;
    st.lane=name;
    var s=st.data||{}; var L=(s.lanes||[]).filter(function(x){ return x.name===name; })[0];
    if(!L) return;
    var prev=$('laneTask'); var typed=prev?prev.value:''; var foc=prev&&document.activeElement===prev; var caret=foc?prev.selectionStart:0;
    var k=laneState(L);
    var steps=(s.steps||[]).filter(function(x){ return x.lane===name; }).slice(0,8);
    var sug=(s.suggestions||[]).filter(function(x){ return x.lane===name; }).slice(0,2);
    $('lanePanel').innerHTML='<div class="grab"></div>'+
      '<h2>'+esc(L.name)+' <span class="pill '+k+'">'+(k==='stall'?'ساكت':esc(L.status))+'</span></h2>'+
      '<div class="sub">'+(L.now?esc(L.now):'مفيش تحديث لسه')+(L.now?' · '+ago(L.updated_at):'')+'</div>'+
      (L.status==='خلص'?'<div class="sub tight note">ده تقرير مكتوب، مش ملف — مفيش حاجة تتفتح منه لسه.</div>':'')+
      '<div class="row"><button class="btn '+(L.stopped?'primary':'ghost')+' sm" data-toggle="'+esc(L.name)+'" data-stop="'+(L.stopped?0:1)+'">'+(L.stopped?'تشغيل المسار':'إيقاف المسار')+'</button></div>'+
      '<div class="row"><input id="laneTask" placeholder="كلّفه بمهمة…"><button class="btn primary sm" data-assign="'+esc(L.name)+'">كلّف</button></div>'+
      (sug.length?sug.map(function(x){ return '<div class="sug"><div class="sug-t"><b style="color:'+botColor(x.bot)+'">مقترح من '+esc(x.bot)+'</b><span class="sug-d">—</span><span>'+esc(x.text)+'</span></div>'+
        '<div class="sug-a"><button class="btn primary sm" data-sug="'+x.id+'" data-sug-lane="'+esc(name)+'" data-sug-text="'+esc(x.text)+'">كلّفه</button>'+
        '<button class="btn ghost sm" data-sug-x="'+x.id+'">شيل</button></div></div>'; }).join(''):'')+
      '<div class="sep"></div><div class="sect">آخر خطواته</div>'+
      (steps.length?steps.map(function(x){ return '<div class="step"><span style="flex:1">'+esc(x.body)+'</span><span class="tm">'+hm(x.created_at)+'</span></div>'; }).join(''):'<div class="sub tight">مفيش خطوات منه لسه.</div>')+
      '<div class="row" style="margin-top:16px"><button class="btn ghost wide" id="closeLane">إغلاق</button></div>';
    var nt=$('laneTask');
    if(nt && typed) nt.value=typed;
    if(nt && foc){ nt.focus(); try{ nt.setSelectionRange(caret,caret); }catch(e){} }
    if(!quiet) $('laneSheet').classList.remove('hidden');
  }

  function renderSettings(s){
    var roster=s.roster||[], provs=s.providers||[];
    var typedKeys={}, actEl=document.activeElement, actKey=(actEl&&actEl.dataset)?actEl.dataset.provkey:'';
    var actCaret=actKey?actEl.selectionStart:0;
    var sel=$('botProvider')?$('botProvider').value:'';
    Array.prototype.forEach.call(document.querySelectorAll('[data-provkey]'), function(el){ if(el.value) typedKeys[el.dataset.provkey]=el.value; });
    var keysHeld=provs.filter(function(p){ return p.hasKey; }).length;
    $('rosterNote').textContent=(roster.length? roster.map(function(b){ return b.name; }).join(' و')+' في الغرفة' : 'مفيش بوتات لسه');
    $('provCount').textContent=ar(keysHeld)+' من '+ar(provs.length)+' مزوّدين عندهم مفاتيح';
    $('rosterList').innerHTML=roster.map(function(b){
      var initial=botInitial(b.name);
      var bc=botColor(b.name);
      var confirming=st.confirmId===b.id;
      return '<div class="card-row"><span class="who" style="background:'+bc+'22;color:'+bc+';border-color:'+bc+'44">'+esc(initial)+'</span>'+
        '<div><div class="nm">'+esc(b.name)+'</div><div class="mt">'+esc(b.provider)+'</div></div>'+
        '<div class="acts"><button class="btn ghost sm" data-bot="'+b.id+'">'+(b.enabled?'إيقاف':'تشغيل')+'</button>'+
        '<button class="btn danger sm" data-remove="'+b.id+'">'+(confirming?'متأكد؟':'حذف')+'</button></div></div>';
    }).join('');
    $('botProvider').innerHTML=provs.map(function(p){ return '<option value="'+esc(p.slug)+'">'+esc(p.label)+(p.hasKey?'':' (مفتاح ناقص)')+'</option>'; }).join('');
    var artLane=$('artLane'), laneNames=(s.lanes||[]).map(function(L){ return L.name; });
    if(artLane && artLane.dataset.sig!==laneNames.join('|')){
      artLane.dataset.sig=laneNames.join('|');
      artLane.innerHTML=laneNames.map(function(n){ return '<option>'+esc(n)+'</option>'; }).join('');
    }
    var arts=s.artifacts||[];
    if($('artList')) $('artList').innerHTML = arts.length ? arts.map(function(a){
      var state=(a.status==='confirmed'?'متفق عليه':'مقترح — افتحه الأول')+(a.producer?' · '+a.producer:'')+(a.status==='confirmed'&&a.http_status?' · '+a.http_status:'');
      return '<div class="row" style="align-items:center">'+
        '<a class="chip" href="'+esc(a.url)+'" target="_blank" rel="noopener noreferrer">'+esc(a.label)+'</a>'+
        '<span class="sub" style="flex:1">'+esc(a.lane)+' · '+state+'</span>'+
        (a.status==='confirmed'?'':'<button class="btn primary sm" data-art-ok="'+a.id+'">وافق</button>')+
        '<button class="btn ghost sm" data-art-del="'+a.id+'">امسح</button></div>';
    }).join('') : '<div class="sub">مفيش حاجة مضافة لسه.</div>';
    $('provList').innerHTML=provs.map(function(p){
      var ok=p.hasKey;
      return '<div class="card-row"><span class="who '+(ok?'on':'')+'">'+(ok?'✓':'–')+'</span>'+
        '<div><div class="nm">'+esc(p.label)+'</div><div class="mt">'+(ok?'مفتاح موجود':'مفتاح ناقص')+'</div></div>'+
        '<div class="acts">'+(ok?'':'<input data-provkey="'+esc(p.slug)+'" placeholder="حط المفتاح" style="width:132px;padding:8px 10px;border-radius:10px;border:1px solid var(--line2);background:var(--s2);color:var(--tx);font-size:13px;font-family:var(--f);outline:none">'+
          '<button class="btn primary sm" data-savekey="'+esc(p.slug)+'">حفظ</button>')+'</div></div>';
    }).join('');
    Object.keys(typedKeys).forEach(function(slug){
      var el=document.querySelector('[data-provkey="'+slug+'"]'); if(!el) return;
      el.value=typedKeys[slug];
      if(slug===actKey){ el.focus(); try{ el.setSelectionRange(actCaret,actCaret); }catch(e){} }
    });
    if(sel){ try{ $('botProvider').value=sel; }catch(e){} }
  }

  function load(){
    var q = st.name ? ('?name=' + encodeURIComponent(st.name)) : '';
    var h = hdr(); if(st.etag) h['if-none-match'] = st.etag;
    return fetch('/api/state' + q, {headers: h}).then(function(r){
      if(r.status === 304){ st.fails=0; $('conn').classList.add('on'); $('netbar').classList.add('hidden'); return { unchanged:true }; }
      if(r.status === 401){ gate('اكتب كود الغرفة علشان تدخل'); return null; }
      if(!r.ok) throw new Error('http '+r.status);
      var tag = r.headers.get('etag'); if(tag) st.etag = tag;
      return r.json();
    }).then(function(j){
      if(!j) return null;
      st.fails=0;
      $('conn').classList.add('on'); $('netbar').classList.add('hidden');
      if(!st.booted){ st.booted=true; document.body.classList.remove('booting'); }
      if(j.unchanged){ if(st.pending>0 && !st.paused && (!st.busy || Date.now()-st.busyAt>20000)) tick(); return j; }
      render(j);
      if(!$('settingsSheet').classList.contains('hidden') && !busyTyping()) renderSettings(j);
      if(j.pending>0 && !j.paused && (!st.busy || Date.now()-st.busyAt>20000)) tick();
      return j;
    }).catch(function(){
      st.fails++;
      $('conn').classList.remove('on');
      // الصفحة مش بتسكت: لو ماقدرتش تدخل، بتقول.
      if(!st.booted && st.fails>=2){ gate('مش قادر أوصل بالغرفة دلوقتي. جرّب تحديث الصفحة.'); return; }
      if(st.booted && st.fails>=2){ $('netbar').classList.remove('hidden'); }
    });
  }

  // الأدوار بتمشي مع بعض مش واحد ورا التاني: الغرفة بتتكلم زي ناس قاعدة مع بعض،
  // مش زي اتصال بطيء. كل سلسلة بتاخد دور لوحدها، والسيرفر هو اللي بيمنع التكرار.
  function tick(){
    if(st.busy && Date.now()-st.busyAt < 20000) return;
    st.busy = true; st.busyAt = Date.now();
    var myId = (st.tickSeq = (st.tickSeq||0)+1);
    var lanes = Math.max(1, Math.min(3, Number(st.data&&st.data.maxBots)||2));
    function chain(){
      var hops = 0;
      function next(){
        if(hops >= 4) return Promise.resolve();
        hops++;
        // سقف لكل طلب: الطلب المعلّق ما يقفلش الغرفة لو التاب نام أو الشبكة اتقطعت.
        var ctl = null;
        try{ ctl = new AbortController(); }catch(e){}
        var t = setTimeout(function(){ try{ ctl && ctl.abort(); }catch(e){} }, 25000);
        return fetch('/api/tick',{method:'POST',headers:hdr(),signal:ctl?ctl.signal:undefined}).then(function(r){ return r.json(); }).then(function(j){
          clearTimeout(t);
          if(!j || j.idle || j.error) return null;
          return next();
        }).catch(function(){ clearTimeout(t); return null; });
      }
      return next();
    }
    var all = [];
    for(var i=0;i<lanes;i++) all.push(chain());
    Promise.all(all).then(function(){ return load(); }).then(function(){ if(st.tickSeq===myId) st.busy=false; }).catch(function(){ if(st.tickSeq===myId) st.busy=false; });
  }

  function say(body){
    if(!st.name || !body) return Promise.resolve();
    return fetch('/api/say',{method:'POST',headers:hdr(),body:JSON.stringify({name:st.name, body:body, client:st.client})})
      .then(function(r){ return r.json(); }).then(function(j){ st.key=''; return load(); })
      .catch(function(){ $('netbar').classList.remove('hidden'); });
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
    }).catch(function(){ $('gateMsg').textContent = 'مش قادر أوصل بالسيرفر، جرّب تاني'; });
  }

  function send(){
    var t = $('input').value.trim();
    if(!t || !st.name || st.sending) return;
    st.sending = true;
    $('input').value=''; $('input').style.height='auto'; $('send').disabled=true;
    var mid='m'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    function putBack(){ if(!$('input').value){ $('input').value=t; $('send').disabled=false; $('input').style.height='auto'; } }
    function attempt(n){
      fetch('/api/say',{method:'POST',headers:hdr(),body:JSON.stringify({name:st.name, body:t, client:st.client, mid:mid})})
        .then(function(r){
          if(r.status===401){ gate('اكتب كود الغرفة علشان تدخل'); throw new Error('gate'); }
          if(!r.ok) throw new Error('http '+r.status);
          return r.json();
        }).then(function(j){
          st.sending=false;
          if(j && j.error){ note(j.message||'مش قادر أبعت'); putBack(); return load(); }
          if(j && j.truncated){ note('الرسالة طويلة — اتبعت أول '+j.len+' حرف بس', 12000); }
          st.etag=''; load(); setTimeout(load, 1400);
        }).catch(function(e){
          if(String(e&&e.message)==='gate'){ st.sending=false; putBack(); return; }
          if(n<1){ note('مفيش اتصال — بحاول تاني'); setTimeout(function(){ attempt(n+1); }, 1200); return; }
          st.sending=false; putBack();
          note('مش قادر أبعت — الرسالة رجعتلك، جرّب تاني', 12000);
        });
    }
    attempt(0);
  }

  function post(url, body, after){
    fetch(url,{method:'POST',headers:hdr(),body:JSON.stringify(body)}).then(function(r){ return r.json(); }).then(function(j){
      if(after) after(j); st.key=''; st.etag=''; load();
    }).catch(function(){ $('netbar').classList.remove('hidden'); });
  }

  function toggleRail(){
    var b=$('railBtn'), s=$('strip');
    var open=b.getAttribute('aria-expanded')==='true';
    b.setAttribute('aria-expanded', open?'false':'true');
    if(open){ s.setAttribute('hidden',''); } else { s.removeAttribute('hidden'); }
  }

  document.addEventListener('click', function(e){
    var t=e.target; if(!t || !t.closest) return;
    if(t.id==='joinBtn') return join();
    if(t.id==='send') return send();
    if(t.id==='retryBtn'){ return load(); }
    if(t.id==='olderBtn'){ return loadOlder(); }
    if(t.id==='topicBtn'||t.id==='topicEdit'){ return editTopic(); }
    if(t.id==='topicSave'){ return saveTopic(); }
    if(t.id==='topicCancel'){ return closeTopic(); }
    var sx=t.closest('[data-sug-x]');
    if(sx){ return post('/api/suggestion',{id:Number(sx.getAttribute('data-sug-x'))}); }
    var sg=t.closest('[data-sug]');
    if(sg){ return post('/api/assign',{lane:sg.getAttribute('data-sug-lane'), text:sg.getAttribute('data-sug-text'), suggestId:Number(sg.getAttribute('data-sug'))}); }
    if(t.closest('[data-stall-assign]')){ var sn=$('stall').dataset.lane; if(sn){ openLane(sn); var si=$('laneTask'); if(si) si.focus(); } return; }
    if(t.closest('[data-stall-stop]')){ var sn2=$('stall').dataset.lane; if(sn2) return post('/api/lane',{lane:sn2, stopped:true}); }
    if(t.closest('#railBtn')) return toggleRail();
    if(t.id==='pauseBtn') return post('/api/pause',{paused: !st.paused});
    if(t.id==='gearBtn'){ $('settingsSheet').classList.remove('hidden'); if(st.data) renderSettings(st.data); return; }
    if(t.id==='closeSettings'){ $('settingsSheet').classList.add('hidden'); return; }
    if(t.dataset && (t.dataset.artOk || t.dataset.artDel)){
      var body = t.dataset.artOk ? {id:Number(t.dataset.artOk), action:'confirm'} : {id:Number(t.dataset.artDel), action:'delete'};
      var hh=hdr(); if(st.admin) hh['x-admin-code']=st.admin;
      fetch('/api/artifact/confirm',{method:'POST',headers:hh,body:JSON.stringify(body)}).then(function(){ return load(); });
      return;
    }
    if(t.id==='artAdd'){
      var lane=($('artLane')||{}).value, label=($('artLabel')||{}).value.trim(), url=($('artUrl')||{}).value.trim();
      if(!label || !url){ note('اكتب اسم الحاجة والرابط'); return; }
      var h2=hdr(); if(st.admin) h2['x-admin-code']=st.admin;
      fetch('/api/artifact',{method:'POST',headers:h2,body:JSON.stringify({lane:lane, label:label, url:url})})
        .then(function(r){ return r.json(); }).then(function(j){
          if(j && j.error){ note(j.error); return; }
          $('artLabel').value=''; $('artUrl').value='';
          note('اتضافت. افتحها ووافق عليها عشان تظهر');
          return load();
        });
      return;
    }
    if(t.id==='closeLane'){ st.lane=''; st.laneSig=''; $('laneSheet').classList.add('hidden'); return; }
    var op=t.closest('[data-open]'); if(op) return openLane(op.getAttribute('data-open'));
    if(PREVIEW) return;
    var tg=t.closest('[data-toggle]'); if(tg) return post('/api/lane',{lane:tg.getAttribute('data-toggle'), stopped: tg.getAttribute('data-stop')==='1'});
    var as=t.closest('[data-assign]');
    if(as){ var v=$('laneTask')?$('laneTask').value.trim():''; if(v) return post('/api/assign',{lane:as.getAttribute('data-assign'), text:v}); return; }
    var bt=t.closest('[data-bot]'); if(bt) return post('/api/bots',{toggle: Number(bt.getAttribute('data-bot'))});
    var rm=t.closest('[data-remove]');
    if(rm){ var id=Number(rm.getAttribute('data-remove'));
      if(st.confirmId!==id){ st.confirmId=id; if(st.data) renderSettings(st.data); return; }
      st.confirmId=0; return post('/api/bots',{remove:id}, function(j){ if(j&&j.error){ $('provNote').textContent='⚠️ '+j.error; } }); }
    var sk=t.closest('[data-savekey]');
    if(sk){ var slug=sk.getAttribute('data-savekey'); var inp=document.querySelector('[data-provkey="'+slug+'"]');
      var kv=inp?inp.value.trim():''; if(kv) post('/api/providers',{setKey:slug, key:kv}, function(j){ if(j&&j.error) $('provNote').textContent='⚠️ '+j.error; }); return; }
    if(t.id==='botAdd'){
      var bn=$('botName').value.trim(), bp=$('botProvider').value, bm=$('botModel').value.trim();
      if(bn&&bm) post('/api/bots',{name:bn,provider:bp,model:bm}, function(j){
        if(j&&j.error){ $('provNote').textContent='⚠️ '+j.error; return; }
        $('botName').value=''; $('botModel').value=''; });
      return;
    }
    if(t.id==='provAdd'){
      var pl=$('provLabel').value.trim(), pu=$('provUrl').value.trim(), pk=$('provKey').value.trim();
      if(pl&&pu&&pk) post('/api/providers',{label:pl,baseUrl:pu,key:pk}, function(j){
        if(j&&j.error){ $('provNote').textContent='⚠️ '+j.error; return; }
        $('provLabel').value=''; $('provUrl').value=''; $('provKey').value=''; });
      return;
    }
    if(t.classList && t.classList.contains('sheet')){
      t.classList.add('hidden'); if(t.id==='laneSheet') st.lane=''; return;
    }
  });

  document.addEventListener('keydown', function(e){
    if(e.key!=='Enter' && e.key!==' ') return;
    var el=document.activeElement;
    if(el && el.getAttribute && el.getAttribute('data-open')){ e.preventDefault(); openLane(el.getAttribute('data-open')); }
  });

  $('nameInput').addEventListener('keydown', function(e){ if(e.key==='Enter') join(); });
  $('input').addEventListener('keydown', function(e){ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
  $('input').addEventListener('input', function(e){
    e.target.style.height='auto'; e.target.style.height = Math.min(e.target.scrollHeight,120)+'px';
    $('send').disabled = !e.target.value.trim();
  });
  $('input').addEventListener('focus', function(){ $('app').classList.add('typing'); });
  $('adminCode').addEventListener('input', function(e){ st.admin = e.target.value.trim(); });
  $('input').addEventListener('blur', function(){ $('app').classList.remove('typing'); });

  function previewState(kind){
    var now=Date.now();
    var lanes=[
      {name:'المشية',status:'شغال',now:'باقي 36 إطار في دورة المشي — أكمّل؟',updated_at:now-120000,stopped:0},
      {name:'الإضاءة',status:'خلص',now:'3 أنوار فيل جاهزة ورايحة للدمج',updated_at:now-540000,stopped:0},
      {name:'الخارجي',status:'شغال',now:'بسترندر أول لقطة من السبعة',updated_at:now-240000,stopped:0},
      {name:'الدمج',status:'شغال',now:'حطيت إضاءة المشاهد الداخلية على anim29',updated_at:now-960000,stopped:0},
      {name:'الصوت',status:'خلص',now:'الموسيقى التصويرية خلصت',updated_at:now-3600000,stopped:0},
      {name:'الرندر',status:'مستني',now:'',updated_at:now,stopped:0},
      {name:'الموقع',status:'واقف',now:'مستني موافقتك على الشكل الجديد',updated_at:now-7200000,stopped:1}
    ];
    var steps=[
      {id:9,lane:'الدمج',body:'الأوضة والفصل والسراديب نوّروا، المكتبة زي ما هي بالظبط',created_at:new Date(now-600000).toISOString()},
      {id:8,lane:'الدمج',body:'جهزت المقارنة: anim29 فيه 2647 عنصر و8 لمبات',created_at:new Date(now-1500000).toISOString()},
      {id:7,lane:'المشية',body:'ظبطت الحركة في آخر 20 إطار',created_at:new Date(now-2400000).toISOString()}
    ];
    var msgs=[];
    if(kind==='one'){
      msgs=[{id:1,sender:'مازن عمر',kind:'human',body:'ابدأوا بمشهد الفصل، عايز أشوف الإضاءة الأول.',created_at:new Date(now-180000).toISOString()}];
    } else if(kind==='fifty'){
      var pool=[
        ['مازن عمر','human','مشهد الفصل محتاج يبقى أدفأ شوية.'],
        ['جيميناي','bot','تمام، هزوّد دفء النور الأساسي 8% وأرندر لقطة تجربة.'],
        ['جروق','bot','أنا هظبط الرطوبة في الهوا عشان الضباب يبان خفيف.'],
        ['مازن عمر','human','المشية لسه متلخبطة في آخر المشهد.'],
        ['جيميناي','bot','راجعت 36 إطار، فيهم 6 محتاجين إعادة توقيت.'],
        ['جروق','bot','هبعت نسخة للمراجعة بعد ما أخلص التوقيت.'],
        ['النظام','system','الإضاءة خلصت المشهد الخامس.'],
        ['مازن عمر','human','الصوت واطي في المشهد اللي فيه مطر.'],
        ['جيميناي','bot','هرفع المطر 3 ديسيبل وأسيب الحوار زي ما هو.'],
        ['جروق','bot','الموسيقى محتاجة تقف لحظة قبل الجملة الأخيرة.']
      ];
      for(var i=0;i<50;i++){
        var p=pool[i%pool.length];
        msgs.push({id:100+i,sender:p[0],kind:p[1],body:p[2],created_at:new Date(now-(50-i)*95000).toISOString()});
      }
    }
    return {messages:msgs,tasks:[],online:[],pending:kind==='one'?2:0,paused:false,lanes:lanes,steps:steps,
      roster:[{id:1,name:'جيميناي',provider:'gemini',model:'gemini-flash-lite-latest',enabled:1},
              {id:2,name:'جروق',provider:'groq',model:'openai/gpt-oss-120b',enabled:1}],
      providers:[{slug:'gemini',label:'Gemini',hasKey:true},{slug:'groq',label:'Groq',hasKey:true},
                 {slug:'openrouter',label:'OpenRouter',hasKey:false},{slug:'cerebras',label:'Cerebras',hasKey:false},
                 {slug:'mistral',label:'Mistral',hasKey:false}],
      maxBots:4};
  }

  if(PREVIEW){
    if(!st.name) st.name='Mazen';
    st.code=st.code||'preview'; st.booted=true;
    document.body.classList.remove('booting');
    $('join').classList.add('hidden'); $('app').classList.remove('hidden');
    render(previewState(PREVIEW));
    return;
  }

  if(st.name && st.code){ $('join').classList.add('hidden'); $('app').classList.remove('hidden'); }
  load(); POLL=setInterval(load, 2500);
  document.addEventListener('visibilitychange', function(){
    if(document.hidden){ if(POLL){ clearInterval(POLL); POLL=null; } }
    else { if(!POLL) POLL=setInterval(load, 2500); st.busy=false; st.etag=''; st.key=''; load(); }
  });
  setInterval(function(){ if(st.data){ $('strip').innerHTML = strip(st.data); $('railSum').textContent = railSum(st.data); } }, 30000);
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
