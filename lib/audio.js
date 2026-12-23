// 自选音乐自动压缩：解码音频 → 混成单声道 → LAME 编码成 MP3，体积控制在分享接口允许的范围内。
// 编码器按需加载（lamejs，LGPL，见 public/vendor/lame/），没用到的用户不会下载它。
const LAME_URL='./public/vendor/lame/lamejs.iife.js';
let lamePromise;
function loadLame(){
 if(window.lamejs)return Promise.resolve(window.lamejs);
 lamePromise??=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=LAME_URL;
  script.onload=()=>window.lamejs?resolve(window.lamejs):reject(Error('音频编码器未就绪'));
  script.onerror=()=>{lamePromise=null;reject(Error('音频编码器加载失败'))};
  document.head.append(script);
 });
 return lamePromise;
}
const idle=()=>new Promise(resolve=>setTimeout(resolve,0));
function audioContext(){
 const Ctx=window.AudioContext||window.webkitAudioContext;
 if(!Ctx)throw Error('当前浏览器不支持音频压缩');
 return new Ctx();
}
export async function audioDuration(blob){
 const ctx=audioContext();
 try{const buffer=await ctx.decodeAudioData(await blob.arrayBuffer());return buffer.duration}
 finally{ctx.close?.()}
}
// 目标体积内能用的最高码率（单声道）：留 8kbps 余量给容器开销。
function bitrateFor(seconds,maxBytes){
 const budget=Math.max(0,(maxBytes*8)/Math.max(1,seconds)/1000)-8;
 return Math.max(48,Math.min(128,Math.floor(budget/8)*8));
}
export async function compressAudio(blob,{maxBytes=3.6*1024*1024,rate=44100,onProgress}={}){
 const ctx=audioContext();
 let buffer;
 try{buffer=await ctx.decodeAudioData(await blob.arrayBuffer())}
 catch{throw Error('这段音频无法解码，请换一个文件')}
 finally{ctx.close?.()}
 if(buffer.duration>60*30)throw Error('音乐超过 30 分钟，请换一个更短的片段');
 const kbps=bitrateFor(buffer.duration,maxBytes);
 const lame=await loadLame();
 const frames=Math.max(1,Math.round(buffer.duration*rate));
 // 多声道混成单声道，同时把采样率重采样到 44.1k 以内的整数采样率。
 const mono=new Float32Array(frames);
 const channels=buffer.numberOfChannels,step=buffer.sampleRate/rate;
 for(let c=0;c<channels;c++){
  const data=buffer.getChannelData(c);
  for(let i=0;i<frames;i++){
   const pos=i*step,base=pos|0,frac=pos-base;
   const a=data[base]||0,b=data[base+1]??a;
   mono[i]+=(a+(b-a)*frac)/channels;
  }
 }
 const encoder=new lame.Mp3Encoder(1,rate,kbps);
 const parts=[];
 let total=0;
 for(let i=0;i<frames;i+=1152){
  const chunk=encoder.encodeBuffer(mono.subarray(i,Math.min(frames,i+1152)));
  if(chunk.length){parts.push(new Uint8Array(chunk));total+=chunk.length}
  if((i/1152)%48===0){
   onProgress?.(Math.min(.99,i/Math.max(1,frames)));
   await idle();
  }
 }
 const tail=encoder.flush();
 if(tail.length){parts.push(new Uint8Array(tail));total+=tail.length}
 const out=new Uint8Array(total);
 let offset=0;
 for(const part of parts){out.set(part,offset);offset+=part.length}
 onProgress?.(1);
 return {blob:new Blob([out],{type:'audio/mpeg'}),kbps,rate};
}
