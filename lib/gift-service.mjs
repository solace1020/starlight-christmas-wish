import {MAX_PHOTOS,MIN_GIFTS,MAX_GIFTS,DEFAULT_GIFTS,giftPalette,normalizeGiftSettings} from './settings.mjs';
const MAX_AUDIO=4*1024*1024, MAX_JSON=4*1024*1024, TTL=30*86400000;
const validId=/^[a-f0-9]{32}$/;
const audioFormat=/^audio\/(mpeg|mp3|mp4|m4a|x-m4a|aac|wav|x-wav|wave|ogg|webm|flac|x-flac|opus|aiff|x-aiff)(?:;|$)/i;
const uid=()=>crypto.randomUUID().replaceAll('-','');
const json=(status,body)=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const string=(value,n)=>typeof value==='string'?value.trim().slice(0,n):'';
function normalize(data){
 if(!data||typeof data!=='object'||!Array.isArray(data.photos)||data.photos.length>MAX_PHOTOS)return null;
 const photos=data.photos.map(p=>({name:string(p?.name,90),data:p?.data}));
 if(photos.some(p=>typeof p.data!=='string'||p.data.length>370000||!/^data:image\/(webp|jpeg|png);base64,[a-zA-Z0-9+/]+={0,2}$/.test(p.data)))return null;
 return {palette:giftPalette(data.palette),wish:string(data.wish,80),initials:/^[A-Z]{1,4}$/.test(data.initials)?data.initials:'',giftCount:Number.isInteger(data.giftCount)?Math.min(MAX_GIFTS,Math.max(MIN_GIFTS,data.giftCount)):DEFAULT_GIFTS,gold:data.gold!==false,...normalizeGiftSettings(data.notes,data.giftKinds),giftSeed:data.giftSeed>>>0,photos,audioName:string(data.audioName,90),needsAudio:data.needsAudio===true};
}
async function limited(request,max){
 const reader=request.body?.getReader();if(!reader)return new Uint8Array();
 const values=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null}values.push(value)}}finally{reader.releaseLock()}
 const merged=new Uint8Array(size);let seen=0;for(const v of values){merged.set(v,seen);seen+=v.byteLength}return merged;
}
export function giftService(store){
 return async request=>{
  const query=new URL(request.url).searchParams,id=query.get('id')||'';
  if(request.method==='POST'){
   const bytes=await limited(request,MAX_JSON);if(!bytes)return json(413,{error:'large'});
   let settings;try{settings=normalize(JSON.parse(new TextDecoder().decode(bytes)))}catch{}
   if(!settings)return json(400,{error:'invalid'});
   const key=uid(), editToken=uid();
   await store.save(key,{...settings,editToken,createdAt:Date.now(),hasAudio:false});
   return json(201,{id:key,editToken});
  }
  if(!['GET','PUT'].includes(request.method))return json(405,{error:'invalid'});
  if(!validId.test(id))return json(400,{error:'invalid'});
  const stored=await store.read(id);
  if(!stored)return json(404,{error:'missing'});
  if(Date.now()-stored.createdAt>TTL)return json(410,{error:'expired'});
  if(request.method==='PUT'){
   if(request.headers.get('authorization')!=='Bearer '+stored.editToken)return json(403,{error:'invalid'});
   if(stored.hasAudio||!stored.needsAudio)return json(409,{error:'invalid'});
   const type=request.headers.get('content-type')||'';
   if(!audioFormat.test(type))return json(415,{error:'invalid'});
   const data=await limited(request,MAX_AUDIO);
   if(!data?.byteLength)return json(data?400:413,{error:data?'invalid':'large'});
   await store.saveAudio(id,data,type.split(';')[0]);
   await store.save(id,{...stored,hasAudio:true});
   return json(200,{ok:true});
  }
  if(stored.needsAudio&&!stored.hasAudio)return json(409,{error:'incomplete'});
  if(query.get('audio')==='1'){
   if(!stored.hasAudio)return json(404,{error:'missing'});
   const file=await store.readAudio(id);if(!file)return json(404,{error:'missing'});
   return new Response(file.data,{headers:{'content-type':file.type,'cache-control':'no-store','x-content-type-options':'nosniff'}});
  }
  const {editToken,needsAudio,...data}=stored;return json(200,data);
 };
}
