{
const G=window.GLYPHS,SETS={upper:G.upper,lower:G.lower,digits:G.digits,bonus:G.bonus};
const BASE=[...Object.keys(G.upper),...Object.keys(G.digits),...Object.keys(G.lower)];
const ALL=[...BASE,...Object.keys(G.bonus)];/* order is part of the progress link: append only */
const strokesOf=c=>G.upper[c]||G.lower[c]||G.digits[c]||G.bonus[c];
const setOf=c=>c in G.digits?'digits':c in G.bonus?'bonus':c in G.lower?'lower':'upper';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const root=document.documentElement,NS='http://www.w3.org/2000/svg';
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(v=>v[1]);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- saved settings and progress (this browser only) ---------- */
const load=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v&&typeof v==='object'?v:d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
/* ---------- child profiles: each child keeps their own stars, medals, days, treasures and kid settings under
   wa-p-{id}-{key}. Language, sound and voice belong to the device (wa-settings). The page reloads to switch child,
   so every piece of state below is simply loaded for the active child. ---------- */
const DEV=['lang','sound','voice'],PKEYS=['stars','medals','days','boards','ink','seen'];
const PICS=['🦊','🐼','🐸','🦁','🐨','🐯','🐰','🐻','🐙','🦄','🐢','🐳','🐝','🦉','🐧','🐞'];
const COLS=['#ff5fa2','#1769d1','#19b36b','#ffb020','#a35de0','#e5484d','#14a9b8','#f07c2a'];
const MAXP=8,pkey=(id,k)=>`wa-p-${id}-${k}`,newId=()=>Math.random().toString(36).slice(2,8);
const pick1=(all,used)=>all.find(x=>!used.includes(x))??all[used.length%all.length];
let PROF=load('wa-profiles',null);
if(!PROF||!Array.isArray(PROF.list)||!PROF.list.length){/* first run, or progress from before profiles: it becomes the first child */
 const id=newId(),old=load('wa-settings',{}),mine={},dev={};
 for(const k in old)(DEV.includes(k)?dev:mine)[k]=old[k];
 PKEYS.forEach(k=>{const v=localStorage.getItem('wa-'+k);if(v!==null)try{localStorage.setItem(pkey(id,k),v)}catch(e){}});
 save(pkey(id,'settings'),mine);PROF={list:[{id,pic:PICS[0],col:0}],active:id};save('wa-profiles',PROF);save('wa-settings',dev);
 PKEYS.forEach(k=>localStorage.removeItem('wa-'+k))}
if(!PROF.list.some(p=>p.id===PROF.active))PROF.active=PROF.list[0].id;
const PID=PROF.active,pk=k=>pkey(PID,k),saveProf=()=>save('wa-profiles',PROF);
const profSet=id=>Object.fromEntries(Object.entries(load(pkey(id,'settings'),{})).filter(([k])=>!DEV.includes(k)));
const S=Object.assign({kid:null,labels:'icons',sound:'on',voice:'on',rating:'normal',level:'trace',size:'m',name:'',auto:'on',lang:'en'},
 Object.fromEntries(Object.entries(load('wa-settings',{})).filter(([k])=>DEV.includes(k))),profSet(PID));
/* ---------- language (js/i18n.js): English first, German second; missing keys fall back to English ---------- */
const I18N=window.I18N;if(!I18N[S.lang])S.lang='en';
const t=(k,...a)=>{const L=I18N[S.lang],v=k in L?L[k]:I18N.en[k];return typeof v==='function'?v(...a):v};
const de=()=>S.lang==='de'?I18N.de:null;
const rName=r=>(de()&&de().items[r.id]||[r.name])[0];
const rHow=r=>(de()&&de().items[r.id]||[0,r.how])[1];
const stk=c=>(de()?de().stickerSet:window.REWARDS.stickers)[c];
let stars=load(pk('stars'),{}),medals=load(pk('medals'),{});
const saveS=()=>{const dev={},mine={};for(const k in S)(DEV.includes(k)?dev:mine)[k]=S[k];save('wa-settings',dev);save(pk('settings'),mine)},
 saveStars=()=>save(pk('stars'),stars),saveMedals=()=>save(pk('medals'),medals);

/* ---------- sound and voice ---------- */
let ac=null;
function tone(f,at,dur,type='triangle',g=.16){
 try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const t=ac.currentTime+at,o=ac.createOscillator(),v=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.02);v.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(v).connect(ac.destination);o.start(t);o.stop(t+dur+.05)}catch(e){}}
const sfx={
 tap(){if(S.sound==='on')tone(880,0,.08,'sine',.08)},
 win(n){if(S.sound!=='on')return;[523,659,784,1047,1319].slice(0,n+2).forEach((f,i)=>tone(f,i*.11,.35));if(n===3)[1568,2093].forEach((f,i)=>tone(f,.6+i*.09,.4,'sine',.1))},
 fanfare(){if(S.sound!=='on')return;[523,523,659,784,659,784,1047].forEach((f,i)=>tone(f,i*.13,.3,'square',.07))},
 soft(){if(S.sound==='on'){tone(392,0,.25);tone(330,.18,.35)}}};
/* a voice for the current language: only voices of that language are used, so speech never drifts to English.
   Only voices installed on the device (localService): online voices would send the text, such as the child's name, to a speech service. */
const vTag=v=>v.lang.replace('_','-');
function voiceFor(tag){const base=tag.slice(0,2).toLowerCase(),
  m=speechSynthesis.getVoices().filter(v=>v.localService&&vTag(v).toLowerCase().split('-')[0]===base),ex=m.filter(v=>vTag(v)===tag),pool=ex.length?ex:m;
 return pool.find(v=>v.default)||pool[0]||null}
if(window.speechSynthesis){speechSynthesis.getVoices();speechSynthesis.addEventListener?.('voiceschanged',()=>speechSynthesis.getVoices())}
/* speaking straight after cancel() can make some browsers ignore the chosen voice, so a cut-off line waits a moment */
let sayT=0;
function say(text){if(S.voice!=='on'||!window.speechSynthesis||!text)return;clearTimeout(sayT);
 try{const busy=speechSynthesis.speaking||speechSynthesis.pending,tag=t('voice');speechSynthesis.cancel();
  const go=()=>{try{const v=voiceFor(tag);if(!v)return;/* no voice on the device: stay quiet */const u=new SpeechSynthesisUtterance(text);u.lang=tag;u.voice=v;u.rate=.9;u.pitch=1.15;speechSynthesis.speak(u)}catch(e){}};
  if(busy)sayT=setTimeout(go,80);else go()}catch(e){}}
const sayChar=c=>say(c in G.digits?t('sayNumber',c):c==='ß'?t('sayEszett'):c!==c.toUpperCase()?t('saySmall',c):t('sayBig',c));

/* ---------- confetti ---------- */
const fx=$('#fx'),fc=fx.getContext('2d');let parts=[],fxRaf=0;
/* styles: '' party (default), fireworks, bubbles, snow; the last three are unlockable */
const fxFit=()=>{const d=devicePixelRatio||1,w=Math.round(innerWidth*d),h=Math.round(innerHeight*d);if(fx.width!==w||fx.height!==h){fx.width=w;fx.height=h}fc.setTransform(d,0,0,d,0,0)};
const fxRun=()=>{if(!fxRaf)fxRaf=requestAnimationFrame(tick)};
function confetti(n,ox,oy,style){
 if(reduce)return;const W=innerWidth,H=innerHeight;fxFit();
 const girl=root.dataset.kid==='girl',cols=girl?['#ff5fa2','#a35de0','#ffc93c','#ff9ecb','#7fd6ff']:['#1769d1','#19b36b','#ffb020','#ff5a4e','#6ff0ff'];
 const shapes=girl?['heart','heart','dot']:['star','star','sq'],st=style===undefined?eq('fx'):style;
 const P=o=>parts.push(Object.assign({r:0,vr:0,g:.28,dx:.99,dy:1,wob:0,ph:0,life:0,max:180},o));
 if(st==='fireworks')for(let b=0;b<3;b++){const cx=W*(.2+Math.random()*.6),cy=H*(.15+Math.random()*.3),col=pick(cols);
  for(let i=0;i<n/3;i++){const a=Math.random()*Math.PI*2,sp=2+Math.random()*5;P({x:cx,y:cy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,g:.05,dx:.97,dy:.97,s:4+Math.random()*3,c:i%4?col:'#fff',k:'dot',life:-b*22,max:110,fade:1})}}
 else if(st==='bubbles')for(let i=0;i<n*.6;i++)P({x:Math.random()*W,y:H+20+Math.random()*H*.5,vx:0,vy:-(1.5+Math.random()*2.5),g:0,dx:1,wob:1.2,ph:Math.random()*6,s:12+Math.random()*18,c:pick(cols),k:'bubble',max:420})
 else if(st==='snow')for(let i=0;i<n*.7;i++)P({x:Math.random()*W,y:-20-Math.random()*H*.6,vx:0,vy:1+Math.random()*1.8,g:0,dx:1,wob:1,ph:Math.random()*6,r:Math.random()*6,vr:.02,s:9+Math.random()*10,c:pick(['#9fd3ff','#c9b8ff','#7fc4ff']),k:'flake',max:520})
 else for(let i=0;i<n;i++){const a=-Math.PI/2+(Math.random()-.5)*2.4,sp=6+Math.random()*9;
  P({x:ox,y:oy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:Math.random()*6,vr:(Math.random()-.5)*.3,s:7+Math.random()*9,c:pick(cols),k:pick(shapes)})}
 fxRun();
}
/* pen trails: little things that follow the pen on the kids' writing areas (unlockable) */
let trailAt=null;
function trail(e,first){
 const k=eq('trail');if(!k||reduce)return;const x=e.clientX,y=e.clientY;
 if(first||!trailAt){trailAt={x,y,n:0};if(k==='feet')return}
 const L=trailAt,dist=Math.hypot(x-L.x,y-L.y);if(!first&&dist<(k==='feet'?30:k==='hearts'?20:9))return;
 const a=dist?Math.atan2(y-L.y,x-L.x):0;L.x=x;L.y=y;L.n++;fxFit();
 const P=o=>parts.push(Object.assign({r:0,vr:0,g:0,dx:1,dy:1,wob:0,ph:0,life:0,fade:1},o)),R=Math.random;
 if(k==='sparkle')P({x:x+(R()-.5)*14,y:y+(R()-.5)*14,vx:(R()-.5)*1.4,vy:-(.4+R()*1.2),g:.03,dx:.97,dy:.97,s:14+R()*12,r:R()*3,vr:.08,c:pick(['#ffd84a','#fff1a8','#ffffff','#ff9ee0','#9fe8ff']),k:'twinkle',max:55});
 else if(k==='hearts')P({x:x+(R()-.5)*10,y,vx:(R()-.5)*.8,vy:-(.6+R()*.8),s:16+R()*10,r:(R()-.5)*.5,c:pick(['#ff5fa2','#ff86b9','#e5484d','#ffadc8']),k:'heart',max:64});
 else{const side=L.n%2?1:-1,px=Math.cos(a+Math.PI/2)*16*side,py=Math.sin(a+Math.PI/2)*16*side;
  P({x:x+px,y:y+py,vx:0,vy:0,s:22,r:a+Math.PI/2,c:getComputedStyle(root).getPropertyValue('--band').trim()||'#1f3a93',k:'foot',flip:side,max:130})}
 fxRun()}
function drawPart(p){fc.save();fc.translate(p.x,p.y);fc.rotate(p.r);fc.fillStyle=fc.strokeStyle=p.c;const s=p.s;fc.beginPath();
 if(p.fade)fc.globalAlpha=Math.max(0,1-p.life/p.max);
 if(p.k==='bubble'){fc.lineWidth=2;fc.arc(0,0,s/2,0,7);fc.stroke();fc.beginPath();fc.fillStyle='rgba(255,255,255,.8)';fc.arc(-s*.18,-s*.18,s*.09,0,7);fc.fill();fc.restore();return}
 if(p.k==='flake'){fc.lineWidth=2;fc.lineCap='round';for(let i=0;i<3;i++){const a=i*Math.PI/3;fc.moveTo(Math.cos(a)*s/2,Math.sin(a)*s/2);fc.lineTo(-Math.cos(a)*s/2,-Math.sin(a)*s/2)}fc.stroke();fc.restore();return}
 if(p.k==='twinkle'){for(let i=0;i<8;i++){const r=i%2?s*.14:s*.5,a=i*Math.PI/4;fc.lineTo(Math.cos(a)*r,Math.sin(a)*r)}fc.fill();fc.restore();return}
 if(p.k==='foot'){fc.globalAlpha*=.8;fc.scale(p.flip,1);fc.ellipse(0,s*.15,s*.26,s*.42,0,0,7);fc.fill();fc.beginPath();
  [[-.2,-.42,.1],[0,-.5,.09],[.17,-.45,.08],[.3,-.33,.07]].forEach(([u,v,r])=>{fc.moveTo(u*s+r*s,v*s);fc.arc(u*s,v*s,r*s,0,7)});fc.fill();fc.restore();return}
 if(p.k==='heart'){fc.moveTo(0,s*.35);fc.bezierCurveTo(-s*.8,-s*.1,-s*.4,-s*.75,0,-s*.25);fc.bezierCurveTo(s*.4,-s*.75,s*.8,-s*.1,0,s*.35)}
 else if(p.k==='star'){for(let i=0;i<10;i++){const r=i%2?s*.25:s*.6,a=i*Math.PI/5-Math.PI/2;fc.lineTo(Math.cos(a)*r,Math.sin(a)*r)}}
 else if(p.k==='sq')fc.rect(-s/3,-s/3,s*.66,s*.66);else fc.arc(0,0,s/3,0,7);
 fc.fill();fc.restore()}
function tick(){fc.clearRect(0,0,innerWidth,innerHeight);
 parts=parts.filter(p=>p.life<p.max&&!(p.vy>=0&&p.y>innerHeight+40)&&!(p.vy<0&&p.y<-60));
 for(const p of parts){p.life++;if(p.life<0)continue;p.vy=(p.vy+p.g)*p.dy;p.vx*=p.dx;p.x+=p.vx+(p.wob?Math.sin(p.life*.05+p.ph)*p.wob:0);p.y+=p.vy;p.r+=p.vr;drawPart(p)}
 if(parts.length)fxRaf=requestAnimationFrame(tick);else{fxRaf=0;fc.clearRect(0,0,innerWidth,innerHeight)}}
const burst=(el,n)=>{const r=el.getBoundingClientRect();confetti(n,r.left+r.width/2,r.top+Math.min(r.height*.3,240))};

/* ---------- unlockables (js/rewards.js): worked out from stars and medals, never stored ---------- */
const RW=window.REWARDS,REAL=RW.items.filter(r=>r.need),item=id=>RW.items.find(r=>r.id===id);
const stats=()=>{const v=ALL.map(c=>stars[c]||0),m=Object.values(medals);
 return{tot:v.reduce((a,b)=>a+b,0),gold:v.filter(x=>x===3).length,set:(k,min)=>Object.keys(SETS[k]).filter(c=>(stars[c]||0)>=min).length,
  size:k=>Object.keys(SETS[k]).length,medals:t=>m.filter(x=>x>=t).length,md:id=>medals[id]||0,
  name:()=>{const cs=[...new Set([...(S.name||'').trim()].filter(strokesOf))];return cs.length?[cs.filter(c=>stars[c]===3).length,cs.length]:[0,1]}}};
const shown=r=>!r.lang||r.lang===S.lang;
const has=(r,st)=>!r.need||(([h,w])=>h>=w)(r.need(st||stats()));
const unl=id=>has(item(id));
const hint=(r,st)=>{const[h,w]=r.need(st||stats());return t('hint',rHow(r),h,w)};
/* what is in use: the saved choice, or the default if it is (no longer) unlocked */
const eq=k=>{const v=S[k]||'';return v&&unl(k+'-'+v)?v:''};
const dressOn=slot=>{const v=(S.dress||{})[slot]||'';return v&&unl('dress-'+v)?v:''};
const buddyOf=()=>eq('buddy')||(S.kid==='girl'?'bunny':'robot');
const buddyArt=b=>$('.buddy svg.'+b).innerHTML;
const dressSvg=(b,vs)=>vs.map(v=>`<g transform="translate(0 ${(RW.fit[b]||{})[RW.items.find(r=>r.k==='dress'&&r.v===v).slot]||0})">${RW.dress[v]}</g>`).join('');
const dressNow=()=>['head','eyes','neck'].map(dressOn).filter(Boolean);
let penFx='';
function applyRewards(kidView){
 const pen=item('pen-'+eq('pen'));penFx=pen.v;
 if(pen.col)root.style.setProperty('--kpen',pen.col);else root.style.removeProperty('--kpen');
 const b=buddyOf();root.dataset.buddy=b;$('#acc').innerHTML=dressSvg(b,dressNow());
 const sc=eq('scene');if(kidView&&sc)root.dataset.scene=sc;else delete root.dataset.scene;
 const pp=eq('paper');if(kidView&&pp)root.dataset.paper=pp;else delete root.dataset.paper;
 $('#segBonus').hidden=!bonusOpen()}
/* the German bonus letters: a practice set (and umlaut words in challenges) once unlocked, in German only */
const bonusOpen=()=>S.lang==='de'&&unl('ch-bonus');
const chars=()=>bonusOpen()?ALL:BASE;
/* what was already unlocked when unlocks were first seen is not announced again */
let seen=load(pk('seen'),null),CHI=[];/* CHI: challenge unlocks, filled in once the challenges are defined */
const markSeen=()=>{const st=stats();[...REAL,...CHI].forEach(r=>{if(shown(r)&&has(r,st))seen[r.id]=1});save(pk('seen'),seen)};
if(!seen){seen={};markSeen()}
let unlockQ=[];
function noteUnlocks(){const st=stats(),n=[...REAL,...CHI].filter(r=>shown(r)&&!seen[r.id]&&has(r,st));if(!n.length)return;n.forEach(r=>seen[r.id]=1);save(pk('seen'),seen);
 unlockQ.push(...n.filter((r,i)=>n.findIndex(x=>rName(x)===rName(r))===i))}/* Long words can open twice at once (letters and medal) */
function flushUnlocks(ms){if(!unlockQ.length)return;setTimeout(()=>{
 if(!unlockQ.length||$$('.sheet').some(x=>!x.hidden))return;/* waits for the open sheet; closing it calls this again */
 const list=unlockQ;unlockQ=[];
 $('#unTitle').textContent=list.length>1?t('newTreasures',list.length):t('newTreasure');
 $('#unList').innerHTML=list.map(r=>`<div class="tile">${tileArt(r)}<span class="tn">${esc(rName(r))}</span></div>`).join('');
 openSheet('#unlockSheet');sfx.fanfare();setTimeout(()=>confetti(160,innerWidth/2,innerHeight*.35),150);
 say(list.length>1?t('unlockedMany'):t('unlockedOne',rName(list[0])))},ms)}
let toastT=0;
function toast(m,quiet){const t=$('#toast');t.textContent=m;t.hidden=false;t.classList.remove('in');void t.offsetWidth;t.classList.add('in');clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3600);if(!quiet)say(m)}

/* ---------- practice days: a streak grows a plant. Kept in this browser only (not in the progress link) ---------- */
const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDay=(k,n)=>{const[y,m,d]=k.split('-').map(Number);return dayKey(new Date(y,m-1,d+n))};
let days=(v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[])(load(pk('days'),[]));
/* a streak still counts until the end of the day after the last practice */
function streak(){const s=new Set(days),today=dayKey();let k=s.has(today)?today:addDay(today,-1),n=0;while(s.has(k)){n++;k=addDay(k,-1)}return n}
function bestStreak(){let best=0,run=0,prev=null;for(const k of[...new Set(days)].sort()){run=prev&&addDay(prev,1)===k?run+1:1;best=Math.max(best,run);prev=k}return best}
const PLANT=[[14,'🌳'],[7,'🌻'],[5,'🌷'],[3,'🪴'],[2,'🌿'],[1,'🌱'],[0,'🌰']];
const plant=n=>PLANT.find(([m])=>n>=m)[1];
function renderStreak(){const n=streak(),el=$('#streak');el.innerHTML=`<span class="pl" aria-hidden="true">${plant(n)}</span>${n?`<b>🔥 ${n}</b>`:''}`;el.setAttribute('aria-label',n?t('streakNow',n):t('streakNone'))}
function practised(){const k=dayKey();if(days.includes(k))return;days.push(k);days=days.slice(-400);save(pk('days'),days);renderStreak();
 const n=streak();setTimeout(()=>{toast(n>1?t('streakUp',n):t('streakStart'),true);const el=$('#streak');el.classList.remove('grow');void el.offsetWidth;el.classList.add('grow')},2600)}

/* ---------- drawing pad, shared by every view; points kept in the view's own units so ink survives resizes ---------- */
let penSeen=false;
/* the eraser is one switch for every pad: it removes whole strokes, never parts of one, so the rating still sees
   clean strokes; it turns itself off once a gesture has erased something, so the next touch writes again */
let erasing=false;
function setErase(on){erasing=on;$$('.btn.erase').forEach(b=>b.setAttribute('aria-pressed',on));$$('canvas').forEach(c=>c.classList.toggle('erasing',on))}
function pad(cv,box,lw,onStart,onEnd,inkFx,trails){
 /* slots keeps each stroke at its place in the writing order; an erased stroke leaves a hole that the next new
    stroke fills, so redrawing a wrong first line still counts as the first line. hist makes Undo step back
    through both drawing and erasing. */
 const ctx=cv.getContext('2d');let slots=[],hist=[],cur=null,curId=null,rub=null,rubbed=false;
 const live=()=>slots.filter(Boolean),R=lw*2;
 const fit=()=>{const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;if(!r.width)return;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);redraw()};
 const seg=(a,b,i=0)=>{const f=inkFx&&inkFx();if(f==='rainbow')ctx.strokeStyle=`hsl(${(i*5)%360} 85% 55%)`;
  ctx.lineWidth=lw*(.55+b[2]*.9);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
  if(f==='glitter'){const h=Math.abs(Math.sin(b[0]*12.9898+b[1]*78.233)*43758.5453)%1;/* same sparkles on every redraw */
   if(h<.22){ctx.fillStyle=h<.11?'#fff':'#fff3a0';ctx.beginPath();ctx.arc(b[0]+((h*40)%1-.5)*lw,b[1]+((h*70)%1-.5)*lw,lw*.28,0,7);ctx.fill()}}};
 const style=()=>{ctx.strokeStyle=getComputedStyle(cv).color;ctx.lineCap=ctx.lineJoin='round'};
 function redraw(){const b=box(),sx=cv.width/b.w,sy=cv.height/b.h;ctx.setTransform(sx,0,0,sy,-b.x*sx,-b.y*sy);ctx.clearRect(b.x,b.y,b.w,b.h);style();
  for(const s of live()){if(s.length===1)seg(s[0],s[0]);for(let i=1;i<s.length;i++)seg(s[i-1],s[i],i)}
  if(rub){ctx.save();ctx.globalAlpha=.5;ctx.lineWidth=.8;ctx.setLineDash([2,1.5]);ctx.beginPath();ctx.arc(rub[0],rub[1],R,0,7);ctx.stroke();ctx.restore()}}
 /* erase every stroke that comes within R of the eraser's path from a to b */
 const near=(q,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,k=l?Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l)):0;return Math.hypot(q[0]-a[0]-k*dx,q[1]-a[1]-k*dy)<R};
 const wipe=(a,b)=>{slots.forEach((s,i)=>{if(s&&s.some(q=>near(q,a,b))){slots[i]=null;hist.push({i,s});rubbed=true}});rub=b;redraw()};
 const pt=e=>{const r=cv.getBoundingClientRect(),b=box();return[b.x+(e.clientX-r.left)/r.width*b.w,b.y+(e.clientY-r.top)/r.height*b.h,e.pointerType==='pen'?(e.pressure||.5):.5]};
 cv.addEventListener('pointerdown',e=>{
  /* first Apple Pencil touch: from now on fingers are ignored, and a resting palm's marks made before are dropped */
  if(e.pointerType==='pen'&&!penSeen){penSeen=true;$('#penNote').dataset.t='penFound';$('#penNote').textContent=t('penFound');cur=null;slots=live().filter(s=>!s.touch);hist=[];redraw()}
  if(penSeen&&e.pointerType==='touch')return;
  e.preventDefault();cv.setPointerCapture(e.pointerId);curId=e.pointerId;cur=null;
  if(erasing){rubbed=false;const p=pt(e);onStart&&onStart();wipe(p,p);return}
  rub=null;onStart&&onStart();style();cur=[pt(e)];cur.touch=e.pointerType==='touch';cur.ptr=e.pointerType;
  let i=slots.findIndex(s=>!s);if(i<0)i=slots.length;slots[i]=cur;hist.push({i,add:1});seg(cur[0],cur[0]);trails&&trail(e,true)});
 cv.addEventListener('pointermove',e=>{if(e.pointerId!==curId)return;
  if(rub){e.preventDefault();wipe(rub,pt(e));return}
  if(!cur)return;e.preventDefault();
  const ce=e.getCoalescedEvents&&e.getCoalescedEvents();for(const c of(ce&&ce.length?ce:[e])){const p=pt(c),l=cur[cur.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])<.2)continue;cur.push(p);seg(l,p,cur.length-1)}
  trails&&trail(e)});
 /* only the pointer drawing the stroke ends it: a palm or finger lifting off must not cut a pencil stroke in two */
 const end=e=>{if(e.pointerId!==curId)return;
  if(rub){rub=null;redraw();if(rubbed){setErase(false);live().length&&onEnd&&onEnd()}return}
  if(!cur)return;cur=null;onEnd&&onEnd()};
 cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
 cv.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
 const ro=new ResizeObserver(fit);ro.observe(cv);
 return{get strokes(){return live()},set strokes(v){slots=v;hist=[];redraw()},
  clear(){slots=[];hist=[];cur=rub=null;setErase(false);redraw()},
  get px(){const r=cv.getBoundingClientRect();return r.width/box().w||2.7},
  undo(){const h=hist.pop();if(!h)return;slots[h.i]=h.add?null:h.s;while(slots.length&&!slots[slots.length-1])slots.pop();redraw()},redraw,fit};
}

/* ---------- glyph geometry: measured once per character, in letter units ---------- */
const meas=document.createElementNS(NS,'svg');meas.setAttribute('style','position:absolute;width:0;height:0;visibility:hidden');document.body.append(meas);
const mp=document.createElementNS(NS,'path');meas.append(mp);
const cache={};
function geo(c){
 if(cache[c])return cache[c];
 const strokes=strokesOf(c).map(d=>{mp.setAttribute('d',d);const len=mp.getTotalLength(),pts=[];
  for(let l=0;l<=len;l+=1.5){const q=mp.getPointAtLength(l);pts.push([q.x,q.y])}
  const e=mp.getPointAtLength(len);pts.push([e.x,e.y]);
  const s=mp.getPointAtLength(0),s2=mp.getPointAtLength(Math.min(3,len)),al=Math.min(len*.4,20),a=mp.getPointAtLength(al),b=mp.getPointAtLength(al+2);
  return{d,len,pts,start:[s.x,s.y],dir:[s2.x-s.x,s2.y-s.y],arrow:[a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI]}});
 const all=strokes.flatMap(s=>s.pts),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
 return cache[c]={strokes,pts:all,starts:strokes.map(s=>s.start),len:strokes.reduce((a,s)=>a+s.len,0),x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
}
const shiftD=(d,dx,dy,k=1)=>d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g,(m,x,y)=>`${+(x*k+dx).toFixed(2)} ${+(y*k+dy).toFixed(2)}`);
const moved=(g,dx,dy)=>({pts:g.pts.map(p=>[p[0]+dx,p[1]+dy]),starts:g.starts.map(p=>[p[0]+dx,p[1]+dy]),strokes:g.strokes.map(s=>({len:s.len,pts:s.pts.map(p=>[p[0]+dx,p[1]+dy])})),len:g.len,n:g.strokes.length,x0:g.x0+dx,x1:g.x1+dx,y0:g.y0+dy,y1:g.y1+dy});

/* ---------- rating: js/rating.js (window.RATE), shared with the simulator in tests/ ----------
   px: how big the letter is on screen (CSS pixels per letter unit), so a finger on a small letter is judged as fairly
   as a pencil on a big one */
const grade=(us,g,align,px)=>Object.assign(RATE.grade(us,g,{rating:S.rating,align,px}),{rating:S.rating});
/* the one thing to work on next: the rule furthest from done, in the order a child can fix them */
const RULES=['stay','cover','lines','start','way'];
const ruleV=(r,k)=>(r.checks.find(x=>x.k===k)||{v:2}).v;
function nextRule(r){if(r.n===3)return null;
 const s=ruleV(r,'stay'),c=ruleV(r,'cover');if(s<2&&c<2)return r.acc<=r.cov?'stay':'cover';
 return RULES.find(k=>ruleV(r,k)<2)||null}
const tipFor=(r,c)=>{const k=nextRule(r);
 return k==='stay'?t('tipInside'):k==='cover'?t('tipMissing'):k==='lines'?t('tipLines',c,strokesOf(c).length):k==='start'?t('tipOrder'):k==='way'?t('tipWay'):r.n===3?'':t('tipNeater')};

/* ---------- the checklist beside the board: what 3 stars need at this rating level, as icons (not every child
   reads), ticked off after a check. Tapping one says it out loud. want: the letter's number of lines (null on a
   challenge page, where every letter has its own) ---------- */
const RULEIC={cover:'r-cover',stay:'r-stay',lines:'r-lines',start:'r-start',way:'r-way'};
const ruleText=(k,want)=>k==='cover'?t('ruleCover'):k==='stay'?t('ruleStay'):k==='lines'?(want?t('ruleLines',want):t('ruleLinesAny')):k==='start'?t('ruleStart'):t('ruleWay');
const ruleState=v=>v===2?t('ruleOk'):v===1?t('ruleAlmost'):v===0?t('ruleNo'):'';
function renderRules(el,checks,want,got,hot){
 const list=checks||RATE.rules(S.rating);
 el.innerHTML=`<span class="rh"><span class="s3" aria-hidden="true">${'<svg class="ic"><use href="#i-star"/></svg>'.repeat(3)}</span><span class="lbl">${esc(t('rulesHead'))}</span></span>`
  +list.map(r=>{const txt=ruleText(r.k,want)+(r.k==='lines'&&r.v===0&&want&&got?'.'+t('ruleLinesGot',want,got):''),st=ruleState(r.v);
   return`<button class="rule${r.k===hot?' hot':''}" data-k="${r.k}"${r.v!=null?` data-v="${r.v}"`:''} aria-label="${esc(txt+(st?' '+st:''))}" data-say="${esc(txt+(st?'. '+st:''))}"><span class="ri"><svg class="ic" aria-hidden="true"><use href="#${RULEIC[r.k]}"/></svg>${r.k==='lines'&&want?`<b class="rn" aria-hidden="true">${want}</b>`:''}<i class="mk" aria-hidden="true"></i></span><span class="lbl">${esc(txt)}</span></button>`}).join('')}
/* the board's list: blank (what is needed) until a check, then ticked */
let boardRes=null;
const showRules=r=>{boardRes=r||null;renderRules($('#rules'),r?r.checks:null,strokesOf(cur).length,r?r.lines:0,r?nextRule(r):null)};
$$('.rules').forEach(el=>el.addEventListener('click',e=>{const b=e.target.closest('.rule');if(!b)return;sfx.tap();say(b.dataset.say);
 b.classList.remove('wig');void b.offsetWidth;b.classList.add('wig')}));

/* ---------- Kids: practise one character ---------- */
const ghost=$('#ghost'),ghostLine=$('#ghostLine'),anim=$('#anim'),marks=$('#marks'),miss=$('#miss'),fbText=$('#fbText'),board=$('#board'),buddy=$('#buddy');
let set='upper',cur='A',guideOn=true,raf=0,kidsReady=false;
const BOX={x:-12.5,y:0,w:125,h:125};
const stopAnim=()=>{cancelAnimationFrame(raf);raf=0;anim.innerHTML=''};
const clearStars=()=>$$('#stars svg').forEach(s=>s.classList.remove('on'));
/* feedback text is kept as a function so it can be shown again in another language */
let fbFn=()=>'';const say0=f=>{fbFn=f;fbText.textContent=f()};
/* after a check with at least 1 star: Next appears beside the star button and goes on in the current set (Clear writes it again) */
const nextOf=c=>{const ks=Object.keys(SETS[set]),i=ks.indexOf(c);return ks[(i+1)%ks.length]};
const after=$('#nextChar');
function showAfter(n){if(n<1)return hideAfter();const nx=nextOf(cur);$('#nextC').textContent=nx;$('#nextChar').setAttribute('aria-label',t('nextAria',nx));
 after.hidden=false;after.classList.toggle('nudge',n===3)}
function hideAfter(){after.hidden=true;after.classList.remove('nudge')}
/* auto-check: once the child pauses after drawing enough of the letter, check it without pressing the star */
let autoT=0;const cancelAuto=()=>{clearTimeout(autoT);autoT=0;$$('.btn.check').forEach(b=>b.classList.remove('soon'))};
const armAuto=(btn,ms,ready,run)=>{cancelAuto();if(S.auto!=='on'||!ready())return;btn.classList.add('soon');autoT=setTimeout(()=>{cancelAuto();run()},ms)};
const kp=pad($('#ink'),()=>BOX,4,()=>{cancelAuto();stopAnim();miss.innerHTML='';clearStars();hideAfter();$('#check').classList.remove('nudge');if(boardRes)showRules()},
 ()=>armAuto($('#check'),900,()=>{const s=kp.strokes,g=geo(cur);return s.length>=g.strokes.length||grade(s,moved(g,0,0),false,kp.px).cov>=.92},check),()=>penFx,true);
const ease=p=>p<.5?2*p*p:1-((-2*p+2)**2)/2;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

function renderKeys(){
 $('#keys').innerHTML=Object.keys(SETS[set]).map(c=>`<button class="key${c===cur?' on':''}${stars[c]===3?' gold':''}" data-c="${c}" aria-label="${esc(t('practiseC',c))}">${c}<i>${'★'.repeat(stars[c]||0)}</i></button>`).join('');
}
/* numbered start badges; two strokes starting at one spot get their numbers on the side each stroke heads to */
function badges(g,dx=0,dy=0){
 const bs=[];
 g.strokes.forEach(s=>{const n=Math.hypot(...s.dir)||1,ux=s.dir[0]/n,uy=s.dir[1]/n,sx=s.start[0]+dx,sy=s.start[1]+dy;
  const me={x:clamp(sx-ux*7,-8+dx,108+dx),y:clamp(sy-uy*7,4+dy,121+dy),sx,ux};
  for(const o of bs)if(Math.hypot(o.x-me.x,o.y-me.y)<7.5){const sg=me.ux>=o.ux?1:-1;me.x=me.sx+sg*6;o.x=o.sx-sg*6}
  bs.push(me)});
 return bs;
}
function build(){
 const g=geo(cur);
 ghost.innerHTML=g.strokes.map(s=>`<path d="${s.d}"/>`).join('');ghostLine.innerHTML=ghost.innerHTML;
 marks.innerHTML=g.strokes.map(s=>`<circle class="dot" cx="${s.start[0]}" cy="${s.start[1]}" r="1.6"/><path class="arr" transform="translate(${s.arrow[0]} ${s.arrow[1]}) rotate(${s.arrow[2]})" d="M2.6 0 L-1.8 -2.2 L-1.8 2.2 Z"/>`).join('')
  +badges(g).map((o,i)=>`<circle class="num" cx="${o.x}" cy="${o.y}" r="3.6"/><text x="${o.x}" y="${o.y}">${i+1}</text>`).join('');
}
function play(){
 stopAnim();miss.innerHTML='';
 const ps=geo(cur).strokes;
 anim.innerHTML=ps.map(p=>`<path d="${p.d}" stroke-dasharray="${p.len} ${p.len+2}" stroke-dashoffset="${reduce?0:p.len}"/>`).join('')+'<g class="sparks"></g><circle class="tip" r="2.6" visibility="hidden"/>';
 if(reduce)return;
 const els=[...anim.querySelectorAll('path')],tip=anim.querySelector('.tip'),sparks=anim.querySelector('.sparks');
 const durs=ps.map(p=>Math.max(500,p.len*15)),gap=380,total=durs.reduce((a,b)=>a+b+gap,0),t0=performance.now();let last=0;
 const step=now=>{let t=now-t0,pos=null;
  ps.forEach((p,i)=>{const e=ease(Math.min(1,Math.max(0,t/durs[i])));els[i].style.strokeDashoffset=p.len*(1-e);if(t>=0&&t<=durs[i]+gap*.5){els[i].getTotalLength&&(pos=els[i].getPointAtLength(p.len*e))}t-=durs[i]+gap});
  if(pos){tip.setAttribute('cx',pos.x);tip.setAttribute('cy',pos.y);tip.setAttribute('visibility','visible');
   if(now-last>70){last=now;const c=document.createElementNS(NS,'circle');c.setAttribute('class','spark');c.setAttribute('cx',pos.x+(Math.random()-.5)*4);c.setAttribute('cy',pos.y+(Math.random()-.5)*4);c.setAttribute('r',.6+Math.random()*.9);sparks.append(c);setTimeout(()=>c.remove(),700)}}
  else tip.setAttribute('visibility','hidden');
  if(now-t0<total)raf=requestAnimationFrame(step);else{raf=0;setTimeout(()=>{if(!kp.strokes.length&&!raf)anim.innerHTML=''},900)}};
 raf=requestAnimationFrame(step);
}
function choose(c,speak){
 cancelAuto();cur=c;kp.clear();build();renderKeys();clearStars();hideAfter();showRules();
 say0(()=>t('watch',c));
 board.classList.remove('pop');void board.offsetWidth;board.classList.add('pop');
 if(speak)sayChar(c);
 play();
}
function react(cls){buddy.classList.remove('cheer','hmm');void buddy.offsetWidth;buddy.classList.add(cls);setTimeout(()=>buddy.classList.remove(cls),1800)}
/* the child's own 3-star letters, kept (in letter units) for the name card */
let inks=load(pk('ink'),{});
function saveInk(c,s){inks[c]=s.map(st=>st.filter((p,i)=>i%2===0||i===st.length-1).map(p=>[+p[0].toFixed(1),+p[1].toFixed(1)]));save(pk('ink'),inks)}
/* praise is picked by position, so the same cheer is shown again after switching language */
const praise=(n,i)=>{const a=t('praise')[n];return a[i%a.length]};
function check(){
 cancelAuto();const s=kp.strokes;miss.innerHTML='';clearStars();
 if(!s.length){const c=cur;say0(()=>t('writeFirst',c));react('hmm');sfx.soft();return}
 const r=grade(s,moved(geo(cur),0,0),false,kp.px),n=r.n;showRules(r);
 miss.innerHTML=r.missed.filter((_,i)=>i%2===0).map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="1.1"/>`).join('')
  +r.outside.filter((_,i)=>i%3===0).map(p=>`<circle class="out" cx="${p[0]}" cy="${p[1]}" r="1.3"/>`).join('');
 $$('#stars svg').forEach((el,i)=>{if(i<n){el.style.animationDelay=i*.18+'s';el.classList.add('on')}});
 const c=cur;let sticker=false;
 if(n===3)saveInk(c,s);if(n>=1)practised();
 if(n>(stars[cur]||0)){stars[cur]=n;saveStars();renderKeys();if(n===3){const k=$(`.key[data-c="${cur}"]`);k&&k.classList.add('shine');sticker=true}
  noteUnlocks();flushUnlocks(n===3?2000:1300);$('#segBonus').hidden=!bonusOpen()}
 const pi=Math.floor(Math.random()*4),msg=praise(n,pi);
 say0(()=>praise(n,pi)+(n===3?t('looksLike',c)+(sticker?t('newSticker',stk(c)[0]):''):tipFor(r,c)));
 showAfter(n);
 if(n>=2){react('cheer');sfx.win(n);burst(board,n===3?150:60);if(n===3){board.classList.remove('win');void board.offsetWidth;board.classList.add('win')}}
 else{react('hmm');sfx.soft();if(n===0)$('#play').classList.add('nudge')}
 say(n>=2?msg:n===1?(r.acc<.75?t('sayInside'):t('sayAgain')):t('sayWatch'));
}
$('#keys').addEventListener('click',e=>{const b=e.target.closest('.key');if(b){sfx.tap();choose(b.dataset.c,true)}});
$$('#setSeg button').forEach(b=>b.onclick=()=>{sfx.tap();set=b.dataset.s;$$('#setSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b));choose(Object.keys(SETS[set])[0],true)});
$('#play').onclick=()=>{$('#play').classList.remove('nudge');kp.clear();clearStars();hideAfter();showRules();play()};
$('#tgl').onclick=()=>{guideOn=!guideOn;$('#tgl').setAttribute('aria-pressed',guideOn);for(const g of[ghost,ghostLine,marks])g.classList.toggle('off',!guideOn)};
$('#undo').onclick=()=>{cancelAuto();kp.undo();miss.innerHTML='';hideAfter();showRules()};
$('#clear').onclick=()=>{cancelAuto();kp.clear();miss.innerHTML='';clearStars();hideAfter();showRules()};
$('#nextChar').onclick=()=>{sfx.tap();choose(nextOf(cur),true)};
$('#check').onclick=check;
$$('.face').forEach(b=>b.onclick=()=>{S.kid=b.dataset.kid;saveS();sfx.win(1);show()});

/* ---------- Kids: challenges, laid out like an exercise book ---------- */
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
/* challenges are unlocked by practising first: every character a challenge writes needs at least KNOW stars in Practise.
   Not a perfect rating, just proof the child has learnt how it is written. A medal already won keeps a challenge open. */
const KNOW=1,known=c=>(stars[c]||0)>=KNOW;
const charsIn=list=>[...new Set(list.flatMap(x=>[...(Array.isArray(x)?x.join(' '):x)]).filter(c=>strokesOf(c)))];
/* content lists from js/i18n.js; the B lists (umlauts, ß) join once the bonus letters are open, and only entries the child can already write are used */
const pool=k=>{const all=[...t(k),...(bonusOpen()&&t(k+'B')||[])],ok=all.filter(x=>charsIn([x]).every(known));return ok.length?ok:t(k)};
const rowChar=()=>known(cur)?cur:(chars().find(known)||cur);
const nameChars=()=>charsIn([(S.name||'').trim()]);
function sums(){const out=new Set();while(out.size<3){const a=rnd(1,9),b=rnd(1,9);
 if(Math.random()<.6){if(a+b<=10)out.add(`${a} + ${b} = ${a+b}`)}else if(a>b)out.add(`${a} − ${b} = ${a-b}`)}return[...out]}
const SKIP=['2 4 6 8 10 12 14','5 10 15 20 25 30','10 20 30 40 50 60','3 6 9 12 15 18'];
const UP=Object.keys(G.upper),LOW=Object.keys(G.lower),DIG=Object.keys(G.digits);
/* the order of this list is part of the progress link (one medal digit each): append only. `grp` and ORDER set where a card is shown */
const CH=[
 {id:'row',grp:'l',lbl:'chRow',quiet:1,prev:()=>{const c=rowChar();return c+' '+c+' '+c},uses:()=>[rowChar()],gen:()=>({repeat:rowChar()})},
 {id:'upper',grp:'l',lbl:'chUpper',prev:()=>'ABC',uses:()=>UP,gen:()=>[UP.join(' ')]},
 {id:'lower',grp:'l',lbl:'chLower',prev:()=>'abc',uses:()=>LOW,gen:()=>[LOW.join(' ')]},
 {id:'count',grp:'n',lbl:'chCount',prev:()=>'123',uses:()=>DIG,gen:()=>['1 2 3 4 5 6 7 8 9 10']},
 {id:'short',grp:'w',lbl:'chShort',prev:()=>t('short')[0].join(' '),uses:()=>charsIn(t('short')),gen:()=>[shuffle(pool('short')).slice(0,4).map(w=>w.join(' ')).join(' ')]},
 {id:'long',grp:'w',lbl:'chLong',prev:()=>t('long')[0].join(' '),uses:()=>charsIn(t('long')),gen:()=>[shuffle(pool('long')).slice(0,3).map(w=>w.join(' ')).join(' ')]},
 {id:'big',grp:'n',lbl:'chBig',prev:()=>'305',uses:()=>DIG,gen:()=>[[rnd(10,99),rnd(10,99),rnd(100,999),rnd(1000,2099)].join('  ')]},
 {id:'name',grp:'w',lbl:'chName',quiet:1,prev:()=>S.name||'',uses:nameChars,gen:()=>[S.name+' '+S.name]},
 {id:'pairs',grp:'l',lbl:'chPairs',prev:()=>'Aa Bb',uses:()=>[...UP,...LOW],gen:()=>[shuffle(UP).slice(0,8).sort().map(c=>c+c.toLowerCase()).join(' ')]},
 {id:'down',grp:'n',lbl:'chDown',prev:()=>'3 2 1',uses:()=>DIG,gen:()=>['10 9 8 7 6 5 4 3 2 1 0']},
 {id:'skip',grp:'n',lbl:'chSkip',prev:()=>'2 4 6',uses:()=>DIG,gen:()=>shuffle(SKIP).slice(0,2)},
 {id:'sums',grp:'n',lbl:'chSums',prev:()=>'2+3=5',uses:()=>DIG,gen:sums},
 {id:'rhyme',grp:'w',lbl:'chRhyme',prev:()=>t('rhyme')[0].split(' ').slice(0,2).join(' '),uses:()=>charsIn(t('rhyme')),gen:()=>shuffle(pool('rhyme')).slice(0,2)},
 {id:'colours',grp:'w',lbl:'chColours',prev:()=>t('colours')[0].join(' '),uses:()=>charsIn(t('colours')),gen:()=>[shuffle(pool('colours')).slice(0,4).map(w=>w.join(' ')).join(' ')]},
 {id:'sentence',grp:'w',lbl:'chSentence',prev:()=>t('sentence')[0],uses:()=>charsIn(t('sentence')),gen:()=>shuffle(pool('sentence')).slice(0,2)},
 /* the child's weakest characters among those already learnt: opens once ANY characters have a star */
 {id:'mix',grp:'l',lbl:'chMix',any:10,prev:()=>{const k=chars().filter(known).sort((a,b)=>stars[a]-stars[b]).slice(0,3);return k.length===3?k.join(' '):'Q 7 g'},
  gen:()=>[shuffle(shuffle(chars().filter(known)).sort((a,b)=>stars[a]-stars[b]).slice(0,8)).join(' ')]}];
const ORDER=['row','upper','lower','pairs','mix','count','down','skip','big','sums','short','rhyme','colours','long','sentence','name'];
const GRP=[['l','grpLetters','🔤'],['n','grpNumbers','🔢'],['w','grpWords','📝']];
const MEDAL=['none','bronze','silver','gold'];
/* why a challenge is still locked: null when open, else {h, w, msg} for the progress bar and the spoken hint */
function lockOf(c){
 if(medals[c.id])return null;
 if(c.any){const h=chars().filter(known).length;return h>=c.any?null:{h,w:c.any,msg:()=>t('chNeedAny',h,c.any)}}
 const u=c.uses(),miss=u.filter(x=>!known(x));
 if(miss.length)return{h:u.length-miss.length,w:u.length,msg:()=>t('chNeed',miss.slice(0,6).join(', '),Math.max(0,miss.length-6))};
 if(c.id==='long'&&!unl('ch-long'))return{h:0,w:1,msg:()=>t('chMedal')};
 return null}
/* newly opened challenges are announced like treasures (not shown on the treasure page) */
CHI=CH.filter(c=>!c.quiet).map(c=>({id:'chal-'+c.id,k:'ch',em:'🏆',get name(){return t(c.lbl)},need:()=>[lockOf(c)?0:1,1]}));
if(!seen['chal-v1']){CHI.forEach(r=>{if(has(r))seen[r.id]=1});seen['chal-v1']=1;save(pk('seen'),seen)}
const levelNow=()=>S.level==='free'&&!unl('ch-free')?'copy':S.level;
function card(c){const m=medals[c.id]||0,p=c.prev(),lk=lockOf(c);
 return`<button class="card${lk?' locked':''}" data-id="${c.id}" aria-label="${esc(t(c.lbl))}${lk?t('locked'):''}">${lk?'<svg class="lk"><use href="#i-lock"/></svg>':''}<span class="pv">${p?esc(p):`<svg class="fc"><use href="#f-${S.kid==='girl'?'girl':'boy'}"/></svg>`}</span><span class="lbl">${esc(t(c.lbl))}</span>`
  +(lk?`<span class="pg"><i style="width:${Math.min(100,lk.h/lk.w*100)}%"></i></span>`:'')+(m?`<svg class="md ${MEDAL[m]}" aria-label="${esc(t('medal',m))}"><use href="#i-medal"/></svg>`:'')+'</button>'}
function renderCards(){
 const by=id=>CH.find(c=>c.id===id);
 $('#cards').innerHTML=GRP.map(([g,k,ic])=>`<section class="grp"><h2><span aria-hidden="true">${ic}</span> <span class="lbl">${esc(t(k))}</span></h2><div class="cards">${ORDER.map(by).filter(c=>c.grp===g).map(card).join('')}</div></section>`).join('');
}
const GAP=16,WORD=48,PIC=86,MARGIN=22,REPEAT=8;
let bk=null;/* current challenge: {ch, rows, pages, page, W, results, inks} */
const page=$('#page'),pageSvg=$('#pageSvg');
let bkFn=()=>'';const bkSay=f=>{bkFn=f;$('#bkFb').textContent=f()};
const bp=pad($('#ink3'),()=>bk?{x:0,y:0,w:bk.W,h:bk.H}:{x:0,y:0,w:100,h:100},4,()=>{cancelAuto();$('#bkMiss')&&($('#bkMiss').innerHTML='');if(bk&&bk.ruled)pageRules()},
 ()=>bk&&!bk.checked&&armAuto($('#bkCheck'),1500,()=>{const gs=groupInk();return bk.cells.every((c,i)=>gs[i].length>=c.g.n||grade(gs[i],c.g,c.mode!=='trace',bp.px).cov>=.92)},checkPage),()=>penFx,true);
/* hand each stroke to the nearest letter cell on its row */
function groupInk(){
 const groups=bk.cells.map(()=>[]);
 for(const s of bp.strokes){const cx=s.reduce((a,p)=>a+p[0],0)/s.length,cy=s.reduce((a,p)=>a+p[1],0)/s.length;
  let best=-1,bd=1e9;bk.cells.forEach((c,i)=>{if(cy<c.y0||cy>=c.y1)return;const d=cx<c.x0?c.x0-cx:cx>c.x1?cx-c.x1:0;if(d<bd){bd=d;best=i}});
  if(best>=0&&bd<60)groups[best].push(s)}
 return groups}
function wrapRows(content,W){
 const rows=[];let row=[],x=MARGIN;
 const push=()=>{if(row.length)rows.push(row);row=[];x=MARGIN};
 if(content.repeat){const g=geo(content.repeat),w=g.x1-g.x0;
  /* a fixed count, so every screen and letter size gets the same amount to write */
  for(let i=0;i<REPEAT;i++){if(x>MARGIN&&x+w>W-MARGIN)push();row.push({t:'g',ch:content.repeat,dx:x-g.x0});x+=w+WORD*.8}push();return rows}
 for(const line of content){
  const items=[];let pic=null;
  for(const tok of line.split(/\s+/).filter(Boolean)){
   const chars=[...tok].filter(c=>strokesOf(c));
   if(!chars.length){pic=tok;continue}
   items.push({pic,chars});pic=null}
  for(const it of items){
   const ws=it.chars.map(c=>{const g=geo(c);return g.x1-g.x0}),width=(it.pic?PIC:0)+ws.reduce((a,b)=>a+b,0)+GAP*(ws.length-1);
   if(x>MARGIN&&x+width>W-MARGIN)push();
   if(it.pic){row.push({t:'p',s:it.pic,x});x+=PIC}
   it.chars.forEach((c,i)=>{const g=geo(c);if(x>MARGIN&&x+ws[i]>W-MARGIN)push();row.push({t:'g',ch:c,dx:x-g.x0});x+=ws[i]+GAP});
   x+=WORD-GAP}
  push()}
 return rows;
}
const RH={trace:135,copy:135,free:185};
/* letter size: screen pixels per page unit. Normal is near the size kids write on paper; Big and Giant help small hands and need no pinch-zoom */
const ZOOM={m:1,l:1.6,xl:2.4};
function startChallenge(id){
 const ch=CH.find(c=>c.id===id);
 {const lk=lockOf(ch);if(lk){toast(lk.msg());sfx.soft();return}}
 if(id==='name'&&!S.name.trim()){openSettings();setTimeout(()=>$('#kidName').focus(),50);return}
 $('#chList').hidden=true;$('#book').hidden=false;
 const pw=$('#book').clientWidth,W=Math.round(clamp(pw/(ZOOM[S.size]||1),200,1400));
 const rows=wrapRows(ch.gen(),W),lv=levelNow();
 const all=lv==='copy'?rows.flatMap(r=>[{items:r,mode:'trace'},{items:r,mode:'copy'}]):rows.map(r=>({items:r,mode:lv}));
 const scale=pw/W,avail=Math.max(260,innerHeight-$('#page').getBoundingClientRect().top-90);
 let per=clamp(Math.floor(avail/(RH[lv]*scale)),1,5);if(lv==='copy'&&per>1)per-=per%2;
 const pages=[];for(let i=0;i<all.length;i+=per)pages.push(all.slice(i,i+per));
 bk={ch,W,pages,page:0,results:[],H:100,size:S.size};
 syncLevel();renderPage();say(t(ch.lbl));
}
function renderPage(){
 const rows=bk.pages[bk.page],W=bk.W;let y=0,svg='';bk.cells=[];
 for(const r of rows){
  const band=r.mode==='free'?50:0,oy=y+band+5;
  if(band){/* model to copy, drawn small above the line */
   const k=.38;for(const it of r.items){if(it.t==='p')svg+=`<text class="pic" x="${MARGIN+(it.x-MARGIN)*k}" y="${y+38}" font-size="26">${esc(it.s)}</text>`;
    else svg+=strokesOf(it.ch).map(d=>`<path class="model" d="${shiftD(d,MARGIN+(it.dx-MARGIN)*k,y+4,k)}"/>`).join('')}}
  svg+=`<line class="gl" x1="0" x2="${W}" y1="${oy+10}" y2="${oy+10}"/><line class="gl mid" x1="0" x2="${W}" y1="${oy+50}" y2="${oy+50}"/><line class="gl base" x1="0" x2="${W}" y1="${oy+90}" y2="${oy+90}"/><line class="gl desc" x1="0" x2="${W}" y1="${oy+115}" y2="${oy+115}"/>`;
  let first=true;
  for(const it of r.items){
   if(it.t==='p'){svg+=`<text class="pic" x="${it.x}" y="${oy+86}" font-size="64">${esc(it.s)}</text>`;continue}
   const g=geo(it.ch),m=moved(g,it.dx,oy);
   if(r.mode==='trace'){
    svg+=`<g class="gh">${g.strokes.map(s=>`<path d="${shiftD(s.d,it.dx,oy)}"/>`).join('')}</g><g class="gl2">${g.strokes.map(s=>`<path d="${shiftD(s.d,it.dx,oy)}"/>`).join('')}</g>`;
    svg+=m.starts.map(p=>`<circle class="st" cx="${p[0]}" cy="${p[1]}" r="2.6"/>`).join('');
    if(first)svg+=badges(g,it.dx,oy).map((o,i)=>`<circle class="num" cx="${o.x}" cy="${o.y}" r="7"/><text class="numt" x="${o.x}" y="${o.y}">${i+1}</text>`).join('');
   }else svg+=`<circle class="hint" cx="${m.starts[0][0]}" cy="${m.starts[0][1]}" r="3"/>`;
   first=false;
   bk.cells.push({ch:it.ch,g:m,mode:r.mode,x0:m.x0-GAP/2-4,x1:m.x1+GAP/2+4,y0:y,y1:y+RH[r.mode]});
  }
  y+=RH[r.mode];
 }
 bk.H=y+8;
 pageSvg.setAttribute('viewBox',`0 0 ${W} ${bk.H}`);page.style.aspectRatio=`${W} / ${bk.H}`;
 pageSvg.innerHTML=svg+'<g id="bkMiss"></g><g id="bkStars"></g>';
 $('#pgDots').innerHTML=bk.pages.map((_,i)=>`<i class="${i<bk.page?'done':i===bk.page?'on':''}"></i>`).join('');
 $('#bkNext').hidden=true;$('#bkCheck').hidden=false;{const p=bk.page+1,n=bk.pages.length;bkSay(()=>n>1?t('pageOf',p,n):'')}
 bk.checked=false;bp.clear();bp.fit();pageRules();
}
/* the page's list: a rule is done when every letter on the page did it */
function pageRules(rs){if(bk){bk.ruled=!!rs;bk.rs=rs}
 const checks=rs&&rs.length?rs[0].checks.map(({k})=>({k,v:Math.min(...rs.map(r=>ruleV(r,k)))})):null;
 renderRules($('#bkRules'),checks,null,0,checks?(RULES.find(k=>checks.some(x=>x.k===k&&x.v<2))||null):null)}
function checkPage(){
 cancelAuto();
 if(!bp.strokes.length){bkSay(()=>t('writeLines'));sfx.soft();return}
 if(bk.done)return;/* the last page is already finishing */
 const groups=groupInk();bk.checked=true;
 let got=0,ms='',st='';const rs=[];
 bk.cells.forEach((c,i)=>{const r=grade(groups[i],c.g,c.mode!=='trace',bp.px);got+=r.n;rs.push(r);
  if(c.mode==='trace'||!groups[i].length)ms+=r.missed.filter((_,j)=>j%3===0).map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="1.8"/>`).join('');
  ms+=r.outside.filter((_,j)=>j%4===0).map(p=>`<circle class="out" cx="${p[0]}" cy="${p[1]}" r="2"/>`).join('');
  st+=`<text class="cst s${r.n}" x="${(c.g.x0+c.g.x1)/2}" y="${c.y0+(c.mode==='free'?50:0)+9}">${'★'.repeat(r.n)+'☆'.repeat(3-r.n)}</text>`});
 $('#bkMiss').innerHTML=ms;$('#bkStars').innerHTML=st;pageRules(rs);
 const max=bk.cells.length*3,ratio=got/max;bk.results[bk.page]={got,max};if(got)practised();
 const n=ratio>=.85?3:ratio>=.6?2:ratio>=.35?1:0,pi=Math.floor(Math.random()*4),msg=praise(n,pi);
 bkSay(()=>t('pageStars',praise(n,pi),got,max));
 if(n>=2){sfx.win(n);burst(page,n===3?120:50)}else sfx.soft();
 say(msg);
 const last=bk.page===bk.pages.length-1;
 if(last){bk.done=true;setTimeout(finish,n>=2?1300:700)}else{$('#bkNext').hidden=false;$('#bkNext').classList.add('nudge')}
}
function finish(){
 const got=bk.results.reduce((a,r)=>a+(r?r.got:0),0),max=bk.pages.reduce((a,p,i)=>a+(bk.results[i]?bk.results[i].max:0),0)||1,ratio=got/max;
 const tier=ratio>=.85?3:ratio>=.65?2:ratio>=.4?1:0;
 bk.done=false;
 if(tier>(medals[bk.ch.id]||0)){medals[bk.ch.id]=tier;saveMedals();noteUnlocks()}
 const bm=$('#bigMedal');bm.setAttribute('class','bigmedal '+MEDAL[tier]);
 $('#medTitle').textContent=tier?t('medalTitle',tier):t('keepGoing');
 $('#medSum').textContent=t('youGot',got,max);
 openSheet('#medalSheet');
 if(tier){sfx.fanfare();setTimeout(()=>{confetti(tier===3?220:110,innerWidth/2,innerHeight*.35)},150);say(t('wonMedal',tier))}else{sfx.soft();say(t('goodWork'))}
}
function syncLevel(){const lv=levelNow(),lk=!unl('ch-free');$$('#lv button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.l===lv);b.classList.toggle('locked',b.dataset.l==='free'&&lk)})}
$('#cards').addEventListener('click',e=>{const b=e.target.closest('.card');if(b){sfx.tap();startChallenge(b.dataset.id)}});
$('#lv').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!bk)return;if(b.classList.contains('locked')){toast(hint(item('ch-free')));return}S.level=b.dataset.l;saveS();sfx.tap();startChallenge(bk.ch.id)});
/* one choice for the board and the book; the book lays its page out again (at once, or when its tab shows again, as a hidden page has no width), the board keeps its ink */
function syncSize(){if(!ZOOM[S.size])S.size='m';root.dataset.size=S.size;$$('.sz button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.z===S.size))}
$$('.sz').forEach(g=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.dataset.z===S.size)return;S.size=b.dataset.z;saveS();sfx.tap();syncSize();if(bk&&document.body.dataset.view==='challenges')startChallenge(bk.ch.id)}));
syncSize();
$('#bkBack').onclick=()=>{cancelAuto();bk=null;$('#book').hidden=true;$('#chList').hidden=false;renderCards()};
$('#bkUndo').onclick=()=>{cancelAuto();if(bk)bk.checked=false;bp.undo();$('#bkMiss').innerHTML='';$('#bkStars').innerHTML='';pageRules()};
$('#bkClear').onclick=()=>{cancelAuto();if(bk)bk.checked=false;bp.clear();$('#bkMiss').innerHTML='';$('#bkStars').innerHTML='';pageRules()};
$('#bkCheck').onclick=checkPage;
$('#bkNext').onclick=()=>{$('#bkNext').classList.remove('nudge');bk.page++;renderPage();sfx.tap()};
$('#medAgain').onclick=()=>{const id=bk&&bk.ch.id;closeSheet($('#medalSheet'));id&&startChallenge(id)};
$('#medDone').addEventListener('click',()=>$('#bkBack').click());

/* ---------- Kids: treasures ---------- */
const stkList=()=>[...Object.keys(G.upper),...Object.keys(G.lower),...Object.keys(G.digits),...(bonusOpen()?Object.keys(G.bonus):[])];
const EQUIP=k=>k!=='ch'&&k!=='make';
function tileArt(r){
 if(r.k==='pen'){const c=r.v==='rainbow'?'url(#rbw)':r.col||'var(--pen)';
  return`<svg class="ta" viewBox="0 0 60 40"><path d="M7 29c7-22 14-22 18-6s11 17 16-2 9-13 12-9" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/>${r.v==='glitter'?'<g fill="#fff"><circle cx="17" cy="15" r="1.6"/><circle cx="33" cy="31" r="1.4"/><circle cx="47" cy="17" r="1.6"/></g>':''}</svg>`}
 if(r.k==='buddy'){const b=r.v||(S.kid==='girl'?'bunny':'robot');return`<svg class="ta" viewBox="0 0 120 120">${buddyArt(b)}</svg>`}
 if(r.k==='dress'){const b=buddyOf();return`<svg class="ta" viewBox="0 0 120 120">${buddyArt(b)}${dressSvg(b,[r.v])}</svg>`}
 if(r.k==='scene')return`<span class="ta sc" data-sc="${r.v||(S.kid==='girl'?'girl':'boy')}"></span>`;
 if(r.k==='paper')return`<span class="ta pp" data-pp="${r.v}"><svg viewBox="0 0 60 60"><path d="M0 14h60M0 46h60" class="l"/><path d="M0 30h60" class="l m"/><path d="M14 46 24 14l10 32M18 34h12M42 26v20" class="w"/></svg></span>`;
 if(r.k==='make'&&r.v!=='name')return`<span class="ta sb">${RW.boards[r.v]}</span>`;
 return`<span class="ta em">${r.em}</span>`}
function tile(r,st){
 const ok=has(r,st),on=ok&&EQUIP(r.k)&&(r.k==='dress'?dressOn(r.slot)===r.v:eq(r.k)===r.v),[h,w]=r.need?r.need(st):[1,1];
 return`<button class="tile${ok?'':' locked'}" data-id="${r.id}"${ok&&EQUIP(r.k)?` aria-pressed="${on}"`:''} aria-label="${esc(rName(r))}${ok?'':t('locked')}">${tileArt(r)}<span class="tn">${esc(rName(r))}</span>`
  +(ok?'':`<span class="pg"><i style="width:${Math.min(100,h/w*100)}%"></i></span><svg class="lk"><use href="#i-lock"/></svg>`)+'</button>'}
/* a calendar of the last four weeks, Monday first */
function daysHtml(){
 const n=streak(),best=bestStreak(),today=dayKey(),have=new Set(days),now=new Date(),dow=(now.getDay()+6)%7,start=addDay(today,-dow-21);
 let cal=t('week').map(w=>`<i class="wd">${w}</i>`).join('');
 for(let i=0;i<28;i++){const k=addDay(start,i),on=have.has(k);cal+=`<i class="d${on?' on':''}${k===today?' now':''}${k>today?' fut':''}" aria-hidden="true">${on?'🔥':+k.slice(8)}</i>`}
 return`<section class="days"><h2><span aria-hidden="true">🔥</span> ${t('days')}</h2><div class="dz"><div class="plant" aria-hidden="true">${plant(n)}</div>`
  +`<div class="dt"><b>${n?t('streakNow',n):t('streakNone')}</b>${n?`<span>${have.has(today)?t('streakDone'):t('streakKeep')}</span>`:''}${best?`<small>${t('streakBest',best)}</small>`:''}</div><div class="cal">${cal}</div></div></section>`}
function renderTreasure(){
 const st=stats(),b=buddyOf(),STK=stkList(),got=STK.filter(c=>stars[c]===3).length;
 let h=`<div class="me"><svg viewBox="0 0 120 120">${buddyArt(b)}${dressSvg(b,dressNow())}</svg><div><b>${st.tot}</b> <svg class="ic"><use href="#i-star"/></svg><br><b>${got}</b> / ${STK.length} 🌟</div></div>`;
 h+=daysHtml();
 h+=`<section><h2><span aria-hidden="true">🌟</span> ${t('stickers')} <small>${t('xOfY',got,STK.length)}</small></h2><div class="stk">`
  +STK.map(c=>{const g=stars[c]===3,[e,w]=stk(c);return`<button class="sk${g?' got':''}" data-c="${c}" aria-label="${esc(g?`${c}: ${w}`:t('notWon',c))}"><span class="e">${g?e:''}</span><b>${c}</b></button>`}).join('')+'</div></section>';
 for(const kd of RW.kinds)h+=`<section><h2><span aria-hidden="true">${kd.icon}</span> ${esc(de()?de().kinds[kd.k]:kd.title)}</h2><div class="tiles">${RW.items.filter(r=>r.k===kd.k&&shown(r)).map(r=>tile(r,st)).join('')}</div></section>`;
 $('#tr').innerHTML=h}
$('#tr').addEventListener('click',e=>{
 const sk=e.target.closest('.sk');
 if(sk){const c=sk.dataset.c;sfx.tap();
  if(stars[c]===3){const w=stk(c)[1];say(c in G.digits?`${c}. ${w}!`:t('isFor',c,w));sk.classList.remove('wig');void sk.offsetWidth;sk.classList.add('wig')}
  else{/* go and practise that one */set=setOf(c);$$('#setSeg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.s===set));
   cur=c;const ready=kidsReady;location.hash='kids';if(ready)choose(c,true)}
  return}
 const t=e.target.closest('.tile');if(!t)return;const r=item(t.dataset.id),st=stats();sfx.tap();
 if(r.id==='make-name'&&!(S.name||'').trim()){toast(t('needName'));openSettings();setTimeout(()=>$('#kidName').focus(),50);return}
 if(!has(r,st)){toast(hint(r,st));return}
 if(r.k==='ch'){toast(t('isOpen',rName(r)));return}
 if(r.k==='make'){if(r.v==='name')openCert();else openBoard(r.v);return}
 if(r.k==='dress'){S.dress=Object.assign({},S.dress);S.dress[r.slot]=dressOn(r.slot)===r.v?'':r.v}else S[r.k]=r.v;
 saveS();apply();renderTreasure();
 if(r.k==='fx')confetti(140,innerWidth/2,innerHeight*.4);else say(rName(r));
});
$('#unGo').onclick=()=>{closeSheet($('#unlockSheet'));location.hash='treasure'};

/* ---------- sticker scenes: drag won stickers onto a picture; positions are kept in % of the picture ---------- */
let boards=load(pk('boards'),{}),bd=null,drag=null,dragEnd=0;
const dragEl=$('#dragEl'),scn=$('#scn');
const placed=()=>(boards[bd]=(boards[bd]||[]).filter(p=>stars[p.c]===3));
function renderBoard(){
 $('#scnArt').innerHTML=RW.boards[bd];
 $('#scnPl').innerHTML=placed().map((p,i)=>`<span class="ps" data-i="${i}" style="left:${p.x}%;top:${p.y}%;--s:${p.s};--r:${p.r}deg">${stk(p.c)[0]}</span>`).join('');
 const have=stkList().filter(c=>stars[c]===3);
 $('#tray').innerHTML=have.length?have.map(c=>`<button class="ts" data-c="${c}" aria-label="${esc(stk(c)[1])}">${stk(c)[0]}</button>`).join(''):`<p class="sum">${esc(t('noStickers'))}</p>`}
function openBoard(v){bd=v;$('#bdTitle').textContent=rName(item('make-'+v));renderBoard();openSheet('#boardSheet')}
const saveBoards=()=>save(pk('boards'),boards);
const dragTo=(x,y)=>{dragEl.style.left=x+'px';dragEl.style.top=y+'px'};
$('#boardSheet').addEventListener('pointerdown',e=>{
 const ps=e.target.closest('.ps'),ts=e.target.closest('.ts');if(!ps&&!ts||drag)return;e.preventDefault();
 const list=placed(),p=ps?list.splice(+ps.dataset.i,1)[0]:{c:ts.dataset.c,x:50,y:50,s:1,r:Math.round((Math.random()-.5)*24)};
 drag={p,isNew:!ps,x0:e.clientX,y0:e.clientY,moved:false,id:e.pointerId,back:ps?list.length:0};
 dragEl.textContent=stk(p.c)[0];dragEl.style.fontSize=scn.clientWidth*.08*p.s+'px';dragEl.style.setProperty('--r',p.r+'deg');dragTo(e.clientX,e.clientY);dragEl.hidden=!ps;
 if(ps)renderBoard()});
addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;
 if(!drag.moved&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)>6){drag.moved=true;dragEl.hidden=false}
 if(drag.moved)dragTo(e.clientX,e.clientY)});
function drop(e){if(!drag||e.pointerId!==drag.id)return;const d=drag,p=d.p,r=scn.getBoundingClientRect(),list=placed();drag=null;dragEl.hidden=true;dragEnd=performance.now();
 if(!d.moved){if(d.isNew){p.x=Math.round(15+Math.random()*70);p.y=Math.round(20+Math.random()*60);say(stk(p.c)[1])}else p.s=p.s>=1.6?.7:p.s<1?1:1.6;list.push(p);sfx.tap()}
 else if(e.type!=='pointercancel'&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){
  p.x=+((e.clientX-r.left)/r.width*100).toFixed(1);p.y=+((e.clientY-r.top)/r.height*100).toFixed(1);list.push(p);sfx.tap();if(d.isNew)say(stk(p.c)[1])}
 else if(e.type==='pointercancel'&&!d.isNew)list.splice(d.back,0,p);
 else if(!d.isNew)sfx.soft();
 if(list.length>80)list.shift();saveBoards();renderBoard()}
addEventListener('pointerup',drop);addEventListener('pointercancel',drop);
$('#bdClear').onclick=()=>{boards[bd]=[];saveBoards();renderBoard();sfx.soft()};

/* ---------- name card: the child's name in their own 3-star letters, ready to print ---------- */
function nameSvg(nm){
 let x=8,body='';
 for(const c of nm){if(/\s/.test(c)){x+=34;continue}const s=strokesOf(c);if(!s)continue;const g=geo(c),dx=x-g.x0;
  body+=inks[c]?inks[c].map(st=>`<path d="M${st.map(p=>`${+(p[0]+dx).toFixed(1)} ${p[1]}`).join(' L')}${st.length===1?` L${+(st[0][0]+dx+.1).toFixed(1)} ${st[0][1]}`:''}"/>`).join('')
   :s.map(d=>`<path d="${shiftD(d,dx,0)}"/>`).join('');
  x+=g.x1-g.x0+14}
 const W=Math.max(x-6,60);
 return`<svg viewBox="0 0 ${W} 125" aria-hidden="true"><path class="cl" d="M0 10H${W}M0 90H${W}"/><path class="cl m" d="M0 50H${W}"/><g class="cn">${body}</g></svg>`}
function openCert(){const nm=S.name.trim(),b=buddyOf();
 $('#certName').innerHTML=nameSvg(nm);$('#certLine').textContent=t('certLine',nm);
 $('#certDate').textContent=new Date().toLocaleDateString(S.lang==='de'?'de-DE':'en-GB',{day:'numeric',month:'long',year:'numeric'});
 $('#certBuddy').innerHTML=buddyArt(b)+dressSvg(b,dressNow());
 openSheet('#certSheet');sfx.fanfare();setTimeout(()=>confetti(120,innerWidth/2,innerHeight*.3),150);say(t('certLine',nm))}
$('#certPrint').onclick=()=>print();

/* ---------- Grown-ups ---------- */
const paper=$('#paper'),lines=$('#lines'),mc=document.createElement('canvas').getContext('2d');
let ageo={x:0,y:0,w:1000,h:600};
const ap=pad($('#ink2'),()=>ageo,4);
/* sentence list in the current language; the last option is the person's own text */
function fillPhrases(){const sel=$('#phrase'),i=sel.selectedIndex,own=i>=0&&i===sel.options.length-1,ps=t('phrases');
 sel.innerHTML=ps.map(p=>`<option>${esc(p)}</option>`).join('')+`<option value="">${esc(t('ownOpt'))}</option>`;
 sel.selectedIndex=own?ps.length:Math.max(0,Math.min(i,ps.length-1));
 if(!$('#own').dataset.edited)$('#own').value=t('ownDefault')}
function phrase(){const v=$('#phrase').value;$('#ownWrap').hidden=v!=='';return v||$('#own').value||' '}
function layout(){
 const W=paper.clientWidth;if(!W)return;
 const rowH=Math.max(84,Math.min(124,W/8)),rows=6,H=rowH*rows,fs=rowH*.42,font=$('#font').value,px=W<500?16:28;
 paper.style.height=H+'px';lines.setAttribute('viewBox',`0 0 ${W} ${H}`);
 mc.font=`${fs}px "${font}"`;
 const out=[];let ln='';for(const w of phrase().split(/\s+/)){const t=ln?ln+' '+w:w;if(ln&&mc.measureText(t).width>W-px*2){out.push(ln);ln=w}else ln=t}out.push(ln);
 let g='';
 for(let r=0;r<rows;r++){const base=r*rowH+rowH*.72;
  g+=`<line class="gl" x1="0" x2="${W}" y1="${base-fs*1.05}" y2="${base-fs*1.05}" stroke-width="1"/><line class="gl mid" x1="0" x2="${W}" y1="${base-fs*.5}" y2="${base-fs*.5}" stroke-dasharray="6 6" stroke-width="1"/><line class="gl base" x1="0" x2="${W}" y1="${base}" y2="${base}" stroke-width="1.5"/>`;
  const k=r>>1;if(r%2===0&&out[k]!==undefined){const t=document.createElementNS(NS,'text');t.setAttribute('class','t');t.setAttribute('x',px);t.setAttribute('y',base);t.setAttribute('font-family',`"${font}", cursive`);t.setAttribute('font-size',fs);t.textContent=out[k];g+=t.outerHTML}}
 lines.innerHTML=g;ageo={x:0,y:0,w:1000,h:1000*H/W};ap.fit();
}
const relayout=()=>{const f=$('#font').value;document.fonts.load(`40px "${f}"`).then(layout,layout)};
$('#font').onchange=relayout;$('#phrase').onchange=()=>{ap.clear();relayout()};$('#own').oninput=()=>{$('#own').dataset.edited=1;layout()};
$('#undo2').onclick=()=>ap.undo();
$$('.btn.erase').forEach(b=>b.onclick=()=>setErase(!erasing));$('#clear2').onclick=()=>ap.clear();
const pro=new ResizeObserver(()=>layout());pro.observe(paper);

/* ---------- progress link and QR code ----------
   p-{look}{labels}{rating}{69 star digits}-{medal digits}; older 36- and 62-digit links still load. */
const encode=()=>'p-'+(S.kid==='girl'?'g':S.kid==='boy'?'b':'n')+(S.labels==='text'?'t':'i')+S.rating[0]+ALL.map(c=>stars[c]||0).join('')+'-'+CH.map(c=>medals[c.id]||0).join('');
const decode=h=>{const m=/^p-([gbn])([it])([gns]?)([0-3]{36}|[0-3]{62}|[0-3]{69})(?:-([0-3]{1,20}))?$/.exec(h);if(!m)return null;
 const st={};ALL.forEach((c,i)=>{const v=+(m[4][i]||0);if(v)st[c]=v});const md={};(m[5]||'').split('').forEach((v,i)=>{if(CH[i]&&+v)md[CH[i].id]=+v});
 return{kid:{g:'girl',b:'boy',n:null}[m[1]],labels:m[2]==='t'?'text':'icons',rating:{g:'gentle',n:'normal',s:'strict'}[m[3]]||S.rating,stars:st,medals:md}};
const summary=(st,md)=>{const cs=chars(),v=cs.map(c=>st[c]||0),done=v.filter(x=>x===3).length,tot=v.reduce((a,b)=>a+b,0),mc=Object.values(md||{}).filter(Boolean).length;
 return(tot?t('sumStars',tot,cs.length*3,done,cs.length):t('noStars'))+(mc?t('sumMedals',mc):'')};
const linkFor=()=>location.href.split('#')[0]+'#'+encode();
function refreshProgress(){
 const url=linkFor();$('#link').value=url;$('#progSum').textContent=summary(stars,medals);
 const q=$('#qr');
 if(window.qrcode){try{const g=qrcode(0,'M');g.addData(url);g.make();q.innerHTML=g.createSvgTag({cellSize:4,margin:2,scalable:true})}catch(e){q.textContent=t('qrNone')}}
 else q.textContent=t('qrNone');
}

/* ---------- sheets and settings ---------- */
let lastFocus=null;
function openSheet(id){lastFocus=document.activeElement;const s=$(id);s.hidden=false;s.querySelector('.panel').focus()}
function closeSheet(s){s.hidden=true;if(s.id==='settings'){noteUnlocks();if(document.body.dataset.view==='treasure')renderTreasure()}$('#resetAsk').hidden=true;$('#resetBtn').hidden=false;lastFocus&&lastFocus.focus&&lastFocus.focus();
 if(s.id==='profSheet'&&document.body.dataset.view==='who')show();flushUnlocks(400)}
$$('.sheet').forEach(s=>{s.addEventListener('click',e=>{if(performance.now()-dragEnd<400)return;/* a sticker dropped on the backdrop */if(e.target===s||e.target.closest('[data-close]'))closeSheet(s)})});
addEventListener('keydown',e=>{if(e.key==='Escape'){const s=$$('.sheet').filter(x=>!x.hidden).pop();s&&closeSheet(s)}});
function syncOpts(){$$('.opt').forEach(o=>{const k=o.dataset.set;o.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',S[k]===b.dataset.v))})}
$$('.opt').forEach(o=>o.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S[o.dataset.set]=b.dataset.v;saveS();apply();syncOpts();refreshProgress();sfx.tap();if(document.body.dataset.view==='kidpick'&&S.kid)show();if(document.body.dataset.view==='treasure')renderTreasure()}));
function openSettings(){syncOpts();refreshProgress();refreshKidUi();$('#kidName').value=S.name;if(navigator.share)$('#shareLink').hidden=false;openSheet('#settings')}
$('#setBtn').onclick=openSettings;
$('#kidName').oninput=e=>{S.name=e.target.value.slice(0,16);saveS();refreshKidUi();if(!bk&&document.body.dataset.view==='challenges')renderCards()};
$('#copyLink').onclick=async()=>{const i=$('#link');try{await navigator.clipboard.writeText(i.value);$('#copyTxt').textContent=t('copied')}catch(e){i.select();$('#copyTxt').textContent=t('copySel')}setTimeout(()=>$('#copyTxt').textContent=t('copyLink'),2200)};
/* the progress code is the link without the address: a home-screen app has its own storage and cannot open a link,
   so the code is copied in the browser and pasted into Settings in the app (or the other way round) */
$('#copyCode').onclick=async()=>{const c=encode();try{await navigator.clipboard.writeText(c);$('#codeTxt').textContent=t('copied')}
 catch(e){const i=$('#codeIn');i.value=c;i.select();$('#codeTxt').textContent=t('copySel')}setTimeout(()=>$('#codeTxt').textContent=t('copyCode'),2200)};
$('#codeGo').onclick=()=>{const i=$('#codeIn'),v=i.value.replace(/\s+/g,'');if(!v){toast(t('codeNone'),true);i.focus();return}
 const m=/p-[^#?&]*$/.exec(v),p=m&&decode(m[0]);if(!p){toast(t('codeBad'),true);sfx.soft();i.focus();return}
 i.value='';pending=p;closeSheet($('#settings'));openImport()};
$('#codeIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#codeGo').click()}});
$('#shareLink').onclick=()=>{navigator.share({title:t('shareTitle'),url:$('#link').value}).catch(()=>{})};
$('#resetBtn').onclick=()=>{$('#resetQ').textContent=multi()?t('resetAskKid',profName(PID)):t('resetAsk');gateAsk($('#resetGate'));$('#resetAsk').hidden=false;$('#resetBtn').hidden=true};
$('#resetNo').onclick=()=>{$('#resetAsk').hidden=true;$('#resetBtn').hidden=false};
$('#resetYes').onclick=()=>{if(!gatePass($('#resetGate')))return;stars={};medals={};saveStars();saveMedals();seen={};save(pk('seen'),seen);unlockQ=[];
 days=[];inks={};boards={};save(pk('days'),days);save(pk('ink'),inks);save(pk('boards'),boards);renderStreak();renderKeys();renderCards();refreshProgress();apply();$('#resetAsk').hidden=true;$('#resetBtn').hidden=false};

let pending=null;
function openImport(){$('#impSum').textContent=summary(pending.stars,pending.medals);$('#impYes').textContent=multi()?t('impInto',profName(PID)):t('impYes');
 $('#impNew').hidden=PROF.list.length>=MAXP;gateAsk($('#impGate'));openSheet('#importSheet')}
$('#impNew').onclick=()=>{if(!pending||!gatePass($('#impGate')))return;const id=freshId();
 save(pkey(id,'stars'),pending.stars);save(pkey(id,'medals'),pending.medals);save(pkey(id,'settings'),{kid:pending.kid,labels:pending.labels,rating:pending.rating});
 PROF.list.push(newProf(id));pending=null;switchTo(id,'kids')};
$('#impYes').onclick=()=>{if(pending&&!gatePass($('#impGate')))return;if(pending){stars=pending.stars;medals=pending.medals;saveStars();saveMedals();markSeen();if(pending.kid)S.kid=pending.kid;S.labels=pending.labels;S.rating=pending.rating;saveS();renderKeys();apply()}pending=null;closeSheet($('#importSheet'));location.hash='kids'};

const onLang=[];/* run after every language change */

/* ---------- children: who is writing, the grown-up check, and managing the children ----------
   No passwords: the "Who is writing?" screen comes up when the app opens and after 10 minutes without use, so a
   child does not carry on in a sibling's stars by accident. Whatever deletes progress (managing children, reset,
   loading a progress link) first asks a sum that young children cannot answer yet. */
const multi=()=>PROF.list.length>1,IDLE=10*60e3,KIDV=['kids','challenges','treasure','kidpick','who'];
const profName=id=>{const i=PROF.list.findIndex(p=>p.id===id),n=((id===PID?S.name:profSet(id).name)||'').trim();return n||t('childN',i+1)};
const avHtml=p=>`<span class="av" style="--c:${COLS[(p.col||0)%COLS.length]}" aria-hidden="true">${p.pic}</span>`;
const freshId=()=>{let id;do id=newId();while(id.length<4||PROF.list.some(p=>p.id===id));return id};
const newProf=id=>{const o=PROF.list;return{id,pic:pick1(PICS,o.map(p=>p.pic)),col:COLS.indexOf(pick1(COLS,o.map(p=>COLS[p.col])))}};
/* a child picked just before the reload that switched to them is not asked for again */
let lastUse=Date.now(),whoDue=multi()&&!(Date.now()-(PROF.at||0)<15e3);
function switchTo(id,hash){PROF.active=id;PROF.at=Date.now();saveProf();if(hash)history.replaceState(null,'','#'+hash);location.reload()}
addEventListener('pointerdown',()=>lastUse=Date.now(),true);addEventListener('keydown',()=>lastUse=Date.now(),true);
function idleCheck(){if(!multi()||whoDue||Date.now()-lastUse<IDLE)return;whoDue=true;
 if(KIDV.includes(document.body.dataset.view)){cancelAuto();$$('.sheet').forEach(s=>s.hidden=true);show()}}
setInterval(idleCheck,30e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)idleCheck()});
function renderWho(){$('#whoList').innerHTML=PROF.list.map(p=>`<button class="wk" data-id="${p.id}">${avHtml(p)}<b>${esc(profName(p.id))}</b></button>`).join('')}
$('#whoList').addEventListener('click',e=>{const b=e.target.closest('.wk');if(!b)return;const id=b.dataset.id;sfx.tap();lastUse=Date.now();whoDue=false;
 if(id===PID){say(profName(id));show()}else switchTo(id)});
$('#whoBtn').onclick=()=>{sfx.tap();whoDue=true;show()};
const whoBtnVis=v=>{$('#whoBtn').hidden=!(multi()&&KIDV.includes(v)&&v!=='who')};
function refreshKidUi(){const p=PROF.list.find(x=>x.id===PID),nm=profName(PID);
 $('#whoBtn').innerHTML=avHtml(p);$('#whoBtn').setAttribute('aria-label',t('changeKid',nm));
 $('#setKid').innerHTML=avHtml(p)+`<span>${esc(multi()?t('setFor',nm):t('oneKid'))}</span>`;whoBtnVis(document.body.dataset.view)}
onLang.push(refreshKidUi);

/* the grown-up check: a times table sum; once answered it stays open for 5 minutes */
let gateUntil=0;
const gateOpen=()=>performance.now()<gateUntil;
function gateAsk(box){box.innerHTML='';if(gateOpen()){box.hidden=true;return}box.hidden=false;const a=rnd(6,9),b=rnd(4,9);box.dataset.ans=a*b;
 box.innerHTML=`<label><span>${esc(t('gateQ',a,b))}</span><input class="txt" type="text" inputmode="numeric" maxlength="3" autocomplete="off"></label>`}
function gatePass(box){if(gateOpen())return true;const i=box.querySelector('input'),v=i?i.value.trim():'';
 if(v&&+v===+box.dataset.ans){gateUntil=performance.now()+5*60e3;box.hidden=true;return true}
 if(i){i.value='';i.focus()}toast(t('gateWrong'),true);sfx.soft();return false}
[['#resetGate','#resetYes'],['#impGate','#impYes'],['#profGate','#profGo']].forEach(([g,b])=>$(g).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$(b).click()}}));

/* managing the children */
let peId=null,pePic='',peCol=0;
function openProfiles(){const st=$('#settings');if(!st.hidden)closeSheet(st);
 gateAsk($('#profGate'));const ok=gateOpen();$('#profGateBox').hidden=ok;$('#profMan').hidden=!ok;closeEdit();openSheet('#profSheet')}
$('#profBtn').onclick=$('#whoManage').onclick=()=>{sfx.tap();openProfiles()};
$('#profGo').onclick=()=>{if(gatePass($('#profGate'))){$('#profGateBox').hidden=true;$('#profMan').hidden=false;closeEdit()}};
function renderProfs(){
 $('#profList').innerHTML=PROF.list.map(p=>{const n=Object.values(load(pkey(p.id,'stars'),{})).reduce((a,b)=>a+(+b||0),0),nm=profName(p.id);
  return`<li data-id="${p.id}"><div class="prow">${avHtml(p)}<div class="pn"><b>${esc(nm)}</b><small>${n} ★${p.id===PID?' · '+esc(t('writingNow')):''}</small></div>`
   +`<button class="btn" data-act="edit">${esc(t('edit'))}</button>${multi()?`<button class="btn danger" data-act="del" aria-label="${esc(t('delKid',nm))}"><svg class="ic"><use href="#i-trash"/></svg></button>`:''}</div>`
   +`<div class="pdel" hidden><p>${esc(t('delAsk',nm))}</p><div class="row"><button class="btn danger" data-act="delYes">${esc(t('delYes'))}</button><button class="btn" data-act="delNo">${esc(t('keep'))}</button></div></div></li>`}).join('');
 $('#profAdd').hidden=PROF.list.length>=MAXP}
$('#profList').addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;const li=b.closest('li'),id=li.dataset.id,a=b.dataset.act;sfx.tap();
 if(a==='edit')editProf(id);else if(a==='del')li.querySelector('.pdel').hidden=false;else if(a==='delNo')li.querySelector('.pdel').hidden=true;else if(a==='delYes')delProf(id)});
function delProf(id){if(!multi())return;const pre=pkey(id,'');
 Object.keys(localStorage).filter(k=>k.startsWith(pre)).forEach(k=>localStorage.removeItem(k));
 PROF.list=PROF.list.filter(p=>p.id!==id);
 if(id===PID){PROF.active=PROF.list[0].id;saveProf();location.reload();return}/* the next child is asked for again */
 saveProf();renderProfs();refreshKidUi()}
function editProf(id){peId=id;const p=PROF.list.find(x=>x.id===id),d=p||newProf('');pePic=d.pic;peCol=d.col;
 $('#peTitle').textContent=t(p?'editKid':'addKid');$('#peName').value=p?((id===PID?S.name:profSet(id).name)||''):'';
 renderPe();$('#profEdit').hidden=false;$('#profList').hidden=$('#profAdd').hidden=true;if(!p)$('#peName').focus()}
function closeEdit(){peId=null;$('#profEdit').hidden=true;$('#profList').hidden=false;renderProfs()}
function renderPe(){
 $('#pePics').innerHTML=PICS.map(e=>`<button data-pic="${e}" aria-pressed="${e===pePic}" style="--c:${COLS[peCol]}">${e}</button>`).join('');
 $('#peCols').innerHTML=COLS.map((c,i)=>`<button data-col="${i}" aria-pressed="${i===peCol}" style="--c:${c}" aria-label="${t('colour')} ${i+1}"></button>`).join('')}
$('#pePics').addEventListener('click',e=>{const b=e.target.closest('button');if(b){pePic=b.dataset.pic;sfx.tap();renderPe()}});
$('#peCols').addEventListener('click',e=>{const b=e.target.closest('button');if(b){peCol=+b.dataset.col;sfx.tap();renderPe()}});
$('#peCancel').onclick=()=>{sfx.tap();closeEdit()};
$('#peSave').onclick=()=>{const nm=$('#peName').value.trim().slice(0,16);if(!nm){toast(t('needKidName'),true);$('#peName').focus();return}
 let p=PROF.list.find(x=>x.id===peId);
 if(!p){if(PROF.list.length>=MAXP)return;p=newProf(freshId());PROF.list.push(p)}
 p.pic=pePic;p.col=peCol;
 if(p.id===PID){S.name=nm;saveS();$('#kidName').value=nm}else{const s=load(pkey(p.id,'settings'),{});s.name=nm;save(pkey(p.id,'settings'),s)}
 saveProf();sfx.tap();closeEdit();refreshKidUi()};
$('#peName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#peSave').click()}});
$('#profAdd').onclick=()=>{sfx.tap();editProf(null)};

/* ---------- language switch: static text carries data-t (text), data-ta (aria-label) or data-tp (placeholder) ---------- */
let langNow=null;
function applyLang(){if(langNow===S.lang)return;const first=langNow===null;langNow=S.lang;root.lang=S.lang;
 $$('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));$$('[data-ta]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.ta)));$$('[data-tp]').forEach(e=>e.placeholder=t(e.dataset.tp));
 fillPhrases();renderStreak();onLang.forEach(f=>f());if(first)return;
 fbText.textContent=fbFn();$('#bkFb').textContent=bkFn();if(!after.hidden)$('#nextChar').setAttribute('aria-label',t('nextAria',nextOf(cur)));
 if(kidsReady)renderKeys();if(!bk)renderCards();if(document.body.dataset.view==='treasure')renderTreasure();if(document.body.dataset.view==='grown-ups')relayout();
 if(window.speechSynthesis)speechSynthesis.cancel()}

/* ---------- views ---------- */
function apply(){applyLang();root.dataset.labels=S.labels;const v=document.body.dataset.view;
 const kidView=(v==='kids'||v==='challenges'||v==='treasure')&&S.kid;
 if(kidView)root.dataset.kid=S.kid;else delete root.dataset.kid;
 applyRewards(kidView);
 /* language or rating may have changed: results from another rating are shown blank again */
 const same=r=>r&&r.rating===S.rating?r:null;showRules(same(boardRes));if(bk)pageRules(bk.rs&&bk.rs.length&&bk.rs[0].rating===S.rating?bk.rs:null);
 if(set==='bonus'&&!bonusOpen()){set='upper';$$('#setSeg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.s===set));if(kidsReady)choose('A',false);else cur='A'}
 if(v==='grown-ups')root.dataset.mocha='';else delete root.dataset.mocha;
 const m=$('meta[name=theme-color]');m&&m.setAttribute('content',v==='grown-ups'?'#11111b':{girl:'#d9468a',boy:'#1769d1'}[root.dataset.kid]||'#1f3a93');
 $$('.mode a').forEach(a=>a.setAttribute('aria-current',a.dataset.m===v?'page':'false'));whoBtnVis(v);
 if(kidsReady)requestAnimationFrame(()=>kp.redraw());if(bk)requestAnimationFrame(()=>bp.redraw())}
/* ---------- contact details ----------
 Email and postal address are not in the HTML or anywhere in plain text, so
 bots that read the page source or the repository find nothing. They are
 decoded and filled in only when the legal pages are actually shown. The
 feedback button builds its mailto link only when tapped.
 To change them: see README, "Contact details". */
const CONTACT='0c1v1s262n2e0n0a0s070m022h18060s060c0q0i2h052026212e071z20291o0j630a0h0h0o00002b100l2n0d560h2c28282n2d020f2e1z1u1x291x222f121t0d0m0s3s0h060m0p1v28';
let contact=null;
function getContact(){if(!contact){const k='wa-letters';let r='';for(let i=0;i<CONTACT.length;i+=2)r+=String.fromCharCode(parseInt(CONTACT.slice(i,i+2),36)^k.charCodeAt(i/2%k.length));contact=JSON.parse(r)}return contact}
function fillContact(){const c=getContact();
 $$('[data-c]').forEach(e=>{if(e.dataset.c==='m'){if(!e.href){e.href='mailto:'+c.m;e.textContent=c.m}}else e.textContent=c[e.dataset.c]})}
$('#fbBtn').onclick=()=>{const v=(($('script[src*="js/app.js"]')||{}).src||'').match(/v=(\d+)/);
 const body=['','','','—',t('fbInfo'),t('fbVersion')+': '+(v?v[1]:'?'),t('fbLang')+': '+S.lang,t('fbScreen')+': '+screen.width+'×'+screen.height,t('fbBrowser')+': '+navigator.userAgent].join('\n');
 location.href='mailto:'+getContact().m+'?subject='+encodeURIComponent(t('fbSubject'))+'&body='+encodeURIComponent(body)};
const LEGAL={imprint:'imprint',impressum:'imprint',privacy:'privacy',datenschutz:'privacy'};
function show(){
 let h=location.hash.slice(1);
 if(h.startsWith('p-')){pending=decode(h);try{history.replaceState(null,'',location.href.split('#')[0]+'#home')}catch(e){}h='home';
  if(pending)setTimeout(openImport)}
 const kidsView=h==='kids'||h==='challenges'||h==='treasure';
 const lg=LEGAL[h];/* #imprint or #privacy (German aliases too) */
 const was=document.body.dataset.view,v=kidsView?(whoDue&&multi()?'who':S.kid?h:'kidpick'):h==='grown-ups'?'grown-ups':lg?'legal':'home';
 document.body.dataset.view=v;if(v==='kidpick'||v==='home'||lg)syncOpts();
 if(v==='who'){renderWho();if(was!=='who')say(t('whoWrites'))}
 if(lg){fillContact();$$('.lgsec').forEach(x=>x.hidden=x.id!=='lg-'+lg);$$('.lgtabs a').forEach(a=>a.setAttribute('aria-current',a.dataset.lg===lg?'page':'false'))}
 $$('main.view').forEach(m=>m.hidden=m.id!=='v-'+v);
 apply();
 if(v==='kids'&&!kidsReady){kidsReady=true;renderKeys();choose(cur,false)}
 if(v==='kids')renderStreak();
 if(v==='challenges'&&!bk){$('#book').hidden=true;$('#chList').hidden=false;renderCards()}
 if(v==='challenges'&&bk&&bk.size!==S.size)startChallenge(bk.ch.id);
 if(v==='treasure')renderTreasure();
 if(v==='grown-ups')relayout();
 scrollTo(0,0);
}
$('#homeBtn').onclick=()=>{location.hash='home'};
/* landing page buttons scroll to a section: a #hash link would be taken as a route */
$$('[data-go]').forEach(b=>b.onclick=()=>{const el=$(b.dataset.go);if(el)el.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
addEventListener('hashchange',show);
refreshKidUi();

/* ---------- new version: a home-screen app is never reloaded by the browser, so it asks the site now and then for
   the current page and compares the ?v= numbers of its CSS and JS with the ones running. A change shows a banner;
   Reload opens the page with a fresh ?u= so no cached copy of the old page is used. ---------- */
{const vers=h=>[...h.matchAll(/(?:href|src)="((?:css|js)\/[^"]+\?v=\d+)"/g)].map(m=>m[1]).sort().join(' ');
 const mine=vers($$('link[rel=stylesheet][href],script[src]').map(e=>`src="${e.getAttribute(e.tagName==='LINK'?'href':'src')}"`).join(' '));
 let last=0,found=false,hush=0;
 if(/[?&]u=\d/.test(location.search))try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}
 async function check(){const now=Date.now();if(found||now-last<10*60e3||!mine||location.protocol==='file:')return;last=now;
  try{const r=await fetch(location.pathname,{cache:'no-store'});if(!r.ok)return;const v=vers(await r.text());
   if(v&&v!==mine){found=true;offer()}}catch(e){}}
 function offer(){if(Date.now()<hush)return;$('#upd').hidden=false}
 $('#updGo').onclick=()=>{PROF.at=Date.now();saveProf();/* the same child carries on */
  location.replace(location.pathname+'?u='+Date.now()+location.hash)};
 $('#updX').onclick=()=>{$('#upd').hidden=true;hush=Date.now()+60*60e3;setTimeout(()=>found&&offer(),60*60e3+1e3)};
 setTimeout(check,4e3);setInterval(check,15*60e3);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 addEventListener('online',check)}
(document.fonts?document.fonts.ready:Promise.resolve()).then(show,show);
}
