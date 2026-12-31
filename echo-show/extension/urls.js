export function timeline(url){
  try{
    const u=new URL(url);
    return u.origin==='https://photos.google.com'&&/^\/(?:u\/\d+\/?)?(?:photos\/?)?$/.test(u.pathname);
  }catch{return false}
}
export function photoURL(url){
  try{
    const u=new URL(url);
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
      (/^(?:[\w-]+\.)*(?:googleusercontent\.com|usercontent\.google\.com)$/.test(u.hostname)||
      /^lh[\w-]*\.google\.com$/.test(u.hostname)||
      (u.hostname==='photos.google.com'&&/=[whs]\d+/.test(u.pathname)))&&
      !/^\/(a|a-|ogw|profile|avatar)\//.test(u.pathname);
  }catch{return false}
}
export function variants(url){
  if(!photoURL(url))return [];
  const u=new URL(url);
  const match=u.pathname.match(/=([^/=]*)$/);
  const flags=match?match[1].split('-'):[];
  const sized=flags.some(s=>/^[whs]\d+$/.test(s));
  const base=sized?u.pathname.slice(0,match.index):u.pathname;
  const keep=flags.filter(s=>!/^([whs]\d+|c|p|k|nu|d|q\d+|rw|rj|ra)$/.test(s));
  const forms=[['w1600','h1600',...keep].join('-'),'w1600-h1600-no-gm','s1600'];
  return [...new Set(forms.map(s=>{u.pathname=base+'='+s;return u.href}).concat(url))];
}
