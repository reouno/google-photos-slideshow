// Runs only inside the dedicated Google Photos timeline. No account or cookie export.
export async function scan(fraction){
  if(location.origin!=='https://photos.google.com'||!/^\/(?:u\/\d+\/?)?(?:photos\/?)?$/.test(location.pathname))return {};
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  let box=document.scrollingElement,span=box.scrollHeight-box.clientHeight;
  for(const el of document.querySelectorAll('main,div,section,[role="main"]')){
    const distance=el.scrollHeight-el.clientHeight;
    if(distance>span && el.clientWidth>innerWidth*.4 && el.clientHeight>innerHeight*.25 &&
      /auto|scroll|overlay/.test(getComputedStyle(el).overflowY)){box=el;span=distance}
  }
  const start=performance.now();
  box.scrollTop=span*fraction;
  const urls=new Set();
  function remember(src){
    if(!src||typeof src!=='string'||src.length>8192)return;
    try{
      const u=new URL(src,location.href);
      if(u.protocol!=='https:'||!(/(^|\.)(googleusercontent\.com|usercontent\.google\.com)$/.test(u.hostname)||
        /^lh[\w-]*\.google\.com$/.test(u.hostname)||(u.hostname===location.hostname&&/=[whs]\d+/.test(u.pathname))))return;
      if(!/^\/(a|a-|ogw|profile|avatar)\//.test(u.pathname))urls.add(u.href);
    }catch{}
  }
  for(let i=0;i<8;i++){
    await wait(i?450:1200);
    for(const el of document.querySelectorAll('img,div,span,a,button,video,image,[role="img"]')){
      const r=el.getBoundingClientRect();
      if(r.width<52||r.height<52||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
      if(el.closest('header,nav,[role="banner"],[role="navigation"],[role="dialog"]'))continue;
      for(const src of [el.currentSrc,el.src,el.poster,el.getAttribute('data-src'),el.getAttribute('data-original')])remember(src);
      const bg=getComputedStyle(el).backgroundImage;
      for(const m of bg.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi))remember(m[1]||m[2]||m[3]);
    }
    if(urls.size)break;
    for(const e of performance.getEntriesByType('resource').slice(-200)){
      if(fraction&&e.startTime<start)continue;
      const size=e.name.match(/=[whs](\d+)/);
      if(size&&+size[1]>=90&&+size[1]<=1800)remember(e.name);
    }
    if(urls.size)break;
  }
  return {urls:[...urls].slice(0,100),span};
}
