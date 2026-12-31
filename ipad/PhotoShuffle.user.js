// ==UserScript==
// @name         Photo Shuffle for Google Photos
// @version      2.0.0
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
  const start = add(root,'button','▶ ランダム再生 V2',fixed+button+'right:16px;bottom:calc(20px + env(safe-area-inset-bottom));background:#126451;box-shadow:0 2px 14px #0005');
  const panel = add(root,'div','',fixed+'inset:0;background:#08090b;display:none;touch-action:manipulation;overscroll-behavior:none');
  const display = add(panel,'div','','position:absolute;inset:0;pointer-events:none');
  const info = add(panel,'div','','position:absolute;top:10%;left:8%;width:84%;text-align:center;line-height:1.7;background:#000b;border-radius:12px;white-space:pre-line');
  const bar = add(panel,'div','','position:absolute;bottom:calc(18px + env(safe-area-inset-bottom));left:0;right:0;display:flex;justify-content:center;gap:8px;flex-wrap:wrap');
  const next = add(bar,'button','次へ',button);
  const speed = add(bar,'button','10秒',button);
  const full = add(bar,'button','全画面',button);
  const quality = add(panel,'div','','position:absolute;top:16px;right:16px;background:#000a;padding:6px 12px;border-radius:10px;font:14px system-ui;pointer-events:none');
  const stop = add(bar,'button','終了',button);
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
    if(!first) nodes.push(...document.querySelectorAll('main,div[role="main"],div'));
    for(const p of nodes) {
      const n=p.scrollHeight-p.clientHeight;
      if(n>range && p.clientWidth>innerWidth*.45 && p.clientHeight>innerHeight*.35 && /auto|scroll|overlay/.test(getComputedStyle(p).overflowY)) {
        best=p; range=n;
      }
    }
    return best;
  }
  function candidates() {
    const found=new Map();
    function read(el,key) {
      const r=el.getBoundingClientRect();
      if(r.width<45||r.height<45||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth) return;
      const src=el.currentSrc || el.src || getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')]+)/)?.[1];
      if(!src || !/^https:\/\/lh[\w-]*\.googleusercontent\.com\//i.test(src)) return;
      const id=key||src.split('=')[0];
      if(!found.has(id)) found.set(id,{src,id});
    }
    const tiles=links();
    for(const a of tiles) {
      read(a,a.pathname);
      for(const el of a.querySelectorAll('img,div,span')) read(el,a.pathname);
    }
    if(!found.size) for(const el of scroller.querySelectorAll('img,[style*="googleusercontent.com"]')) {
      if(!el.closest('header,nav,[role="banner"],[role="dialog"],button')) read(el,el.closest('a')?.pathname);
    }
    return [...found.values()];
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
      notice='全画面にできません。Safariを単独で開いて再試行してください。';
    }
    if(active)controls();
  }
  full.onclick=()=>{if(fullscreen())leaveFull();else enterFull()};
  for(const ev of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(ev,updateFull);
  function versions(src){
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
    if(!display.firstChild) info.textContent='写真を探しています…';
    for(let attempt=0;attempt<4 && t===token;attempt++) {
      scroller=scrollBox();
      const span=scroller.scrollHeight-scroller.clientHeight;
      if(span>0) scroller.scrollTop=Math.random()*span;
      let list=[];
      for(let i=0;i<6 && t===token;i++) {
        await wait(i===0?850:380);
        if(t!==token)return;
        list=candidates();
        if(list.length) break;
      }
      if(!list.length)continue;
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
    info.textContent='高画質の写真を取得できませんでした。\n'+(diagnostic?'最後に取得したサイズ '+diagnostic:'一覧のリンク '+links().length+' 件')+'\n'+(retryCount<3?'10秒後に再試行します。':'「次へ」で再試行できます。');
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
    origin={node:scroller,y:scroller.scrollTop};
    start.hidden=true;panel.style.display='block';diagnostic='';retryCount=0;notice='';enterFull();controls();keepAwake();step();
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
    if(active&&location.pathname!==lastPath)end();
    start.hidden=active||!home();
  }
  sync();setInterval(sync,1000);
})();
