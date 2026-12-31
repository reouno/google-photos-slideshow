import http from 'node:http';
import os from 'node:os';
import {randomInt,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync,spawn} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {localSource} from './source.mjs';
const player=readFileSync(new URL('player.html',import.meta.url));
export function encode(image,bin='ffmpeg'){
  return new Promise((resolve,reject)=>{
    const ff=spawn(bin,['-hide_banner','-loglevel','error','-nostdin','-threads','2','-protocol_whitelist','pipe',
      '-i','pipe:0','-an','-sn','-dn','-map_metadata','-1','-vf',
      'scale=800:480:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad=800:480:(ow-iw)/2:(oh-ih)/2:black,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=11,fps=2,trim=end_frame=20,setpts=N/(2*TB)',
      '-c:v','libx264','-threads','2','-preset','veryfast','-profile:v','baseline','-level:v','3.1','-crf','16',
      '-g','20','-bf','0','-video_track_timescale','90000','-movflags','+empty_moov+frag_keyframe+default_base_moof',
      '-f','mp4','pipe:1'],{timeout:20000,killSignal:'SIGKILL'});
    const chunks=[];
    ff.stdin.on('error',()=>{});ff.stdin.end(image);
    ff.stdout.on('data',b=>chunks.push(b));ff.stderr.resume();
    ff.on('error',reject);
    ff.on('close',code=>{
      const buf=Buffer.concat(chunks);
      if(code||!buf.includes('moof')||!buf.includes('mdat'))return reject(Error('FFmpeg: 写真の動画変換に失敗'));
      resolve(buf);
    });
  });
}
// Before the first viewer, fill only the initial buffer even if setup took minutes.
export function needsPhoto(clips,last,now=Date.now()){
  return clips.filter(c=>!c.id).length<4 && (last===null || now-last<=90000);
}
export function makeServer(ip,port,pin,clips,onView){
  let owner='',secret='',attempts=0,windowStart=0;
  const server=http.createServer(async(req,res)=>{
    const remote=req.socket.remoteAddress;
    const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'"};
    function send(status,body='',type='text/plain; charset=utf-8',extra={}){
      res.writeHead(status,{...headers,'Content-Type':type,...extra});
      res.end(body);
    }
    if(req.headers.host!==ip+':'+port)return send(403);
    let u;
    try{u=new URL(req.url,'http://'+ip+':'+port)}catch{return send(400)}
    const paired=secret!==''&&remote===owner&&(req.headers.cookie||'').split(/; */).includes('ef='+secret);
    if(req.method==='POST'&&u.pathname==='/pair'){
      if(req.headers.origin&&req.headers.origin!=='http://'+ip+':'+port)return send(403);
      if(secret)return send(409);
      if(Date.now()-windowStart>60000){windowStart=Date.now();attempts=0}
      if(++attempts>6)return send(429);
      let body='';
      for await(const b of req){body+=b;if(body.length>32)return send(400)}
      if(body!==pin||secret)return send(403);
      owner=remote;secret=randomBytes(32).toString('hex');
      console.log('接続しました。再生端末は1台に限定しています。');
      return send(200,'ok','text/plain',{'Set-Cookie':'ef='+secret+'; HttpOnly; SameSite=Strict; Path=/'});
    }
    if(!['GET','HEAD'].includes(req.method))return send(405);
    if(u.pathname==='/')return send(200,player,'text/html; charset=utf-8');
    if(!paired)return send(401);
    if(u.pathname==='/ready'){
      onView();return send(200,String(clips.length));
    }
    if(u.pathname!=='/slide.mp4')return send(404);
    onView();
    if(!clips.length)return send(503);
    const id=u.searchParams.get('i');
    if(!/^\d{1,12}$/.test(id||''))return send(400);
    let clip=clips.find(c=>c.id===id);
    if(!clip){
      clip=clips.find(c=>!c.id);
      if(!clip){
        if(!clips.some(c=>c.id))return send(503);
        clip=clips.shift();clips.push(clip);
      }
      clip.id=id;
    }
    const data=clip.data,n=data.length;
    const m=/^bytes=(\d{1,10})-(\d{0,10})$/.exec(req.headers.range||'');
    const a=m?+m[1]:0,b=m&&m[2]?Math.min(+m[2],n-1):n-1;
    if(a>b)return send(416,'','text/plain',{'Content-Range':'bytes */'+n});
    const extra={'Accept-Ranges':'bytes','Content-Length':b-a+1};
    if(m)extra['Content-Range']='bytes '+a+'-'+b+'/'+n;
    send(m?206:200,data.subarray(a,b+1),'video/mp4',extra);
  });
  server.on('clientError',(_,socket)=>socket.destroy());
  server.requestTimeout=15000;
  return server;
}
export function lanAddress(interfaces,requested){
  const ips=[...new Set(Object.values(interfaces).flat()
    .filter(n=>n?.family==='IPv4'&&!n.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
    .map(n=>n.address))];
  if(!ips.length)throw Error('LANに接続し、MacのプライベートIPv4アドレスを確認してください。');
  if(requested && ips.includes(requested))return requested;
  if(!requested && ips.length===1)return ips[0];
  throw Error('Echo Showと同じLANのコマンドを1つ選んでください。\n'+ips.map(ip=>'FRAME_IP='+ip+' bash start.command').join('\n'));
}
export async function main(){
  process.umask(0o077);
  const demo=process.argv.includes('--demo');
  const bin=process.env.FFMPEG || 'ffmpeg';
  const enc=execFileSync(bin,['-hide_banner','-encoders'],{encoding:'utf8'});
  if(!enc.includes('libx264'))throw Error('libx264 が使えるFFmpegが必要です。');
  const ip=demo?'127.0.0.1':lanAddress(os.networkInterfaces(),process.env.FRAME_IP);
  const port=8081,pin=String(randomInt(100000,1000000)),clips=[];
  let last=null,closed=false,source,awake;
  const terminal=createInterface({input:process.stdin,output:process.stdout});
  const server=makeServer(ip,port,pin,clips,()=>last=Date.now());
  function stop(){
    if(closed)return;closed=true;console.log('配信終了');
    server.close();server.closeAllConnections();terminal.close();awake?.kill();source?.server.close();source?.server.closeAllConnections();
    setTimeout(()=>process.exit(0),1500).unref();
  }
  process.once('SIGINT',stop);process.once('SIGTERM',stop);terminal.on('SIGINT',stop);
  if(!demo){
    source=localSource(()=>needsPhoto(clips,last));
    source.server.on('error',e=>{console.error('Mac内部の接続に失敗',e.code);stop()});
    source.server.listen(18081,'127.0.0.1',()=>{
      console.log('普段のChromeでGoogleフォトの写真一覧を開き、拡張機能 Echo Frame をクリックしてください。');
      console.log('初回は chrome://extensions から、Finderで選択された extension フォルダを読み込みます。');
      console.log('写真一覧に含まれる個人的な画像も対象です。');
      if(process.platform==='darwin')spawn('/usr/bin/open',['-R',fileURLToPath(new URL('./extension',import.meta.url))],{stdio:'ignore'}).on('error',()=>{});
    });
    awake=spawn('/usr/bin/caffeinate',['-i','-w',String(process.pid)],{stdio:'ignore'});
    awake.on('error',()=>console.log('Mac のスリープ設定を確認してください。'));
  }
  server.on('error',e=>{console.error('配信開始失敗',e.code);stop()});
  server.listen(port,ip,()=>{
    console.log('\nSilk で開く → http://'+ip+':'+port+'/');
    console.log('ペアリング番号 → '+pin+'   終了 → Control + C');
    console.log('Googleフォトを開いたままにしてください。Silkでは動画の準備を待たずに番号を入力できます。');
  });
  let count=0,errors=0;
  while(!closed){
    if(!needsPhoto(clips,last)){await sleep(900);continue}
    try{
      const image=demo?execFileSync(bin,['-v','error','-f','lavfi','-i','testsrc2=size=800x480,hue=h='+count*50,'-frames:v','1','-f','image2pipe','-c:v','png','pipe:1']):source.take();
      if(!image){await sleep(350);continue}
      const data=await encode(image,bin);
      if(closed)break;
      clips.push({data});count++;
      while(clips.length>12)clips.splice(clips.findIndex(c=>c.id),1);
      if(count===1||count%30===0||errors)console.log('動画準備済み '+count+' 枚');
      errors=0;
      await sleep(300);
    }catch(e){
      if(closed)break;
      if(++errors===1||errors%5===0)console.log('再試行中',/^[ぁ-龯]|^FFmpeg/.test(e.message)?e.message:'Chromeと接続を確認してください。');
      await sleep(Math.min(30000,errors*2500));
    }
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.code==='ENOENT'?'FFmpeg がありません。brew install ffmpeg を実行してください。':e.message);process.exit(1)});
