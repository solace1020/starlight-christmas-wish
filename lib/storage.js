import {DEFAULT_GIFTS,MIN_GIFTS,MAX_GIFTS,MAX_PHOTOS,giftPalette,normalizeGiftSettings} from './settings.mjs';
const KEY='wishing-star-v2';
const defaults={palette:'rose',wish:'',initials:'',giftCount:DEFAULT_GIFTS,gold:true};
let db;
export function prefs(){
 let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{}
 const model={...defaults,...saved,...normalizeGiftSettings(saved.notes,saved.giftKinds),palette:giftPalette(saved.palette)};
 if(!Number.isInteger(saved.giftCount)||(!saved.customGiftCount&&saved.giftCount===6))model.giftCount=DEFAULT_GIFTS;
 else model.giftCount=Math.min(MAX_GIFTS,Math.max(MIN_GIFTS,saved.giftCount));
 model.giftSeed=(saved.giftSeed>>>0)||crypto.getRandomValues(new Uint32Array(1))[0]||1;
 return model;
}
export function savePrefs(value){try{localStorage.setItem(KEY,JSON.stringify(value));return true}catch{return false}}
function store(){
 if(!db)db=new Promise((resolve,reject)=>{const r=indexedDB.open(KEY,1);r.onupgradeneeded=()=>r.result.createObjectStore('assets');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 return db;
}
async function tx(mode,action){
 const d=await store();
 return new Promise((res,rej)=>{const t=d.transaction('assets',mode),r=action(t.objectStore('assets'));t.oncomplete=()=>res(r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});
}
export const media={get:k=>tx('readonly',s=>s.get(k)),set:(k,v)=>tx('readwrite',s=>s.put(v,k)),del:k=>tx('readwrite',s=>s.delete(k))};
async function imageSource(blob){
 if(typeof createImageBitmap==='function'){try{return await createImageBitmap(blob,{imageOrientation:'from-image'})}catch{}}
 const url=URL.createObjectURL(blob);try{const p=new Image();p.src=url;await p.decode();return p}finally{URL.revokeObjectURL(url)}
}
export async function compressPhoto(blob,max=1440,q=.85){
 const img=await imageSource(blob);const r=Math.min(1,max/Math.max(img.width,img.height));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff5e7';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);img.close?.();
 return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('无法读取图片')),'image/webp',q));
}
export function dataURL(blob){return new Promise((res,rej)=>{const read=new FileReader();read.onload=()=>res(read.result);read.onerror=()=>rej(read.error);read.readAsDataURL(blob)})}
export function encodeStaticShare(value){
 const bytes=new TextEncoder().encode(JSON.stringify(value));let binary='';
 for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function decodeStaticShare(value){
 const raw=String(value),padded=raw.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((raw.length+3)%4);
 const binary=atob(padded),bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
 return JSON.parse(new TextDecoder().decode(bytes));
}
export const MIME_LIMIT=4*1024*1024;
export async function shareGift(model,photos,audio,progress){
 if(location.hostname.endsWith('.github.io'))return shareGiftStatic(model,photos,progress);
 try{return await shareGiftRemote(model,photos,audio,progress)}
 catch{
  return shareGiftStatic(model,photos,progress);
 }
}
async function shareGiftStatic(model,photos,audio,progress){
 const selected=photos.slice(0,MAX_PHOTOS),compiled=[];
 progress('正在把照片压成便携版本（音乐不会写入静态链接）…');
 const dataBudget=Math.floor(600*1024/Math.max(1,selected.length)),blobBudget=Math.floor(dataBudget/1.37);
 const attempts=[[760,.64],[580,.55],[450,.46],[350,.38],[285,.31]];
 for(const [i,photo] of selected.entries()){
  progress('正在压缩照片 '+(i+1)+' / '+selected.length+'…');
  let best=null;
  for(const [max,quality] of attempts){
   const blob=await compressPhoto(photo.blob,max,quality);
   best=blob;
   if(blob.size<=blobBudget)break;
  }
  compiled.push({name:photo.name||('photo-'+(i+1)+'.webp'),data:await dataURL(best)});
 }
 progress('正在生成可跨设备打开的照片分享链接…');
 const url=new URL(location.href);url.search='';url.hash='share='+encodeStaticShare({
  ...model,photos:compiled,audioName:'',needsAudio:false,staticPhotos:true,
 });
 return url.toString();
}
async function shareGiftRemote(model,photos,audio,progress){
 let music=audio;
 // 自选音乐超限时现场压成单声道 MP3，免得用户被 4 MB 卡住。
 if(audio&&audio.size>MIME_LIMIT*.95){
  progress('正在压缩音乐…');
  try{
   const {compressAudio}=await import('./audio.js');
   const out=await compressAudio(audio,{maxBytes:MIME_LIMIT*.9,onProgress:p=>progress('正在压缩音乐 '+Math.round(p*100)+'%')});
   music=new File([out.blob],(audio.name||'music').replace(/\.[^.]+$/,'')+'.mp3',{type:'audio/mpeg'});
  }catch(error){throw Error('自选音乐超过 4 MB，自动压缩失败：'+(error.message||'请换一个更小的文件'))}
 }
 if(music?.size>MIME_LIMIT)throw Error('自选音乐超过 4 MB，请换一个更小的文件。');
 const compiled=[];
 for(const [i,p] of photos.slice(0,MAX_PHOTOS).entries()){
  progress('正在准备照片 '+(i+1)+' / '+photos.length+'…');
  let blob=await compressPhoto(p.blob,1120,.77);
  if(blob.size>230000)blob=await compressPhoto(p.blob,830,.64);
  if(blob.size>230000)blob=await compressPhoto(p.blob,640,.58);
  if(blob.size>230000)throw Error('有一张照片仍然过大，请缩小后重试。');
  compiled.push({name:p.name,data:await dataURL(blob)});
 }
 progress('正在生成链接…');
 const save=await api('',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...model,photos:compiled,audioName:music?.name||'',needsAudio:Boolean(music)})});
 if(music){
  progress('正在上传自选音乐…');
  await api('?id='+save.id,{method:'PUT',timeoutMs:120000,headers:{'content-type':music.type||'audio/mpeg',authorization:'Bearer '+save.editToken},body:music});
 }
 const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('gift',save.id);return url.toString();
}
export async function api(query='',options={}){
 const {timeoutMs=22000,...init}=options;
 let res;
 try{res=await fetch('/api/gift'+query,{...init,signal:AbortSignal.timeout(timeoutMs)})}catch{throw Error('无法连接分享服务，请稍后再试。')}
 if(res.ok&&init.raw)return res.blob();
 const isJSON=res.headers.get('content-type')?.includes('application/json');const json=isJSON?await res.json().catch(()=>null):null;
 if(!res.ok||!json){
  const errors={missing:'这份礼物不存在，或链接不完整。',expired:'这份礼物已超过 30 天有效期。',invalid:'分享内容有误，请重新编辑后再试。',large:'照片或音乐体积超出限制。',incomplete:'这份礼物还没准备好，请稍后重试。'};
  throw Error(errors[json?.error]||'分享服务暂不可用，请从支持分享的站点打开。');
 }
 return json;
}

