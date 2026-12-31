// ==UserScript==
// @name         Photo Shuffle for Google Photos
// @version      2.3.0
// @description  Google フォトの一覧から写真をランダム表示（試用版）
// @match        https://photos.google.com/*
// @run-at       document-idle
// @inject-into  content
// @grant        none
// ==/UserScript==
(() => {
  'use strict';
  if (top !== self || document.getElementById('photo-shuffle-ipad')) return;
  const home = () => /^\/(?:u\/\d+\/?)?(?:photos\/?)?$/.test(location.pathname);
  const host = document.createElement('div');
  host.id = 'photo-shuffle-ipad';
  document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  function add(parent, tag, label, css) {
    const e = document.createElement(tag);
    e.textContent = label;
    e.style.cssText = css;
    parent.append(e);
    return e;
  }
  const fixed = 'position:fixed;z-index:2147483647;font:16px system-ui;color:white;';
  const button = 'border:0;border-radius:30px;background:#293541;color:white;font:600 16px system-ui;padding:12px 18px;cursor:pointer;';
  const start = add(root,'button','▶ ランダム再生 V2.3',fixed+button+'right:16px;bottom:calc(20px + env(safe-area-inset-bottom));background:#126451;box-shadow:0 2px 14px #0005');
  const panel = add(root,'div','',fixed+'inset:0;background:#08090b;display:none;touch-action:manipulation;overscroll-behavior:none');
  const display = add(panel,'div','','position:absolute;inset:0;pointer-events:none');
  const info = add(panel,'div','','position:absolute;top:10%;left:8%;width:84%;text-align:center;line-height:1.7;background:#000b;border-radius:12px;white-space:pre-line');
  const bar = add(panel,'div','','position:absolute;bottom:calc(18px + env(safe-area-inset-bottom));left:0;right:0;display:flex;justify-content:center;gap:8px;flex-wrap:wrap');
  const next = add(bar,'button','次へ',button);
  const speed = add(bar,'button','10秒',button);
  const full = add(bar,'button','全画面',button);
  const quality = add(panel,'div','','position:absolute;top:16px;right:16px;background:#000a;padding:6px 12px;border-radius:10px;font:14px system-ui;pointer-events:none');
  const stop = add(bar,'button','終了',button);
  // Enlarge controls on a phone in desktop mode. Keep touch events inside the player.
  const scale=Math.min(2.6,Math.max(1,innerWidth/Math.max(320,screen.width)));
  for(const b of [start,next,speed,full,stop]){
    b.type='button';
    b.style.fontSize=16*scale+'px';
    b.style.padding=12*scale+'px '+16*scale+'px';
    b.style.touchAction='manipulation';
  }
  info.style.fontSize=quality.style.fontSize=15*scale+'px';
  start.style.bottom='8vh';
  start.style.right='5vw';
  for(const ev of ['pointerdown','pointerup','touchstart','touchend','mousedown','mouseup','click','dblclick']){
    root.addEventListener(ev,e=>e.stopPropagation());
  }
  const wait = ms => new Promise(r=>setTimeout(r,ms));
  const pick = a => a[Math.floor(Math.random()*a.length)];
  let active=false, token=0, scroller, origin, timer, hide, wake, delay=10, lastPath;
  const recent=[];
  const links = () => [...document.querySelectorAll('a[href*="/photo/"]')].filter(a=>a.origin===location.origin && /^\/(?:u\/\d+\/)?photo\/[^/]+/.test(a.pathname));
  function scrollBox() {
    let best=document.scrollingElement, range=best.scrollHeight-best.clientHeight;
    const first=links()[0];
    const nodes=[];
    for(let p=first?.parentElement;p;p=p.parentElement) nodes.push(p);
    if(!first) nodes.push(...document.querySelectorAll('main,div,section,[role="main"]'));
    for(const p of nodes) {
      const n=p.scrollHeight-p.clientHeight;
      if(n>range && p.clientWidth>innerWidth*.45 && p.clientHeight>innerHeight*.35 && /auto|scroll|overlay/.test(getComputedStyle(p).overflowY)) {
        best=p; range=n;
      }
    }
    return best;
  }
  // Read visible tiles even when the mobile layout has no photo anchors.
  let seed=[], stats={}, started=0;
  // Keep only timeline thumbnails in memory. Never export URLs or photo IDs.
  const cache=new Map();
  let route=location.pathname;
  const groups=new Map();
  function count(label){groups.set(label,(groups.get(label)||0)+1)}
  function normalize(raw,report=false){
    if(typeof raw!=='string'||!raw)return null;
    const mark=k=>{if(report)count(k)};
    try {
      raw=raw.trim().replace(/&amp;/g,'&');
      if(/^blob:https:\/\/photos\.google\.com\//.test(raw) || /^data:image\/(?:png|jpe?g|webp|avif);base64,/i.test(raw)){
        mark(raw.startsWith('blob:')?'blob':'data');
        return {src:raw,id:raw.slice(-160),local:true};
      }
      if(raw.startsWith('data:')){mark('装飾');return null}
      const u=new URL(raw,'https://photos.google.com/');
      if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
      const host=u.hostname;
      const known=/(^|\.)(googleusercontent\.com|usercontent\.google\.com)$/.test(host)||
        /^lh[\w-]*\.google\.com$/.test(host);
      const same=host==='photos.google.com' && /=[whs]\d+/.test(u.pathname);
      if(!known&&!same){mark(host==='photos.google.com'?'同一サイト':'別形式');return null}
      if(/^\/(a|a-|ogw|profile|avatar)\//.test(u.pathname)){mark('アイコン');return null}
      mark('URL');
      return {id:host+u.pathname.replace(/=[^/=]+$/,''),src:u.href};
    }catch{mark('解析エラー');return null}
  }
  function remember(entries){
    if(!home()||route!==location.pathname)return;
    for(const e of entries){
      if(!['img','css','image','fetch','xmlhttprequest','other'].includes(e.initiatorType))continue;
      const size=e.name.match(/=[whs](\d+)/);
      if(!size||+size[1]<70||+size[1]>2000)continue;
      const item=normalize(e.name);
      if(!item||item.local)continue;
      cache.delete(item.id);cache.set(item.id,item);
      if(cache.size>350)cache.delete(cache.keys().next().value);
    }
  }
  try{
    remember(performance.getEntriesByType('resource'));
    const observer=new PerformanceObserver(list=>remember(list.getEntries()));
    observer.observe({type:'resource',buffered:true});
  }catch{}
  function candidates(){
    groups.clear();
    const found=new Map(),local=new Map();
    let imgs=0,backgrounds=0;
    for(const el of document.querySelectorAll('img,div,span,a,button,video,image,[role="img"]')){
      const r=el.getBoundingClientRect();
      if(r.width<42||r.height<42||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)continue;
      if(el.closest('header,nav,[role="banner"],[role="navigation"],[role="dialog"]'))continue;
      if(el.localName==='img')imgs++;
      const sources=[el.currentSrc,el.src,el.poster,el.getAttribute('data-src'),el.getAttribute('data-url'),el.getAttribute('data-original')];
      if(el.localName==='image')sources.push(el.getAttribute('href'));
      const bg=getComputedStyle(el).backgroundImage||'';
      if(bg.includes('url(')){
        backgrounds++;
        const re=/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi;
        let m,matched=false;
        while((m=re.exec(bg))){
          matched=true;
          sources.push((m[1]||m[2]||m[3]||'').replace(/\\([()'" ])/g,'$1'));
        }
        if(!matched)count('CSS');
      }
      for(const attr of Array.from(el.attributes||[])){
        if(attr.name.startsWith('data-') && /^(https:)?\/\//.test(attr.value))sources.push(attr.value);
      }
      for(const raw of sources){
        const item=normalize(raw,true);
        if(!item)continue;
        if(item.local)local.set(item.id,item);
        else {found.set(item.id,item);break}
      }
    }
    if(!found.size){
      try{remember(performance.getEntriesByType('resource').filter(e=>e.startTime>=started))}catch{}
      for(const [id,item] of cache)found.set(id,item);
    }
    const list=found.size?[...found.values()]:[...local.values()];
    stats={imgs,backgrounds,network:cache.size,count:list.length,
      types:[...groups].map(([k,v])=>k+' '+v).join(' / ')||'検出なし'};
    return list;
  }
  async function load(src) {
    const img=new Image();
    img.style.cssText='display:block;width:100%;height:100%;object-fit:contain';
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>finish(null),6000);
      function finish(v){clearTimeout(timeout);img.onload=img.onerror=null;resolve(v)}
      img.onload=()=>finish(img);
      img.onerror=()=>finish(null);
      img.src=src;
    });
  }
  let diagnostic='', retryCount=0, notice='';
  const fullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;
  function updateFull(){
    full.textContent=fullscreen()?'全画面解除':'全画面';
  }
  function leaveFull(){
    const fn=document.exitFullscreen||document.webkitExitFullscreen;
    if(fullscreen() && fn) Promise.resolve(fn.call(document)).catch(()=>{});
  }
  async function enterFull(){
    try {
      const fn=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
      if(!fn) throw Error();
      await fn.call(document.documentElement);
      notice='';
      if(!active)leaveFull();
    } catch {
      notice='全画面にできません。ブラウザの設定を確認してください。';
    }
    if(active)controls();
  }
  full.onclick=()=>{if(fullscreen())leaveFull();else enterFull()};
  for(const ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,updateFull);
  function versions(src){
    if(/^(blob:|data:)/.test(src))return [src];
    const url=new URL(src);
    const m=url.pathname.match(/=([^/=]*)$/);
    const flags=m?m[1].split('-'):[];
    const sized=flags.some(x=>/^[whs]\d+$/.test(x));
    const base=sized?url.pathname.slice(0,m.index):url.pathname;
    const options=flags.filter(x=>!/^([whs]\d+|c|p|k|nu|d|q\d+)$/.test(x));
    const out=new Set();
    function variant(params){
      url.pathname=base+'='+params;
      out.add(url.href);
    }
    if(sized)variant(['w3072','h3072',...options].join('-'));
    variant('w3072-h3072-no-gm');
    variant('s2560');
    out.add(src);
    return [...out];
  }
  async function sharp(src,t){
    for(const candidate of versions(src)){
      const img=await load(candidate);
      if(t!==token)return null;
      if(!img)continue;
      const w=img.naturalWidth,h=img.naturalHeight;
      diagnostic=w+' × '+h+' px';
      if(Math.max(w,h)>=1280 && Math.min(w,h)>=540)return img;
    }
    return null;
  }
  function controls() {
    updateFull();
    quality.style.display='block';
    quality.textContent=notice||display.firstChild?.alt||'高画質で読み込み中…';

    bar.style.display='flex';
    clearTimeout(hide);
    if(display.firstChild) hide=setTimeout(()=>{bar.style.display='none';quality.style.display='none'},4000);
  }
  async function step() {
    clearTimeout(timer);
    const t=++token;diagnostic='';info.textContent='';
    if(!display.firstChild) info.textContent='V2.3　写真を探しています…';
    for(let attempt=0;attempt<4 && t===token;attempt++) {
      scroller=scrollBox();
      const span=scroller.scrollHeight-scroller.clientHeight;
      const initial=seed.length>0;
      if(!initial && span>0) scroller.scrollTop=Math.random()*span;
      let list=[];
      for(let i=0;i<6 && t===token;i++) {
        if(initial){list=seed;seed=[];break}
        await wait(i===0?1100:480);
        if(t!==token)return;
        list=candidates();
        if(list.length && (!list[0].local || i>=2)) break;
      }
      if(!list.length)continue;
      if(list.length===1 && recent.at(-1)===list[0].id && span>0)continue;
      const fresh=list.filter(x=>!recent.includes(x.id));
      const other=list.filter(x=>x.id!==recent.at(-1));
      const item=pick(fresh.length?fresh:other.length?other:list);
      const img=await sharp(item.src,t);
      if(t!==token)return;
      if(!img)continue;
      img.alt=diagnostic;
      retryCount=0;
      recent.push(item.id);
      if(recent.length>60)recent.shift();
      const first=!display.firstChild;
      display.replaceChildren(img);
      info.textContent='';
      if(first || bar.style.display!=='none') controls();
      timer=setTimeout(step,delay*1000);
      return;
    }
    if(t!==token)return;
    retryCount++;
    quality.style.display='none';
    info.textContent=(diagnostic?'解像度不足 '+diagnostic:stats.count?'候補画像の読み込みに失敗':'写真の候補が見つかりません')+
      '\nV2.3 ｜ 画像 '+stats.imgs+' ｜ 背景 '+stats.backgrounds+' ｜ 通信 '+stats.network+' ｜ 候補 '+stats.count+
      '\n'+stats.types+'\nスクロール '+Math.round(scroller.scrollHeight-scroller.clientHeight)+' px ｜ '+(retryCount<3?'10秒後に再試行':'「次へ」で再試行');
    if(retryCount<3)timer=setTimeout(step,10000);
    clearTimeout(hide);bar.style.display='flex';
  }
  async function keepAwake(){
    try{
      if(active && !document.hidden && navigator.wakeLock && (!wake||wake.released)){
        const lock=await navigator.wakeLock.request('screen');
        if(active)wake=lock;else lock.release();
      }
    }catch{}
  }
  function end(){
    if(!active)return;
    active=false;leaveFull();token++;clearTimeout(timer);clearTimeout(hide);
    panel.style.display='none';display.replaceChildren();info.textContent='';
    if(lastPath===location.pathname)origin.node.scrollTop=origin.y;
    wake?.release().catch(()=>{});wake=null;
    start.hidden=!home();
  }
  start.onclick=()=>{
    if(!home()||active)return;
    active=true;lastPath=location.pathname;scroller=scrollBox();
    started=performance.now();
    seed=candidates();if(seed[0]?.local)seed=[];
    origin={node:scroller,y:scroller.scrollTop};
    start.hidden=true;panel.style.display='block';diagnostic='';retryCount=0;notice='';controls();keepAwake();step();
  };
  next.onclick=()=>{retryCount=0;controls();step()};
  speed.onclick=()=>{
    delay=({5:10,10:20,20:30,30:5})[delay];
    speed.textContent=delay+'秒';controls();
  };
  stop.onclick=end;
  panel.onclick=e=>{if(e.target===panel||e.target===info)controls()};
  document.addEventListener('visibilitychange',keepAwake);
  document.addEventListener('keydown',e=>{if(active&&e.key==='Escape')end()});
  window.addEventListener('pagehide',end);
  function sync(){
    if(route!==location.pathname){route=location.pathname;cache.clear();seed=[];recent.length=0}
    if(active&&location.pathname!==lastPath)end();
    start.hidden=active||!home();
  }
  sync();setInterval(sync,1000);
})();
