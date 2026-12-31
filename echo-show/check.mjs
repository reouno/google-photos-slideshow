import test from 'node:test';
import assert from 'node:assert/strict';
import {timeline,variants,photoURL} from './extension/urls.js';
import {scan} from './extension/scan.js';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {lanAddress,needsPhoto,makeServer,encode} from './frame.mjs';
import {Script} from 'node:vm';
const ff=process.env.FFMPEG||'ffmpeg';
test('player and timeline parsing',async()=>{
  new Script(readFileSync(new URL('player.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]);
  assert(timeline('https://photos.google.com/u/0/'));
  assert(!timeline('https://photos.google.com/u/0/photo/private'));
  assert(!timeline('https://accounts.google.com/'));
  assert(!photoURL('https://lh3.googleusercontent.com.example.org/x'));
  assert(!photoURL('https://lh3.googleusercontent.com/a/avatar'));
  const img='https://lh3.googleusercontent.com/item=w100-h140-k-no-gm?authuser=1';
  assert.equal(variants(img)[0],'https://lh3.googleusercontent.com/item=w1600-h1600-no-gm?authuser=1');
  const box={scrollHeight:5000,clientHeight:500};
  const tile={getBoundingClientRect:()=>({width:120,height:120,right:120,bottom:120,top:0,left:0}),closest:()=>null,getAttribute:()=>null};
  Object.assign(globalThis,{location:new URL('https://photos.google.com/u/0/'),innerHeight:720,innerWidth:1280,
    document:{scrollingElement:box,querySelectorAll:q=>q.startsWith('img')?[tile]:[]},getComputedStyle:()=>({backgroundImage:'url("'+img+'")'})});
  assert.deepEqual((await scan(.6)).urls,[img]);assert.equal(box.scrollTop,2700);
});
test('real FFmpeg + HTTP, auth, range and two 10-second clips',async t=>{
  const clips=[];
  for(const color of ['red','blue']){
    const png=execFileSync(ff,['-loglevel','error','-f','lavfi','-i','color=c='+color+':s=600x800','-frames:v','1','-f','image2pipe','-c:v','png','pipe:1']);
    const data=await encode(png,ff);
    assert.equal(data.subarray(data.indexOf('avcC')+5,data.indexOf('avcC')+8).toString('hex'),'42c01f');
    const frames=execFileSync(ff,['-v','error','-i','pipe:0','-f','framemd5','pipe:1'],{input:data,encoding:'utf8'});
    assert.equal(frames.split('\n').filter(x=>x.startsWith('0,')).length,20);
    assert.match(frames,/1\/2/);clips.push({data});
  }
  const port=19000+Math.floor(Math.random()*8000);
  const server=makeServer('127.0.0.1',port,'123456',clips,()=>{});
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok));
  t.after(()=>{server.close();server.closeAllConnections()});
  const get=(p,o={})=>fetch('http://127.0.0.1:'+port+p,o);
  assert.equal((await get('/slide.mp4?i=1')).status,401);
  assert.equal((await get('/pair',{method:'POST',body:'222222'})).status,403);
  const auth=await get('/pair',{method:'POST',body:'123456'});
  assert.equal(auth.status,200);
  const cookie=auth.headers.get('set-cookie').split(';')[0];
  assert.equal((await get('/pair',{method:'POST',body:'123456'})).status,409);
  const headers={cookie};
  assert.equal((await get('/frame.mjs',{headers})).status,404);
  const r=await get('/slide.mp4?i=1',{headers:{cookie,Range:'bytes=0-99'}});
  assert.equal(r.status,206);
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),clips[0].data.subarray(0,100));
  for(let i=0;i<2;i++)assert.deepEqual(Buffer.from(await (await get('/slide.mp4?i='+(i+1),{headers})).arrayBuffer()),clips[i].data);
});
test('simulated Silk clock: continuous sequence for two hours with bounded buffer',async()=>{
  const source=readFileSync(new URL('player.html',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0];
  let first=0,last=0,tick,requests=0;
  const el={v:{currentTime:0,play:()=>Promise.resolve(),requestFullscreen:()=>Promise.resolve()}};
  const buffer={
    buffered:{get length(){return last?1:0},start(){return first},end(){return last}},
    addEventListener(){},remove(a,b){first=b},appendBuffer(){last+=10;requests++}
  };
  class FakeMedia {
    static isTypeSupported(){return true}
    readyState='open';
    addSourceBuffer(){return buffer}
    addEventListener(name,cb){queueMicrotask(cb)}
  }
  const env={window:{MediaSource:FakeMedia},MediaSource:FakeMedia,document:{getElementById:id=>el[id]??={}},
    fetch:async()=>({text:async()=>'4',ok:true,arrayBuffer:async()=>new ArrayBuffer(10)}),
    URL:{createObjectURL:()=>''},AbortController,setTimeout:()=>0,clearTimeout(){},
    setInterval:cb=>{tick=cb;return 1},clearInterval(){},queueMicrotask};
  new Script(source).runInNewContext(env);
  await new Promise(resolve=>setImmediate(resolve));
  el.play.onclick();
  await new Promise(resolve=>setImmediate(resolve));
  for(let i=0;i<4800;i++){
    await tick();
    el.v.currentTime+=1.5;
    assert(last>el.v.currentTime);
    assert(last-first<=100);
  }
  assert.equal(buffer.mode,'sequence');assert(requests>=720);
});
import {bridge} from './source.mjs';
test('extension loopback bridge rejects bad keys and accepts JPEG for transcoding',async t=>{
  const port=30000+Math.floor(Math.random()*6000);
  const b=bridge(()=>true,'test',port);
  await new Promise((ok,fail)=>b.server.once('error',fail).listen(port,'127.0.0.1',ok));
  t.after(()=>{b.server.close();b.server.closeAllConnections()});
  const url='http://127.0.0.1:'+port;
  const headers={'X-Echo-Key':'test','Content-Type':'image/jpeg',Origin:'chrome-extension://'+'a'.repeat(32)};
  assert.equal((await fetch(url+'/status')).status,403);
  assert.equal((await fetch(url+'/status',{headers:{...headers,Origin:'https://example.com'}})).status,403);
  const {session,need}=await (await fetch(url+'/status',{headers})).json();assert(need);
  const post=body=>fetch(url+'/photo/'+session,{method:'POST',headers,body});
  assert.equal((await post('not an image')).status,415);
  const jpeg=execFileSync(ff,['-v','error','-f','lavfi','-i','testsrc2=size=800x480','-frames:v','1','-c:v','mjpeg','-f','image2pipe','pipe:1']);
  assert.equal((await post(jpeg)).status,200);
  assert.equal((await post(jpeg)).status,409);
  const video=await encode(b.take(),ff);
  assert(video.includes('moof'));assert.equal(b.take(),null);
});

test('delayed setup, initial buffer, idle cutoff and viewer return',()=>{
 const now=600000;
 assert.equal(needsPhoto([],null,now),true);
 assert.equal(needsPhoto([{}, {}, {}, {}],null,now),false);
 assert.equal(needsPhoto([{id:1}, {}, {}, {}],now,now),true);
 assert.equal(needsPhoto([],now-90001,now),false);
 assert.equal(needsPhoto([],now,now),true);
});

test('bind only to an unambiguous or explicitly chosen private interface',()=>{
  const net={en0:[{family:'IPv4',address:'192.168.1.2'},{family:'IPv4',address:'203.0.113.5'}]};
  assert.equal(lanAddress(net),'192.168.1.2');
  assert.throws(()=>lanAddress(net,'0.0.0.0'));
  assert.throws(()=>lanAddress({}));
  net.en1=[{family:'IPv4',address:'10.0.0.2'}];
  assert.throws(()=>lanAddress(net),/FRAME_IP/);
  assert.equal(lanAddress(net,'10.0.0.2'),'10.0.0.2');
});
