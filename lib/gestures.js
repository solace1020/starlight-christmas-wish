// 摄像头手势：张开手掌散开、握拳聚合、食指向上许愿、拇指食指捏合抓取。
// MediaPipe 的运行时与模型都放在本地 public/ 下，不依赖任何 CDN。
const MODULE_URL='https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/vendor/mediapipe/vision_bundle.mjs';
const WORKER_URL='./public/vendor/mediapipe/vision-worker.js';
const MODEL_URL='https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/hand_landmarker.task';
const WASM_SIMD={wasmLoaderPath:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/vendor/mediapipe/wasm/vision_wasm_internal.js',wasmBinaryPath:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/vendor/mediapipe/wasm/vision_wasm_internal.wasm'};
const WASM_BASIC={wasmLoaderPath:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.js',wasmBinaryPath:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/vendor/mediapipe/wasm/vision_wasm_nosimd_internal.wasm'};
const abs=path=>new URL(path,location.href).href;
const CONSTRAINTS={video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false};
const FRIENDLY={
 NotAllowedError:'摄像头权限未开启，可继续用鼠标操作。',
 NotFoundError:'没有找到摄像头，可继续用鼠标操作。',
 NotReadableError:'摄像头可能正被其他程序占用。',
 SecurityError:'摄像头需要 HTTPS 或 localhost 环境。',
};

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const dist2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const len=a=>Math.hypot(a.x,a.y,a.z);
const unit=a=>{const n=len(a)||1;return{x:a.x/n,y:a.y/n,z:a.z/n}};
const angle=(a,b,c)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(sub(a,b)),unit(sub(c,b))))));

// 手势模型约 13 MB（模型 + wasm）。为了不让人盯着"正在载入"发呆，
// 先把资源按字节流下载并汇报百分比，同时放进 HTTP 缓存，MediaPipe 之后直接命中缓存。
const STALL_MS=45000;
function simdSupported(){
 try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch{return false}
}
async function warm(url,onBytes,signal){
 const response=await fetch(url,{cache:'force-cache',signal});
 if(!response.ok)throw Error('手势资源下载失败');
 const total=Number(response.headers.get('content-length')||0);
 const reader=response.body?.getReader();
 if(!reader){await response.arrayBuffer();return total}
 let seen=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  seen+=value.byteLength;
  onBytes?.(seen,total);
 }
 return seen;
}

export function analyzeHand(result,aspect=4/3){
 const raw=result?.landmarks?.[0];
 if(raw?.length!==21)return null;
 const screen=raw.map(({x,y,z})=>({x:x*aspect,y,z:z*aspect}));
 const p=result.worldLandmarks?.[0]?.length===21?result.worldLandmarks[0]:screen;
 const palm=(dist(p[0],p[9])+dist(p[5],p[17]))*.5||.001;
 const span=(dist(screen[0],screen[9])+dist(screen[5],screen[17]))*.5;
 const projected=(dist2(screen[0],screen[9])+dist2(screen[5],screen[17]))*.5;
 const fingers=[5,9,13,17].map(mcp=>{
  const pip=angle(p[mcp],p[mcp+1],p[mcp+2]);
  const dip=angle(p[mcp+1],p[mcp+2],p[mcp+3]);
  const reach=dist(p[mcp],p[mcp+3])/palm;
  return {pip,dip,reach,extended:pip>2.48&&dip>2.35&&reach>.49,curled:(pip<2.09&&reach<.76)||reach<.38};
 });
 const thumbReach=dist(p[4],p[5])/palm;
 const thumbBend=angle(p[2],p[3],p[4]);
 const thumbOpen=thumbBend>2.48&&thumbReach>.60;
 const worldPinch=dist(p[4],p[8])/palm;
 const screenPinch=dist2(screen[4],screen[8])/Math.max(.01,projected);
 const isFist=fingers.every(f=>f.curled)&&thumbReach<.78;
 const extended=fingers.filter(f=>f.extended).length;
 const open=extended>=3&&thumbOpen&&screenPinch>.33;
 const indexUp=!open&&fingers[0].extended&&fingers[1].curled&&fingers[2].curled&&fingers[3].curled&&screenPinch>.34;
 const tipsTogether=!isFist&&screenPinch<.34&&worldPinch<.80;
 const bending=fingers[0].pip<2.31||fingers[0].dip<2.24||thumbBend<2.48;
 const pinch=!isFist&&!open&&(tipsTogether||(bending&&worldPinch<.58&&screenPinch<.42));
 const release=isFist||worldPinch>.85||screenPinch>.75;
 // 手在画面里的水平位置（镜像后 0–1），用于把被抓取的物件跟着手走。
 const x=1-(raw[0].x+raw[5].x+raw[9].x+raw[17].x)*.25;
 const y=(raw[0].y+raw[5].y+raw[9].y+raw[17].y)*.25;
 return {open,fist:isFist,indexUp,pinch,release,x,y,span,facing:Math.abs(unit(sub(screen[5],screen[17])).x*unit(sub(screen[9],screen[0])).y-unit(sub(screen[5],screen[17])).y*unit(sub(screen[9],screen[0])).x)};
}

// 姿势需要稳定一段时间才触发，避免手在过渡姿态时来回误触。
const POSE_STABLE=140, POSE_COOLDOWN=620, PINCH_COOLDOWN=520;
const ORDER={open:1,fist:2,point:3};

export class GestureState{
 constructor(events){this.events=events;this.reset()}
 reset(){
  this.lastSeen=-Infinity;this.stable='neutral';this.emitted='neutral';this.candidate='neutral';this.candidateAt=0;
  this.lastPose=-Infinity;this.pinching=false;this.pinchStarted=0;this.lastPinch=-Infinity;this.releasedAt=0;this.pinchMoved=false;
 }
 update(hand,now){
  if(!hand){
   if(now-this.lastSeen>420){
    if(this.pinching){this.pinching=false;this.events.pinch?.('end',null)}
    this.stable=this.candidate=this.emitted='neutral';
    this.events.label?.('把一只手放进画面');
   }
   return;
  }
  this.lastSeen=now;
  this.events.move?.(hand);
  const pose=hand.open?'open':hand.fist?'fist':hand.indexUp?'point':'neutral';
  if(pose!==this.candidate){this.candidate=pose;this.candidateAt=now}
  if(pose!==this.stable&&now-this.candidateAt>=POSE_STABLE){this.stable=pose;this.emitted='neutral'}
  if(pose!=='neutral'&&pose===this.stable&&pose!==this.emitted&&now-this.lastPose>=POSE_COOLDOWN&&!this.pinching){
   this.emitted=pose;this.lastPose=now;
   this.events.pose?.(pose);
  }

  // 捏合：接触后进入抓取，明显分开才松开，中间区间保持原状态。
  if(hand.pinch&&!this.pinching&&now-this.lastPinch>=PINCH_COOLDOWN&&this.stable!=='fist'){
   this.pinching=true;this.pinchStarted=now;this.pinchMoved=false;
   this.events.pinch?.('start',hand);
   return;
  }
  if(this.pinching){
   if(hand.release&&now-this.pinchStarted>120){
    this.pinching=false;this.lastPinch=now;
    this.events.pinch?.('end',hand);
   }else{
    if(now-this.pinchStarted>90)this.pinchMoved=true;
    this.events.pinch?.('move',hand);
   }
   this.events.label?.('捏合中 · 松手放回');
   return;
  }
  const poseLabel=this.stable==='open'?'张开手掌':this.stable==='fist'?'握拳':this.stable==='point'?'食指向上':'手部已追踪';
  this.events.label?.(poseLabel);
 }
}

export class CameraGestures{
 constructor(video,state,onStatus){
  this.video=video;this.state=state;this.onStatus=onStatus;this.generation=0;this.active=false;this.status='off';
  this.embedded=/MicroMessenger|QQ\/|Weibo|AlipayClient/i.test(navigator.userAgent);
  this.onVisibility=()=>{if(document.hidden){this.cancel();this.state.reset()}else if(this.active)this.schedule(this.generation)};
  document.addEventListener('visibilitychange',this.onVisibility);
 }
 async start(){
  if(this.status==='on'||this.status==='loading')return;
  const session=++this.generation;
  this.notify('loading','正在启动摄像头…');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new DOMException('unavailable','SecurityError');
   const stream=await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
   if(session!==this.generation){stream.getTracks().forEach(t=>t.stop());return}
   this.stream=stream;this.video.srcObject=stream;
   for(const track of stream.getTracks())track.addEventListener('ended',()=>{if(session===this.generation)this.fail('摄像头连接已断开。')});
   await this.video.play();
   if(session!==this.generation)return;
   this.notify('loading','正在载入手势模型 0 MB');
   clearTimeout(this.startTimer);
   this.armTimer(session,STALL_MS*6);
   await this.warmAssets(session);
   if(session!==this.generation)return;
   this.armTimer(session,120000);
   const {FilesetResolver,HandLandmarker}=await import(abs(MODULE_URL));
   if(session!==this.generation)return;
   const wasm=this.simd?WASM_SIMD:WASM_BASIC;
   const options={baseOptions:{modelAssetPath:abs(MODEL_URL),delegate:'CPU'},runningMode:'VIDEO',numHands:1,
    minHandDetectionConfidence:.50,minHandPresenceConfidence:.50,minTrackingConfidence:.46};
   if(typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
    try{await this.startWorker(session,wasm,options)}catch{if(session!==this.generation)return;this.worker?.terminate();this.worker=null}
   }
   if(session!==this.generation)return;
   if(!this.worker){
    this.model=await HandLandmarker.createFromOptions({...wasm,wasmLoaderPath:abs(wasm.wasmLoaderPath),wasmBinaryPath:abs(wasm.wasmBinaryPath)},options);
    if(session!==this.generation){this.model.close();return}
   }
   this.active=true;this.lastSubmit=-Infinity;this.lastVideoTime=-1;
   clearTimeout(this.startTimer);this.startTimer=null;
   this.notify('on','摄像头已开启');
   this.schedule(session);
  }catch(error){
   if(session===this.generation)this.fail(FRIENDLY[error.name]||'无法载入手势识别，可继续用鼠标操作。');
  }
 }
// 下载手势资源：带字节进度回调，并借浏览器 HTTP 缓存让 MediaPipe 后续请求直接命中。
 warmAssets(session){
  this.simd=simdSupported();
  this.warmAbort?.abort();
  const controller=new AbortController();
  this.warmAbort=controller;
  const files=[MODEL_URL,MODULE_URL,WORKER_URL,this.simd?WASM_SIMD.wasmLoaderPath:WASM_BASIC.wasmLoaderPath,this.simd?WASM_SIMD.wasmBinaryPath:WASM_BASIC.wasmBinaryPath];
  return (async()=>{
   let loaded=0;
   for(const url of files){
    if(controller.signal.aborted||session!==this.generation)return;
    const before=loaded;
    loaded+=await warm(url,(bytes)=>{
     if(controller.signal.aborted)return;
     this.armTimer(session,STALL_MS);
     this.notify('loading','正在载入手势模型 '+((before+bytes)/1048576).toFixed(1)+' MB');
    },controller.signal);
   }
  })();
 }
 // 鼠标移到「手势互动」上时先偷偷下载，真正开启时几乎瞬间可用。
 async prewarm(){
  if(this.prewarmed)return;
  this.prewarmed=true;
  const simd=simdSupported();
  const files=[MODEL_URL,MODULE_URL,WORKER_URL,simd?WASM_SIMD.wasmLoaderPath:WASM_BASIC.wasmLoaderPath,simd?WASM_SIMD.wasmBinaryPath:WASM_BASIC.wasmBinaryPath];
  for(const url of files){try{await warm(url,null)}catch{return}}
 }
 armTimer(session,ms=STALL_MS){
  clearTimeout(this.startTimer);
  this.startTimer=setTimeout(()=>{
   if(session!==this.generation||this.active)return;
   this.fail(this.embedded?'微信内置浏览器可能限制摄像头，请用系统浏览器打开。':'手势模型加载超时，请检查网络后重新开启。');
  },ms);
 }
 startWorker(session,wasm,options){
  return new Promise((resolve,reject)=>{
   const worker=new Worker(abs(WORKER_URL));
   this.worker=worker;
   const timeout=setTimeout(()=>reject(new Error('worker timeout')),45000);
   this.abortWorkerInit=()=>{clearTimeout(timeout);reject(new Error('cancelled'))};
   const done=fn=>value=>{clearTimeout(timeout);this.abortWorkerInit=null;fn(value)};
   const ready=done(resolve),failed=done(reject);
   worker.onerror=event=>{event.preventDefault();if(this.active)this.fail('手势识别中断，可继续用鼠标操作。');else failed(new Error(event.message))};
   worker.onmessage=({data})=>{
    if(session!==this.generation)return;
    if(data.type==='ready')ready();
    if(data.type==='result'){
     this.busy=false;
     if(this.active&&!document.hidden)this.state.update(analyzeHand(data.result,data.aspect),data.time);
    }
    if(data.type==='error'){if(this.active)this.fail('手势识别中断，可继续用鼠标操作。');else failed(new Error(data.message))}
   };
   worker.postMessage({type:'init',module:abs(MODULE_URL),wasm:{wasmLoaderPath:abs(wasm.wasmLoaderPath),wasmBinaryPath:abs(wasm.wasmBinaryPath)},options});
  });
 }
 schedule(session){
  if(!this.active||session!==this.generation||document.hidden||this.frameId!==undefined)return;
  const callback=now=>{
   this.frameId=undefined;
   if(!this.active||session!==this.generation)return;
   this.schedule(session);
   const time=this.video.currentTime;
   if(this.busy||now-this.lastSubmit<(this.worker?62:105)||time===this.lastVideoTime||this.video.readyState<2)return;
   this.lastSubmit=now;this.lastVideoTime=time;
   this.submit(now,session);
  };
  if(this.video.requestVideoFrameCallback){this.frameKind='video';this.frameId=this.video.requestVideoFrameCallback(callback)}
  else{this.frameKind='raf';this.frameId=requestAnimationFrame(callback)}
 }
 async submit(time,session){
  const aspect=this.video.videoWidth/this.video.videoHeight||4/3;
  try{
   if(this.worker){
    this.busy=true;
    const frame=await createImageBitmap(this.video,{resizeWidth:480,resizeHeight:Math.round(480/aspect)});
    if(!this.active||session!==this.generation||document.hidden){frame.close();if(session===this.generation)this.busy=false;return}
    try{this.worker.postMessage({type:'frame',frame,time,aspect},[frame])}catch(error){frame.close();throw error}
   }else if(this.model){
    this.state.update(analyzeHand(this.model.detectForVideo(this.video,time),aspect),time);
   }
  }catch{if(session===this.generation)this.fail('无法处理摄像头画面，可继续用鼠标操作。')}
 }
 cancel(){
  if(this.frameId===undefined)return;
  if(this.frameKind==='video')this.video.cancelVideoFrameCallback(this.frameId);
  else cancelAnimationFrame(this.frameId);
  this.frameId=undefined;
 }
 notify(status,message){this.status=status;this.onStatus(status,message)}
 stop(notify=true){
  ++this.generation;clearTimeout(this.startTimer);this.startTimer=null;
  this.warmAbort?.abort();this.warmAbort=null;
  this.active=this.busy=false;this.cancel();
  this.abortWorkerInit?.();this.abortWorkerInit=null;
  this.worker?.terminate();this.worker=null;
  this.model?.close();this.model=null;
  this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;
  this.video.srcObject=null;this.state.reset();
  if(notify)this.notify('off','摄像头未开启');
 }
 fail(message){this.stop(false);this.notify('error',message)}
 dispose(){this.stop();document.removeEventListener('visibilitychange',this.onVisibility)}
}
