import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
export function bridge(canAccept,key,port=18081){
  const session=randomBytes(16).toString('hex');
  let inbox=null,receiving=false;
  const server=createServer(async(req,res)=>{
    function reply(code,obj={}){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
    if(req.headers.host!=='127.0.0.1:'+port||req.headers['x-echo-key']!==key)return reply(403);
    if(req.headers.origin&&!/^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin))return reply(403);
    if(req.method==='GET'&&req.url==='/status')return reply(200,{session,need:canAccept()&&!inbox&&!receiving});
    if(req.method!=='POST'||req.url!=='/photo/'+session)return reply(404);
    if(receiving||inbox||!canAccept())return reply(409);
    if(req.headers['content-type']!=='image/jpeg')return reply(415);
    receiving=true;
    try{
      let n=0;const chunks=[];
      for await(const c of req){n+=c.length;if(n>5000000)return reply(413);chunks.push(c)}
      const b=Buffer.concat(chunks);
      if(n<16||b.readUInt16BE(0)!==0xffd8)return reply(415);
      inbox=b;reply(200);
    }catch{res.destroy()}finally{receiving=false}
  });
  server.requestTimeout=15000;
  return {server,take(){const data=inbox;inbox=null;return data}};
}
export function localSource(canAccept){
  const path=new URL('./extension/key.txt',import.meta.url);
  if(!existsSync(path))writeFileSync(path,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600});
  const key=readFileSync(path,'utf8').trim();
  if(!/^[0-9a-f]{64}$/.test(key))throw Error('ローカル接続キーが無効です');
  return bridge(canAccept,key);
}
