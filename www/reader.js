// Wall reader: draw/accept boxes, pick sign from Gardiner catalog, build reading line, save labeled data, export zip.
(function(){
const q=id=>document.getElementById(id),CAT=window.CATALOG,GL=new Map(CAT.all);
const toast=s=>{const t=q('toast');t.textContent=s;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2400)};
const R={img:null,W:0,H:0,boxes:[],zoom:1,tool:'draw',sel:-1,dir:'ltr',id:null,cat:'common',drag:null,labeledSaved:0};
let mode='wall',cv,cx,rows=0;
const css=document.createElement('style');css.textContent=`
.modes{position:absolute;z-index:6;bottom:10px;inset-inline:0;display:flex;justify-content:center;gap:6px}
.modes button,.rt button,.rbar button,.rt select{border:1px solid #fff4;background:#0009;color:#fff;border-radius:99px;padding:7px 14px;font:600 14px Cairo;cursor:pointer}
.modes button[aria-pressed=true],.rt button[aria-pressed=true]{background:var(--gold);color:#10243f;border-color:var(--gold)}
#reader{position:absolute;inset:0;z-index:40;background:#0b1a2e;display:none;flex-direction:column;color:#fff}
#reader.open{display:flex}
.rbar{display:flex;align-items:center;gap:8px;padding:10px 12px}.rbar b{flex:1;text-align:center}
#rScroll{flex:1;overflow:auto;background:#111;min-height:0;-webkit-overflow-scrolling:touch}
#rScroll canvas{display:block}
.rt{display:flex;flex-wrap:wrap;gap:6px;padding:8px 10px;align-items:center}
#rText{background:var(--panel);color:var(--ink);max-height:24%;overflow:auto;padding:8px 14px;font-size:15px}
#rText .ln{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap;padding:3px 0;border-bottom:1px dashed var(--line)}
#rText .g{font-size:26px;direction:ltr}#rText .t{direction:ltr;font-weight:600}.mut{color:var(--muted)}
#rSheet{position:absolute;inset-inline:0;bottom:0;z-index:5;background:var(--panel);color:var(--ink);border-radius:20px 20px 0 0;padding:12px 16px 16px;max-height:62%;overflow:auto;display:none;box-shadow:0 -6px 24px #0007}
#rSheet.open{display:block}
.pk-top{display:flex;gap:8px;margin-bottom:8px}.pk-top input{flex:1;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--ink);font:15px Cairo}
.chips{display:flex;gap:6px;overflow:auto;padding-bottom:6px}.chips button{flex:none;border:1px solid var(--line);background:none;color:var(--ink);border-radius:99px;padding:5px 11px;font:600 13px Cairo;cursor:pointer}
.chips button[aria-pressed=true]{background:var(--teal);color:#fff;border-color:var(--teal)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px;margin-top:6px}
.grid button{border:1px solid var(--line);background:none;color:var(--ink);border-radius:10px;padding:4px 2px;cursor:pointer;display:flex;flex-direction:column;align-items:center;font:11px Cairo}
.grid .hg{font-size:30px;line-height:1.25}
.inf{display:flex;gap:14px;align-items:center}.inf .big{font-size:60px;line-height:1.1;min-width:80px;text-align:center}
.rbtn{border:1px solid var(--line);background:none;color:var(--ink);border-radius:12px;padding:9px 14px;font:600 14px Cairo;cursor:pointer}
.rbtn.pri{background:var(--bg);color:#fff;border-color:var(--bg)}
`;document.head.appendChild(css);
q('app').insertAdjacentHTML('beforeend',`
<div id="reader" role="dialog" aria-label="قراءة حائط">
 <div class="rbar"><button id="rBack">رجوع</button><b>قراءة حائط</b><button id="rExport">📤 تصدير</button></div>
 <div id="rScroll"><canvas id="rCv"></canvas></div>
 <div class="rt">
  <button id="tDraw" aria-pressed="true">✏️ رسم صندوق</button><button id="tPan" aria-pressed="false">✋ تحريك</button>
  <button id="tOut" aria-label="تصغير">−</button><button id="tIn" aria-label="تكبير">+</button>
  <button id="tDir">اتجاه القراءة: ←</button>
  <button id="tAuto">🔍 أعد القراءة</button><button id="tAccept" style="display:none">✔️ اقبل الاقتراحات</button>
  <select id="tRows" aria-label="عدد الأسطر في الصورة"><option value="0" selected>حجم تلقائي</option><option value="2">سطرين</option><option value="3">3 أسطر</option><option value="4">4 أسطر</option><option value="5">5 أسطر</option><option value="6">6 أسطر</option><option value="8">8 أسطر</option><option value="10">10 أسطر</option></select>
 </div>
 <div id="rText"></div>
 <div id="rSheet"></div>
</div>`);
q('view').insertAdjacentHTML('beforeend','<div class="modes"><button id="mSingle" aria-pressed="false">علامة</button><button id="mWall" aria-pressed="true">حائط</button></div>');
cv=q('rCv');cx=cv.getContext('2d');

function setMode(m){mode=m;q('mSingle').setAttribute('aria-pressed',m==='single');q('mWall').setAttribute('aria-pressed',m==='wall');
  q('frame').style.display=m==='wall'?'none':'';q('hint').textContent=m==='wall'?'صوّر الحائط كله بوضوح، وبعدها سمّي العلامات':'وجّه الكاميرا ناحية النقش داخل الإطار';}
q('mSingle').onclick=()=>setMode('single');q('mWall').onclick=()=>setMode('wall');setMode('wall');

function fit(){const bw=q('rScroll').clientWidth||360,dw=Math.min(3200,Math.round(bw*R.zoom)),s=dw/R.W;cv.width=dw;cv.height=Math.round(R.H*s);cv.style.width=dw+'px';cv.style.height=cv.height+'px';draw()}
const sc=()=>cv.width/R.W;
function draw(){if(!R.img)return;const s=sc();cx.drawImage(R.img,0,0,cv.width,cv.height);cx.lineJoin='round';cx.direction='ltr';cx.textAlign='left';
  R.boxes.forEach((b,i)=>{cx.setLineDash(b.auto?[6,4]:b.byModel?[3,3]:b.code?[]:[6,4]);cx.lineWidth=i===R.sel?3.5:2;cx.strokeStyle=i===R.sel?'#d4a84b':b.code&&!b.auto?'#1f9d95':b.auto?'#ff2d95':'#fff';
    if(b.auto){cx.fillStyle='rgba(255,45,149,.10)';cx.fillRect(b.x*s,b.y*s,b.w*s,b.h*s)}cx.strokeRect(b.x*s,b.y*s,b.w*s,b.h*s);
    if(b.code&&(b.h*s>=22||i===R.sel||!b.auto)){const k=CAT.known[b.code],tx=(k?k.tr:b.code)+(b.auto?'?':''),fs=Math.round(Math.max(9,Math.min(14,b.h*s*.32))),th=fs+4;cx.setLineDash([]);cx.font='600 '+fs+'px Cairo,sans-serif';const w=cx.measureText(tx).width+8;
      cx.fillStyle=i===R.sel?'#d4a84b':b.auto?'#ff2d95':'#1f9d95';cx.fillRect(b.x*s,Math.max(0,b.y*s-th),w,th);cx.fillStyle=i===R.sel?'#10243f':'#fff';cx.fillText(tx,b.x*s+4,Math.max(th-3,b.y*s-3))}});
  if(R.drag){const d=R.drag;cx.setLineDash([5,4]);cx.lineWidth=2;cx.strokeStyle='#fff';cx.strokeRect(Math.min(d.x0,d.x1)*s,Math.min(d.y0,d.y1)*s,Math.abs(d.x1-d.x0)*s,Math.abs(d.y1-d.y0)*s)}}
const pt=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*R.W/r.width,y:(e.clientY-r.top)*R.H/r.height,px:e.clientX,py:e.clientY}};
function hit(p){let best=-1,ba=1e18;R.boxes.forEach((b,i)=>{if(p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h&&b.w*b.h<ba){best=i;ba=b.w*b.h}});return best}
function tap(p){const i=hit(p);R.sel=i;draw();if(i<0)return closeSheet();R.boxes[i].code?showInfo(i):showPicker(i)}
let down=null;
cv.addEventListener('pointerdown',e=>{if(R.tool!=='draw')return;const p=pt(e);R.drag={x0:p.x,y0:p.y,x1:p.x,y1:p.y};down=p;cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!R.drag)return;const p=pt(e);R.drag.x1=p.x;R.drag.y1=p.y;draw()});
cv.addEventListener('pointerup',e=>{if(!R.drag)return;const p=pt(e),d=R.drag;R.drag=null;
  if(Math.hypot(e.clientX-down.px,e.clientY-down.py)<8){draw();return tap(p)}
  const x=Math.min(d.x0,p.x),y=Math.min(d.y0,p.y),w=Math.abs(p.x-d.x0),h=Math.abs(p.y-d.y0);
  if(w*sc()<12||h*sc()<12){draw();return}
  R.boxes.push({x:Math.max(0,x),y:Math.max(0,y),w:Math.min(w,R.W-x),h:Math.min(h,R.H-y),code:null});R.sel=R.boxes.length-1;draw();showPicker(R.sel)});
cv.addEventListener('pointercancel',()=>{R.drag=null;draw()});
cv.addEventListener('click',e=>{if(R.tool==='pan')tap(pt(e))});
function setTool(t){R.tool=t;q('tDraw').setAttribute('aria-pressed',t==='draw');q('tPan').setAttribute('aria-pressed',t==='pan');cv.style.touchAction=t==='draw'?'none':'auto'}
q('tDraw').onclick=()=>setTool('draw');q('tPan').onclick=()=>setTool('pan');
q('tIn').onclick=()=>{R.zoom=Math.min(4,R.zoom*1.5);fit()};q('tOut').onclick=()=>{R.zoom=Math.max(1,R.zoom/1.5);fit()};
q('tDir').onclick=()=>{R.dir=R.dir==='ltr'?'rtl':'ltr';q('tDir').textContent='اتجاه القراءة: '+(R.dir==='ltr'?'←':'→');updateText()};
q('tRows').onchange=e=>{rows=+e.target.value;autoDetect()};

// ---------- sheet: info + picker ----------
const sheet=q('rSheet');function closeSheet(){sheet.classList.remove('open')}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function showInfo(i){const b=R.boxes[i],k=CAT.known[b.code],g=GL.get(b.code);
  sheet.innerHTML=`<div class="inf"><div class="big hg">${g}</div><div>
   <div style="font-size:21px;font-weight:800">${esc(k?k.ar:b.code)}</div>
   <div class="mut">${k?esc(k.en)+' · ':''}كود جاردنر ${esc(b.code)}${(b.auto||b.byModel)?' · قراءة الموديل '+Math.round((b.conf||0)*100)+'%، راجعه بعينك':''}</div>
   ${k?`<div style="direction:ltr;text-align:start;font-weight:600;margin-top:4px">${esc(k.tr)}</div>`:''}
   ${k&&k.mar?`<div style="margin-top:4px">${esc(k.mar)} <span class="mut" style="direction:ltr;display:inline-block">· ${esc(k.men)}</span></div>`:''}
   ${!k?'<div class="mut" style="margin-top:4px">العلامة دي لسه مفيش لها نطق ولا معنى في قاموس التطبيق. تقدر تبحث عنها بالكود.</div>':''}
  </div></div><div style="display:flex;gap:8px;margin-top:12px">${(b.auto||b.byModel)?'<button class="rbtn pri" id="sConf">✔️ صح</button>':''}<button class="rbtn" id="sChange">غيّر العلامة</button><button class="rbtn" id="sDel">احذف الصندوق</button><button class="rbtn${b.auto?'':' pri'}" id="sOk">${b.auto?'إغلاق':'تمام'}</button></div>`;
  sheet.classList.add('open');q('sChange').onclick=()=>showPicker(i);if(b.auto||b.byModel)q('sConf').onclick=()=>{b.auto=false;b.byModel=false;draw();updateText();showInfo(i)};q('sOk').onclick=()=>{R.sel=-1;draw();closeSheet()};
  q('sDel').onclick=()=>{R.boxes.splice(i,1);R.sel=-1;draw();closeSheet();updateText()}}
function catOf(c){return c.match(/^([A-Za-z]+?)\d/)[1]}
function showPicker(i){R.pi=i;
  sheet.innerHTML=`<div class="pk-top"><input id="pkQ" placeholder="ابحث بالكود (مثلاً G17) أو الاسم" autocomplete="off"><button class="rbtn" id="pkX">إلغاء</button></div>
   <div class="chips" id="pkChips"></div><div class="grid" id="pkGrid"></div>`;sheet.classList.add('open');
  const chips=q('pkChips');chips.innerHTML=`<button data-c="common">الشائع</button>`+Object.keys(CAT.cats).map(k=>`<button data-c="${k}" title="${esc(CAT.cats[k].en)}">${k} · ${esc(CAT.cats[k].ar)}</button>`).join('');
  const render=()=>{const s=q('pkQ').value.trim().toLowerCase();let list;
    chips.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',!s&&b.dataset.c===R.cat));
    if(s){const ks=Object.entries(CAT.known).filter(([c,k])=>[k.tr,k.ar,k.en].some(t=>t.toLowerCase().includes(s))).map(([c])=>c);
      list=CAT.all.filter(([c])=>c.toLowerCase().startsWith(s)||ks.includes(c)).slice(0,90)}
    else if(R.cat==='common')list=CAT.all.filter(([c])=>CAT.known[c]);else list=CAT.all.filter(([c])=>catOf(c)===R.cat);
    q('pkGrid').innerHTML=list.map(([c,g])=>`<button data-code="${c}" aria-label="${c}"><span class="hg">${g}</span><span>${CAT.known[c]?esc(CAT.known[c].tr):c}</span></button>`).join('')||'<div class="mut">مفيش نتائج.</div>'};
  chips.onclick=e=>{const b=e.target.closest('button');if(!b)return;R.cat=b.dataset.c;q('pkQ').value='';render()};
  q('pkQ').oninput=render;q('pkX').onclick=()=>{const b=R.boxes[i];if(b&&b.code)showInfo(i);else closeSheet()};
  q('pkGrid').onclick=e=>{const b=e.target.closest('button[data-code]');if(!b)return;R.boxes[i].code=b.dataset.code;R.boxes[i].auto=false;R.boxes[i].byModel=false;draw();updateText();showInfo(i)};render()}

// ---------- reading line ----------
function updateText(){const L=R.boxes.filter(b=>b.code&&!b.auto).map(b=>({...b,cy:b.y+b.h/2,cxx:b.x+b.w/2}));const el=q('rText');
  if(!L.length){el.innerHTML='<span class="mut">سمّي العلامات (ارسم صندوق حوالين العلامة ثم اختار من القائمة) وهيظهر سطر القراءة هنا.</span>';return}
  L.sort((a,b)=>a.cy-b.cy);const hs=L.map(b=>b.h).sort((a,b)=>a-b),mh=hs[hs.length>>1],out=[];
  for(const b of L){const r=out[out.length-1];if(r&&Math.abs(b.cy-r.m)<.6*mh){r.items.push(b);r.m=r.items.reduce((s,x)=>s+x.cy,0)/r.items.length}else out.push({items:[b],m:b.cy})}
  el.innerHTML=out.map(r=>{r.items.sort((a,b)=>R.dir==='ltr'?a.cxx-b.cxx:b.cxx-a.cxx);
    return `<div class="ln"><span class="g hg">${r.items.map(b=>GL.get(b.code)).join('')}</span><span class="t">${r.items.map(b=>esc(CAT.known[b.code]?CAT.known[b.code].tr:b.code)).join(' ')}</span></div>`}).join('')+'<div class="mut" style="margin-top:8px">معاني العلامات (ده نطق ومعنى كل علامة، مش ترجمة كاملة للجملة):</div>'+[...new Set(L.map(b=>b.code))].map(c=>{const k=CAT.known[c];return `<div style="padding:2px 0"><span class="hg" style="font-size:22px">${GL.get(c)}</span> <b style="direction:ltr;display:inline-block">${esc(k?k.tr:c)}</b> · ${esc(k?k.ar:c)}${k&&k.mar?' · '+esc(k.mar):''}</div>`}).join('')}

// ---------- auto proposals ----------
async function autoDetect(){if(!R.img||R.busy)return;R.busy=true;const btn=q('tAuto');btn.disabled=true;
  try{let rr=rows;
    if(!rr){btn.textContent='⏳ بيظبط الحجم...';let best=-1;for(const c of [3,5,8,12]){const s=await HGY.probe(R.img,c,.4);if(s>best){best=s;rr=c}}}
    const found=await HGY.detect(R.img,rr,.35,(i,n)=>{btn.textContent=`⏳ بيقرا ${i}/${n}`});
    R.boxes=R.boxes.filter(b=>!b.auto&&!b.byModel);let n=0,ok=0;
    for(const f of found){const ov=R.boxes.some(b=>{const ix=Math.max(0,Math.min(b.x+b.w,f.x+f.w)-Math.max(b.x,f.x))*Math.max(0,Math.min(b.y+b.h,f.y+f.h)-Math.max(b.y,f.y));return ix/(b.w*b.h+f.w*f.h-ix)>.3});
      if(!ov){const sure=f.score>=.5;R.boxes.push({x:f.x,y:f.y,w:f.w,h:f.h,code:f.code,auto:!sure,byModel:sure,conf:f.score});n++;if(sure)ok++}}
    draw();updateText();q('tAccept').style.display=(n-ok)?'':'none';
    toast(n?`قريت ${ok} علامة بثقة${n-ok?`، و${n-ok} اقتراح بنفسجي محتاج مراجعة`:''}.`:'ما لقيتش علامات يعرفها الموديل. قرّب أو جرّب صورة أوضح.')}
  catch(e){console.error(e);toast('القراءة التلقائية فشلت: '+(e.message||e))}
  btn.disabled=false;btn.textContent='🔍 أعد القراءة';R.busy=false}
q('tAuto').onclick=autoDetect;
q('tAccept').onclick=()=>{let n=0;R.boxes.forEach(b=>{if(b.auto&&b.code){b.auto=false;b.byModel=true;n++}});draw();updateText();toast(`اتأكدت ${n} علامة (ثقة 60% فأكتر). راجعها.`)};

// ---------- storage ----------
const dbp=()=>new Promise((res,rej)=>{const r=indexedDB.open('horus',1);r.onupgradeneeded=()=>r.result.createObjectStore('sets',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function dbPut(rec){const d=await dbp();return new Promise((res,rej)=>{const t=d.transaction('sets','readwrite'),rq=t.objectStore('sets').put(rec);rq.onsuccess=()=>res(rq.result);t.onerror=()=>rej(t.error)})}
async function dbAll(){const d=await dbp();return new Promise((res,rej)=>{const rq=d.transaction('sets').objectStore('sets').getAll();rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error)})}
const blobOf=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.9));
async function saveSet(){const lab=R.boxes.filter(b=>b.code&&!b.auto&&!b.byModel);if(!lab.length||!R.img)return false;
  const rec={blob:await blobOf(R.img),W:R.W,H:R.H,ts:Date.now(),boxes:lab.map(b=>({x:b.x,y:b.y,w:b.w,h:b.h,code:b.code}))};if(R.id)rec.id=R.id;R.id=await dbPut(rec);await refreshCount();return true}
async function refreshCount(){try{const a=await dbAll(),n=a.reduce((s,r)=>s+r.boxes.length,0);q('rExport').textContent=n?`📤 تصدير (${n})`:'📤 تصدير'}catch(e){}}
// ---------- zip + export ----------
const T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
    const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(12,0x21,true);lh.setUint32(14,crc,true);lh.setUint32(18,sz,true);lh.setUint32(22,sz,true);lh.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(lh.buffer),nm,f.data);
    const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(14,0x21,true);ch.setUint32(16,crc,true);ch.setUint32(20,sz,true);ch.setUint32(24,sz,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer),nm);off+=30+nm.length+sz}
  const cs=cen.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
  const all=[...parts,...cen,new Uint8Array(end.buffer)],tot=all.reduce((a,b)=>a+b.length,0),out=new Uint8Array(tot);let p=0;for(const a of all){out.set(a,p);p+=a.length}return out}
function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
async function exportData(){await saveSet();const sets=await dbAll();if(!sets.length)return toast('مفيش علامات مسمّاة لسه. سمّي علامات الأول.');
  const enc=new TextEncoder(),files=[],full=[];let nb=0;
  for(const s of sets){const name='s'+s.id,lines=s.boxes.map(b=>{const k=CAT.known[b.code],c=(k&&k.cls!==undefined)?k.cls:CAT.other_cls;nb++;return`${c} ${((b.x+b.w/2)/s.W).toFixed(5)} ${((b.y+b.h/2)/s.H).toFixed(5)} ${(b.w/s.W).toFixed(5)} ${(b.h/s.H).toFixed(5)}`});
    files.push({name:`real/images/${name}.jpg`,data:new Uint8Array(await s.blob.arrayBuffer())},{name:`real/labels/${name}.txt`,data:enc.encode(lines.join('\n'))});
    full.push({image:name+'.jpg',width:s.W,height:s.H,boxes:s.boxes})}
  files.push({name:'classes.json',data:enc.encode(await (await fetch('classes.json')).text())},{name:'labels_full.json',data:enc.encode(JSON.stringify(full,null,1))},
    {name:'README.txt',data:enc.encode('Horus Lens labeled data.\nreal/images + real/labels are in YOLO format (class ids = classes.json order; id 32 = any other sign).\nUpload the real/ folder to the training notebook (section 4).\n')});
  const data=zip(files),fn='horus-lens-data.zip',C=window.Capacitor;
  try{if(C&&C.isNativePlatform&&C.isNativePlatform()&&C.Plugins&&C.Plugins.Filesystem&&C.Plugins.Share){
      await C.Plugins.Filesystem.writeFile({path:fn,data:b64(data),directory:'CACHE'});const {uri}=await C.Plugins.Filesystem.getUri({path:fn,directory:'CACHE'});
      await C.Plugins.Share.share({title:'بيانات حوريس لينز',files:[uri]})}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/zip'}));a.download=fn;document.body.appendChild(a);a.click();a.remove()}
    toast(`اتجهّز ${sets.length} صورة و${nb} علامة`)}catch(e){console.error(e);toast('التصدير فشل: '+(e.message||e))}}
q('rExport').onclick=exportData;

// ---------- open / close ----------
function open(canvas){R.img=canvas;R.W=canvas.width;R.H=canvas.height;R.boxes=[];R.sel=-1;R.zoom=1;R.id=null;R.drag=null;setTool('draw');closeSheet();q('reader').classList.add('open');fit();updateText();refreshCount();setTimeout(autoDetect,60)}
function openFromSource(){const src=(typeof demoOn!=='undefined'&&demoOn)?q('demo'):q('cam'),nw=src.videoWidth||src.naturalWidth,nh=src.videoHeight||src.naturalHeight;
  if(!nw){toast('الصورة لسه ما اتحمّلتش');return}const s=Math.min(1,1600/Math.max(nw,nh)),c=document.createElement('canvas');c.width=Math.round(nw*s);c.height=Math.round(nh*s);
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);open(c)}
q('rBack').onclick=async()=>{const saved=await saveSet();q('reader').classList.remove('open');if(saved)toast('اتحفظت علامات الصورة دي')};
window.addEventListener('resize',()=>{if(q('reader').classList.contains('open'))fit()});
window.Reader={mode:()=>mode,openFromSource,open,_R:R,_zip:zip,_export:exportData};
})();
