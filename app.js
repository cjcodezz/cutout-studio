// Cutout Studio — AI background remover (100% local) + background studio + touch-up + batch ZIP
import { removeBackground, preload } from './bg-engine.js';
import { zipSync } from './zip.js';

const CONFIG = { model:'isnet_fp16', output:{ format:'image/png' } };
const $ = (id)=>document.getElementById(id);
const el = (t,c)=>{const e=document.createElement(t); if(c)e.className=c; return e;};

// ---- export size presets ----
const SIZES = {
  original:{label:'Original size'},
  sq1000 :{label:'Square · 1000×1000', w:1000,h:1000,pad:0.06},
  amazon :{label:'Amazon product · 2000×2000', w:2000,h:2000,pad:0.09},
  ig_sq  :{label:'Instagram · 1080×1080', w:1080,h:1080,pad:0.08},
  ig_pt  :{label:'Instagram portrait · 1080×1350', w:1080,h:1350,pad:0.10},
  story  :{label:'Story / Reel · 1080×1920', w:1080,h:1920,pad:0.16},
  li_pfp :{label:'LinkedIn photo · 400×400', w:400,h:400,pad:0.04},
  passport:{label:'Passport · 600×600', w:600,h:600,pad:0.10},
};
const GRADS = [
  ['#10b981','#06b6d4'],['#6d8bff','#8b5cf6'],['#f59e0b','#f43f5e'],
  ['#0ea5e9','#22d3ee'],['#0f172a','#334155'],['#fda4af','#fdba74'],
];
const COLORS = ['#ffffff','#000000','#10b981','#3b82f6','#f43f5e','#f59e0b'];

const els = {
  dropZone:$('dropZone'), fileInput:$('fileInput'), browseBtn:$('browseBtn'), sampleBtn:$('sampleBtn'),
  viewer:$('viewer'), vhName:$('vhName'), seg:$('viewModes'),
  compare:$('compare'), cmpClip:$('cmpClip'), cmpHandle:$('cmpHandle'), beforeImg:$('beforeImg'), afterImg:$('afterImg'),
  sideBySide:$('sideBySide'), sbsBefore:$('sbsBefore'), sbsAfter:$('sbsAfter'),
  resultOnly:$('resultOnly'), resultImg:$('resultImg'),
  progOverlay:$('progOverlay'), vpFg:$('vpFg'), vpPct:$('vpPct'), vpLabel:$('vpLabel'),
  controls:$('controls'),
  bgMode:$('bgMode'), bgOptions:$('bgOptions'), sizePreset:$('sizePreset'), shadowTog:$('shadowTog'),
  editBtn:$('editBtn'), downloadBtn:$('downloadBtn'),
  editor:$('editor'), edCanvas:$('edCanvas'), edTool:$('edTool'), edSize:$('edSize'),
  edUndo:$('edUndo'), edCancel:$('edCancel'), edDone:$('edDone'),
  queue:$('queue'), queueEmpty:$('queueEmpty'), queueStat:$('queueStat'),
  addMoreBtn:$('addMoreBtn'), downloadAllBtn:$('downloadAllBtn'), clearBtn:$('clearBtn'),
  themeToggle:$('themeToggle'), toast:$('toast'), veil:$('veil'), veilText:$('veilText'),
};

let items=[], activeId=null, idc=0;
// render options (global)
let bgMode='transparent', bgColor='#ffffff', gradIdx=0, bgImage=null, shadow=false, sizeKey='original';
let displayURL=null;

// hidden input for background-image upload
const bgFile=el('input'); bgFile.type='file'; bgFile.accept='image/*'; bgFile.hidden=true; document.body.appendChild(bgFile);
bgFile.addEventListener('change',e=>{ const f=e.target.files[0]; if(!f)return;
  const im=new Image(); im.onload=()=>{bgImage=im; renderBgOptions(); renderShow();}; im.src=URL.createObjectURL(f); e.target.value=''; });

// ---------- helpers ----------
function toast(m){ els.toast.textContent=m; els.toast.classList.add('show');
  clearTimeout(toast._t); toast._t=setTimeout(()=>els.toast.classList.remove('show'),2400); }
function showVeil(t){ els.veilText.textContent=t||'Working…'; els.veil.classList.remove('hidden'); }
function hideVeil(){ els.veil.classList.add('hidden'); }
const loadImg=(src)=>new Promise((res,rej)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=rej;i.src=src;});
const active=()=>items.find(x=>x.id===activeId);
const canvasBlob=(c)=>new Promise(r=>c.toBlob(r,'image/png'));

// ---------- ingest ----------
async function addFiles(list){
  const files=[...list].filter(f=>/image\/(png|jpe?g|webp)/.test(f.type));
  if(!files.length){ toast('Choose PNG, JPG or WebP images.'); return; }
  for(const file of files){
    const id=++idc, beforeURL=URL.createObjectURL(file);
    const item={id,name:file.name,file,beforeURL,cutoutURL:null,cutoutImg:null,origImg:null,editCanvas:null,status:'pending',progress:0};
    items.push(item); renderQueue();
    if(activeId===null) activeId=id;
    processItem(item);
  }
  showViewerFor(activeId); updateGlobalButtons();
}
async function processItem(item){
  item.status='processing'; item.progress=0; renderQueue();
  if(item.id===activeId) showViewerFor(item.id);
  try{
    const blob=await removeBackground(item.file,{...CONFIG, progress:(key,cur,total)=>{
      item.progress = total? cur/total : 0;
      item.progLabel = /fetch/i.test(key)?'Loading AI model…':'Removing background…';
      if(item.id===activeId) updateProgress(item);
    }});
    item.cutoutURL=URL.createObjectURL(blob);
    item.cutoutImg=await loadImg(item.cutoutURL);
    item.origImg=await loadImg(item.beforeURL);
    item.status='done'; item.progress=1;
  }catch(err){ console.error(err); item.status='error'; item.error=String(err&&err.message||err).slice(0,90); }
  renderQueue(); updateGlobalButtons();
  if(item.id===activeId) showViewerFor(item.id);
}
function updateProgress(item){ const C=2*Math.PI*52,p=item.progress||0;
  els.vpFg.style.strokeDashoffset=String(C*(1-p)); els.vpPct.textContent=Math.round(p*100)+'%';
  els.vpLabel.textContent=item.progLabel||'Processing…'; }

// ---------- unified renderer ----------
const subjectOf=(it)=>it.editCanvas||it.cutoutImg;
function fitRect(sw,sh,W,H,pad){ const bw=W*(1-2*pad),bh=H*(1-2*pad),s=Math.min(bw/sw,bh/sh); return {x:(W-sw*s)/2,y:(H-sh*s)/2,w:sw*s,h:sh*s}; }
function drawCover(x,img,W,H,blur){ const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,s=Math.max(W/iw,H/ih),w=iw*s,h=ih*s;
  x.save(); if(blur) x.filter=`blur(${blur}px)`; x.drawImage(img,(W-w)/2,(H-h)/2,w,h); x.restore(); }
function paintBg(x,W,H,it){
  if(bgMode==='color'){ x.fillStyle=bgColor; x.fillRect(0,0,W,H); }
  else if(bgMode==='gradient'){ const g=GRADS[gradIdx],lg=x.createLinearGradient(0,0,W,H); lg.addColorStop(0,g[0]); lg.addColorStop(1,g[1]); x.fillStyle=lg; x.fillRect(0,0,W,H); }
  else if(bgMode==='blur'&&it.origImg){ drawCover(x,it.origImg,W,H,22); }
  else if(bgMode==='image'&&bgImage){ drawCover(x,bgImage,W,H,0); }
}
function renderItem(it){
  const src=subjectOf(it); if(!src) return null;
  const sw=src.naturalWidth||src.width, sh=src.naturalHeight||src.height;
  const p=SIZES[sizeKey]||SIZES.original;
  let W,H,rect;
  if(!p.w){ W=sw;H=sh;rect={x:0,y:0,w:sw,h:sh}; } else { W=p.w;H=p.h;rect=fitRect(sw,sh,W,H,p.pad||0.08); }
  const c=el('canvas'); c.width=W;c.height=H; const x=c.getContext('2d');
  paintBg(x,W,H,it);
  if(shadow){ x.save(); x.shadowColor='rgba(0,0,0,0.34)'; x.shadowBlur=Math.round(Math.max(W,H)*0.025);
    x.shadowOffsetX=Math.round(W*0.006); x.shadowOffsetY=Math.round(H*0.02);
    x.drawImage(src,rect.x,rect.y,rect.w,rect.h); x.restore(); }
  else x.drawImage(src,rect.x,rect.y,rect.w,rect.h);
  return c;
}

// ---------- viewer ----------
async function renderShow(){
  const it=active(); if(!it||!it.cutoutImg) return;
  const c=renderItem(it); if(!c) return;
  const blob=await canvasBlob(c);
  if(displayURL) URL.revokeObjectURL(displayURL);
  displayURL=URL.createObjectURL(blob);
  const transp=(bgMode==='transparent');
  [els.afterImg,els.sbsAfter,els.resultImg].forEach(e=>{ e.src=displayURL; e.classList.toggle('checker',transp); });
}
async function showViewerFor(id){
  const it=items.find(x=>x.id===id); if(!it) return;
  els.dropZone.classList.add('hidden'); els.viewer.classList.remove('hidden');
  els.vhName.textContent=it.name;
  const processing=it.status==='processing'||it.status==='pending';
  els.progOverlay.classList.toggle('hidden',!processing);
  els.controls?.classList.toggle('dim',processing);
  if(processing) updateProgress(it);
  els.beforeImg.src=it.beforeURL; els.sbsBefore.src=it.beforeURL;
  els.downloadBtn.classList.toggle('hidden',!it.cutoutImg);
  els.editBtn.classList.toggle('hidden',!it.cutoutImg);
  setSlider(50);
  if(it.cutoutImg) await renderShow();
}

// view modes
els.seg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  [...els.seg.children].forEach(x=>x.classList.toggle('active',x===b));
  const m=b.dataset.mode;
  els.compare.classList.toggle('hidden',m!=='slider');
  els.sideBySide.classList.toggle('hidden',m!=='side');
  els.resultOnly.classList.toggle('hidden',m!=='result');});

// slider
function setSlider(p){p=Math.max(0,Math.min(100,p));els.cmpClip.style.width=p+'%';els.cmpHandle.style.left=p+'%';}
(function(){let d=false;const pct=x=>{const r=els.compare.getBoundingClientRect();return (x-r.left)/r.width*100;};
  const dn=()=>d=true,up=()=>d=false;
  els.cmpHandle.addEventListener('mousedown',dn);
  els.compare.addEventListener('mousedown',e=>{setSlider(pct(e.clientX));dn();});
  window.addEventListener('mouseup',up); window.addEventListener('mousemove',e=>{if(d)setSlider(pct(e.clientX));});
  els.cmpHandle.addEventListener('touchstart',dn,{passive:true}); window.addEventListener('touchend',up);
  window.addEventListener('touchmove',e=>{if(d&&e.touches[0])setSlider(pct(e.touches[0].clientX));},{passive:true});
})();

// ---------- background controls ----------
els.bgMode.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  bgMode=b.dataset.m; [...els.bgMode.children].forEach(x=>x.classList.toggle('active',x===b));
  if(bgMode==='image'&&!bgImage) bgFile.click();
  renderBgOptions(); renderShow(); });
function renderBgOptions(){
  const o=els.bgOptions; o.innerHTML='';
  if(bgMode==='color'){
    COLORS.forEach(c=>{ const s=el('div','swatch'+(bgColor===c?' active':'')); s.style.background=c;
      s.onclick=()=>{bgColor=c;renderBgOptions();renderShow();}; o.appendChild(s); });
    const lab=el('label','swatch swatch-custom'); lab.textContent='🎨';
    const inp=el('input'); inp.type='color'; inp.value=/^#/.test(bgColor)?bgColor:'#7c3aed';
    inp.oninput=()=>{bgColor=inp.value; [...o.querySelectorAll('.swatch')].forEach(x=>x.classList.remove('active')); lab.classList.add('active'); renderShow();};
    lab.appendChild(inp); o.appendChild(lab);
  } else if(bgMode==='gradient'){
    GRADS.forEach((g,i)=>{ const s=el('div','gswatch'+(gradIdx===i?' active':'')); s.style.background=`linear-gradient(135deg,${g[0]},${g[1]})`;
      s.onclick=()=>{gradIdx=i;renderBgOptions();renderShow();}; o.appendChild(s); });
  } else if(bgMode==='image'){
    const b=el('button','upload-btn'); b.textContent=bgImage?'✓ Change image':'⬆ Upload background image';
    b.onclick=()=>bgFile.click(); o.appendChild(b);
  }
}

// size + shadow
els.sizePreset.innerHTML=Object.entries(SIZES).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('');
els.sizePreset.addEventListener('change',e=>{sizeKey=e.target.value;renderShow();});
els.shadowTog.addEventListener('change',e=>{shadow=e.target.checked;renderShow();});

// ---------- touch-up editor ----------
let ed=null;
function openEditor(){
  const it=active(); if(!it||!it.cutoutImg) return;
  const src=subjectOf(it); const W=src.naturalWidth||src.width, H=src.naturalHeight||src.height;
  const c=els.edCanvas; c.width=W;c.height=H; const x=c.getContext('2d'); x.clearRect(0,0,W,H); x.drawImage(src,0,0);
  ed={it,x,tool:'erase',undo:[],drawing:false,W,H,last:null};
  [...els.edTool.children].forEach((b,i)=>b.classList.toggle('active',i===0));
  els.editor.classList.remove('hidden');
}
function edScale(){ const r=els.edCanvas.getBoundingClientRect(); return ed.W/r.width; }
function edPos(e){ const r=els.edCanvas.getBoundingClientRect(); const t=e.touches&&e.touches[0]; const cx=t?t.clientX:e.clientX, cy=t?t.clientY:e.clientY;
  return [ (cx-r.left)/r.width*ed.W, (cy-r.top)/r.height*ed.H ]; }
function paintAt(cx,cy){
  const r=(+els.edSize.value/2)*edScale(), x=ed.x;
  if(ed.tool==='erase'){ x.save(); x.globalCompositeOperation='destination-out';
    const g=x.createRadialGradient(cx,cy,r*0.35,cx,cy,r); g.addColorStop(0,'rgba(0,0,0,1)'); g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g; x.beginPath(); x.arc(cx,cy,r,0,7); x.fill(); x.restore(); }
  else { x.save(); x.beginPath(); x.arc(cx,cy,r,0,7); x.closePath(); x.clip();
    x.globalCompositeOperation='source-over'; x.drawImage(ed.it.origImg,0,0,ed.W,ed.H); x.restore(); }
}
function strokeTo(cx,cy){ if(ed.last){ const [lx,ly]=ed.last, dist=Math.hypot(cx-lx,cy-ly), step=Math.max(2,(+els.edSize.value*edScale())/4);
    for(let d=0; d<dist; d+=step){ const t=d/dist; paintAt(lx+(cx-lx)*t, ly+(cy-ly)*t); } }
  paintAt(cx,cy); ed.last=[cx,cy]; }
function edDown(e){ if(!ed)return; e.preventDefault(); ed.undo.push(ed.x.getImageData(0,0,ed.W,ed.H)); if(ed.undo.length>12) ed.undo.shift();
  ed.drawing=true; ed.last=null; const [cx,cy]=edPos(e); strokeTo(cx,cy); }
function edMove(e){ if(!ed||!ed.drawing)return; const [cx,cy]=edPos(e); strokeTo(cx,cy); }
function edUp(){ if(ed) ed.drawing=false, ed&&(ed.last=null); }
els.edCanvas.addEventListener('mousedown',edDown); window.addEventListener('mousemove',edMove); window.addEventListener('mouseup',edUp);
els.edCanvas.addEventListener('touchstart',edDown,{passive:false}); els.edCanvas.addEventListener('touchmove',e=>{e.preventDefault();edMove(e);},{passive:false}); window.addEventListener('touchend',edUp);
els.edTool.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!ed)return; ed.tool=b.dataset.t;
  [...els.edTool.children].forEach(x=>x.classList.toggle('active',x===b));});
els.edUndo.addEventListener('click',()=>{ if(ed&&ed.undo.length){ ed.x.putImageData(ed.undo.pop(),0,0); } });
els.edCancel.addEventListener('click',()=>{ els.editor.classList.add('hidden'); ed=null; });
els.edDone.addEventListener('click',async()=>{
  const it=ed.it; const copy=el('canvas'); copy.width=ed.W;copy.height=ed.H; copy.getContext('2d').drawImage(els.edCanvas,0,0);
  it.editCanvas=copy; els.editor.classList.add('hidden'); ed=null;
  // refresh queue thumb from edited subject
  const b=await canvasBlob(renderItemTransparent(it)); if(it.cutoutURL) URL.revokeObjectURL(it.cutoutURL); it.cutoutURL=URL.createObjectURL(b); it.cutoutImg=await loadImg(it.cutoutURL);
  renderQueue(); renderShow(); toast('Touch-ups applied ✓');
});
function renderItemTransparent(it){ const src=subjectOf(it),sw=src.naturalWidth||src.width,sh=src.naturalHeight||src.height;
  const c=el('canvas');c.width=sw;c.height=sh;c.getContext('2d').drawImage(src,0,0);return c; }
els.editBtn.addEventListener('click',openEditor);

// ---------- queue ----------
const STATUS={pending:{c:'s-pending',t:'Queued'},processing:{c:'s-processing',t:'Processing…'},
  done:{c:'s-done',t:'Background removed'},error:{c:'s-error',t:'Failed'}};
function renderQueue(){
  els.queueStat.textContent=`${items.length} image${items.length!==1?'s':''}`;
  els.queueEmpty.classList.toggle('hidden',items.length>0);
  [...els.queue.querySelectorAll('.qitem')].forEach(n=>n.remove());
  for(const it of items){ const s=STATUS[it.status];
    const st=it.status==='processing'?`${s.t} ${Math.round((it.progress||0)*100)}%`:s.t;
    const row=el('div','qitem'+(it.id===activeId?' active':''));
    row.innerHTML=`<img class="qthumb ${it.cutoutURL?'checker':''}" src="${it.cutoutURL||it.beforeURL}" alt="">
      <div class="qmeta"><div class="qname">${esc(it.name)}</div>
      <div class="qstatus"><span class="s-dot ${s.c}"></span>${st}</div></div>
      ${it.cutoutImg?'<button class="qdl" title="Download">⤓</button>':''}`;
    row.addEventListener('click',e=>{ if(e.target.classList.contains('qdl')){downloadItem(it);return;}
      activeId=it.id; renderQueue(); showViewerFor(it.id); });
    els.queue.appendChild(row); }
}
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// ---------- downloads ----------
async function downloadItem(it){ if(!it.cutoutImg)return;
  const c=renderItem(it), blob=await canvasBlob(c), url=URL.createObjectURL(blob);
  const a=el('a'); a.href=url; a.download=it.name.replace(/\.(\w+)$/,'')+(bgMode==='transparent'?'-cutout':'-bg')+'.png'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000); }
els.downloadBtn.addEventListener('click',()=>{const it=active();if(it)downloadItem(it);});
els.downloadAllBtn.addEventListener('click',async()=>{
  const done=items.filter(x=>x.cutoutImg); if(!done.length)return;
  showVeil(`Packaging ${done.length} images…`);
  try{ const files={};
    for(const it of done){ const b=await canvasBlob(renderItem(it)); const buf=new Uint8Array(await b.arrayBuffer());
      files[it.name.replace(/\.(\w+)$/,'')+(bgMode==='transparent'?'-cutout':'-bg')+'.png']=[buf,{level:0}]; }
    const zipped=zipSync(files); const url=URL.createObjectURL(new Blob([zipped],{type:'application/zip'}));
    const a=el('a'); a.href=url; a.download='cutout-studio.zip'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),5000);
    toast(`Zipped ${done.length} images ✓`);
  }catch(e){ console.error(e); toast('ZIP failed — try downloading individually.'); }
  hideVeil();
});
function updateGlobalButtons(){els.downloadAllBtn.disabled=!items.some(x=>x.cutoutImg);}

// ---------- clear ----------
els.clearBtn.addEventListener('click',()=>{
  items.forEach(it=>{URL.revokeObjectURL(it.beforeURL);it.cutoutURL&&URL.revokeObjectURL(it.cutoutURL);});
  items=[];activeId=null;renderQueue();updateGlobalButtons();
  els.viewer.classList.add('hidden');els.dropZone.classList.remove('hidden'); });

// ---------- drop / browse / paste ----------
['dragenter','dragover'].forEach(ev=>els.dropZone.addEventListener(ev,e=>{e.preventDefault();els.dropZone.classList.add('drag');}));
['dragleave','drop'].forEach(ev=>els.dropZone.addEventListener(ev,e=>{e.preventDefault();els.dropZone.classList.remove('drag');}));
els.dropZone.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>{if(!els.viewer.classList.contains('hidden')&&els.editor.classList.contains('hidden')){e.preventDefault();addFiles(e.dataTransfer.files);}});
els.browseBtn.addEventListener('click',()=>els.fileInput.click());
els.addMoreBtn.addEventListener('click',()=>els.fileInput.click());
els.fileInput.addEventListener('change',e=>{addFiles(e.target.files);e.target.value='';});
window.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])];if(f.length)addFiles(f);});

// sample
els.sampleBtn.addEventListener('click',async()=>{ try{const res=await fetch('samples/sample.jpg');const b=await res.blob();
  addFiles([new File([b],'sample.jpg',{type:b.type||'image/jpeg'})]);}catch(e){toast('Sample not found.');} });

// theme
function setTheme(t){document.documentElement.setAttribute('data-theme',t);els.themeToggle.textContent=t==='dark'?'🌙':'☀️';try{localStorage.setItem('cut-theme',t);}catch{}}
els.themeToggle.addEventListener('click',()=>setTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark'));
try{setTheme(localStorage.getItem('cut-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));}catch{setTheme('dark');}

preload(CONFIG).catch(()=>{});
renderQueue();
console.log('%cCutout Studio Pro ready','color:#10b981;font-weight:bold');
