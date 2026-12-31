const assert=require('node:assert')
let all=[]
class E{
 constructor(){this.style={};this.children=[];all.push(this)}
 append(x){this.children.push(x)}
 attachShadow(){return new E}
 replaceChildren(...a){this.children=a}
 get firstChild(){return this.children[0]}
 getBoundingClientRect(){return {width:150,height:150,left:0,right:150,top:1,bottom:151}}
 closest(){return null}
 getAttribute(){return null}
 querySelectorAll(){return []}
}
global.Image=class extends E{set src(v){this.url=v;this.naturalWidth=v.includes('no-gm')?2600:240;this.naturalHeight=this.naturalWidth;queueMicrotask(()=>this.onload())}}
global.top=global.self=global.window=global;global.addEventListener=()=>{}
global.location={origin:'https://photos.google.com',pathname:'/'}
global.innerWidth=1024;global.innerHeight=768
const box={scrollTop:28,scrollHeight:20000,clientHeight:768}
global.document={body:new E,scrollingElement:box,createElement:()=>new E,getElementById:()=>null,addEventListener,querySelectorAll:q=>q.startsWith('img,')?[1,2,3].map(i=>Object.assign(new E,{origin:location.origin,pathname:'photo/'+i})):[]}
if(process.argv[2]==='net'){
document.querySelectorAll=()=>[];
global.performance={now:()=>10,getEntriesByType:()=>[1,2,3].map(i=>({name:'https://lh3.usercontent.google.com/t'+i+'=w120-h160?authuser=1',startTime:11,initiatorType:'img'}))}
}
global.getComputedStyle=e=>({backgroundImage:'url("https://lh3.googleusercontent.com/'+e.pathname+'=w100-h200-k-no?authuser=1")'})
if(process.argv[2]==='css')global.getComputedStyle=e=>({backgroundImage:'url( "https://photos.fife.usercontent.google.com/t('+e.pathname+')=w120-h160?authuser=1" )'})
if(process.argv[2]==='blob'){
global.getComputedStyle=e=>({backgroundImage:'url("blob:https://photos.google.com/'+e.pathname+'")'})
global.performance={now:()=>1000,getEntriesByType:()=>[1,2,3].map(i=>({name:'https://lh3.googleusercontent.com/t'+i+'=w120-h160?authuser=1',startTime:2,initiatorType:'fetch'}))}
}
const later=setTimeout;global.setTimeout=(fn,ms)=>later(fn,ms/100)
global.screen={width:390};E.prototype.addEventListener=()=>{};require('./PhotoShuffle.user.js')
document.documentElement={requestFullscreen(){document.fullscreenElement=this}}
document.exitFullscreen=()=>document.fullscreenElement=null
const click=s=>all.find(e=>e.textContent===s).onclick()
click('▶ ランダム再生 V2.3')
later(()=>{
 const images=all.filter(e=>e.url)
 assert(images.length>=4 && images[0].url!==images[2].url)
 assert(images.every(e=>e.url.endsWith('?authuser=1')))
 assert(images.filter(e=>e.alt).every(e=>e.naturalWidth===2600))
 assert(images.some(e=>e.alt))
 assert(!document.fullscreenElement);click('全画面');assert(document.fullscreenElement);click('10秒')
 click('全画面解除');assert(!document.fullscreenElement)
 assert(all.some(e=>e.textContent==='20秒'))
 click('次へ');click('終了');assert.equal(box.scrollTop,28)
 later(()=>{assert.equal(images.length,all.filter(e=>e.url).length);console.log('Passed');process.exit()},150)
},170)
