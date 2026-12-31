import {scan} from './scan.js';
import {timeline,variants} from './urls.js';
const root='http://127.0.0.1:18081/';
const state=chrome.storage.session;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let busy=false,seen=new Set(),key;
async function badge(text,title,color='#116451'){
 await chrome.action.setBadgeBackgroundColor({color});
 await chrome.action.setBadgeText({text});
 await chrome.action.setTitle({title:'Echo Frame ｜ '+title});
}
async function local(path,body){
 key ||= (await (await fetch(chrome.runtime.getURL('key.txt'),{cache:'no-store'})).text()).trim();
 if(!/^[0-9a-f]{64}$/.test(key))throw Error('配信プログラムを起動してください');
 const r=await fetch(root+path,{method:body?'POST':'GET',body,credentials:'omit',redirect:'error',
   cache:'no-store',headers:{'X-Echo-Key':key},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Macの配信プログラムを確認してください');
 return r.json();
}
async function stop(message){
 await state.remove('source');await chrome.alarms.clear('watch');seen.clear();
 await badge('',message||'停止中');
}
chrome.action.onClicked.addListener(async tab=>{
 const {source}=await state.get('source');
 if(source){await stop();return}
 if(!timeline(tab.url)){await badge('一覧','Google フォトの写真一覧を開いてください','#aa5300');return}
 try{
   const {session}=await local('status');
   await state.set({source:{tab:tab.id,url:tab.url,session,nonce:crypto.randomUUID(),refreshed:Date.now()}});
   await chrome.alarms.create('watch',{periodInMinutes:1});
   await badge('ON','写真を探しています。再度クリックで停止');pump();
 }catch{await badge('MAC','Macで先に起動し、ローカルネットワーク接続を確認してください','#aa5300')}
});
chrome.tabs.onRemoved.addListener(async id=>{if((await state.get('source')).source?.tab===id)await stop()});
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='watch')pump()});
async function current(s){
 if((await state.get('source')).source?.nonce!==s.nonce)return false;
 const tab=await chrome.tabs.get(s.tab);
 return tab.url===s.url && timeline(tab.url);
}
async function picture(url){
 for(const src of variants(url)){
  let bmp;
  try{
   const r=await fetch(src,{credentials:'include',redirect:'error',signal:AbortSignal.timeout(7000)});
   if(!r.ok||!r.headers.get('Content-Type')?.startsWith('image/'))continue;
   const blob=await r.blob();if(blob.size>12582912)continue;
   bmp=await createImageBitmap(blob);
   const w=bmp.width,h=bmp.height;
   if(Math.max(w,h)<800||Math.min(w,h)<300)continue;
   const scale=Math.min(1,1600/Math.max(w,h));
   const canvas=new OffscreenCanvas(Math.round(w*scale),Math.round(h*scale));
   canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);
   return await canvas.convertToBlob({type:'image/jpeg',quality:0.94});
  }catch{}finally{bmp?.close()}
 }
}
async function pump(){
 if(busy)return;
 busy=true;
 try{
  while(true){
   const {source:s}=await state.get('source');if(!s)return;
   let phase='MAC';
   try{
    if(!await current(s)){await stop('写真一覧で再開してください');return}
    const status=await local('status');
    if(status.session!==s.session){await stop('Macを再起動したので再度クリックしてください');return}
    if(!status.need){await sleep(3500);continue}
    phase='一覧';
    if(Date.now()-s.refreshed>900000){
      await state.set({source:{...s,refreshed:Date.now()}});
      await chrome.tabs.reload(s.tab);await sleep(5000);continue;
    }
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:s.tab},func:scan,args:[Math.random()]});
    const options=(result?.urls||[]).filter(x=>variants(x).length);
    if(!options.length)throw Error();
    phase='画像';
    const fresh=options.filter(x=>!seen.has(x.split('=')[0]));
    const list=fresh.length?fresh:options;
    let image,id;
    for(let i=0;i<2&&list.length;i++){
     const [url]=list.splice(Math.floor(Math.random()*list.length),1);
     image=await picture(url);id=url.split('=')[0];if(image)break;
    }
    if(!image)throw Error();
    if(!await current(s))continue;
    phase='MAC';
    await local('photo/'+s.session,image);
    seen.add(id);if(seen.size>120)seen.delete(seen.values().next().value);
    await badge('ON','配信中。クリックで写真の追加を停止');
   }catch{
    if(!(await state.get('source')).source)return;
    await badge(phase,'再試行中：'+phase+' を確認してください','#aa5300');
    await sleep(5000);
   }
  }
 }finally{busy=false}
}
