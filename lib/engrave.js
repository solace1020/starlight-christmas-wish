const cache=new Map();
const limit=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
async function glyph(char){
 if(!/\p{Script=Han}/u.test(char))return null;
 const id=(char.codePointAt(0)>>7).toString(16);
 if(!cache.has(id))cache.set(id,fetch('https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/strokes/'+id+'.json').then(r=>r.ok?r.json():{}).catch(()=>({})));
 return (await cache.get(id))[char];
}
export const prepareGlyphs=text=>Promise.all([...text].map(glyph));
function brushOrder(x,y,points){
 let best=Infinity,top=0,len=0;
 for(let i=1;i<points.length;i++){
  const [ax,ay]=points[i-1],[bx,by]=points[i],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1;
  const fr=limit(((x-ax)*dx+(y-ay)*dy)/(L*L));
  const d=(x-ax-dx*fr)**2+(y-ay-dy*fr)**2;
  if(d<best){best=d;top=len+L*fr}
  len+=L;
 }
 return top/Math.max(len,1);
}
function inkDots(char,details,rng,work){
 const ctx=work.getContext('2d',{willReadFrequently:true});
 const [paths,med]=details||[[],[]];
 const num=paths.length||1,result=[];
 for(let i=0;i<num;i++){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,72,72);ctx.fillStyle='#fff';
  if(paths.length){
   ctx.translate(0,61);ctx.scale(67/1024,-67/1024);ctx.fill(new Path2D(paths[i]));
  }else{
   ctx.font='56px "Noto Serif SC","Songti SC","SimSun",Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(char,36,37,64);
  }
  const d=ctx.getImageData(0,0,72,72).data;
  const pix=[], stride=1.48;
  for(let y=.7;y<71;y+=stride)for(let x=.4;x<71;x+=stride){
   const xx=x+(rng()-.5)*1.19,yy=y+(rng()-.5)*1.19;
   if(d[(Math.floor(yy)*72+Math.max(0,Math.floor(xx)))*4+3]<85)continue;
   const p=med[i]?.length>1?brushOrder(xx*1024/67,(61-yy)*1024/67,med[i]):(.76*xx+.24*yy)/72;
   pix.push([xx/72,yy/72,limit(p+(rng()-.5)*.13),rng(),rng()]);
  }
  let step=pix.length>175?Math.ceil(pix.length/160):1;
  result.push(pix.filter((_,j)=>j%step===0).sort((a,b)=>a[2]-b[2]));
 }
 return result;
}
export function engrave(canvas,text,{onWrite,onEnd}={}){
 const char=[...text],ctx=canvas.getContext('2d'),rng=random(23017),work=document.createElement('canvas');work.width=work.height=72;
 const stable=document.createElement('canvas');const brush=stable.getContext('2d');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const colors=['#bcf9ff','#d6cdff','#f1c9fa','#a9f3dc','#fff2e1'];
 delete canvas.dataset.ink;
 let frame=0,cancelled=false,speed=1,i=0,time=0,last=0;let dot=0,fadeStart=null,width,height,size,dpr,steps=[],dust=[],placed=[];
 const spark=document.createElement('canvas');spark.width=spark.height=28;
 const sctx=spark.getContext('2d'),g=sctx.createRadialGradient(14,14,0,14,14,14);
 g.addColorStop(0,'#ffffff');g.addColorStop(.15,'#ddffff');g.addColorStop(.32,'#c6aaffba');g.addColorStop(.58,'#72e0e75a');g.addColorStop(1,'#a6daff00');sctx.fillStyle=g;sctx.fillRect(0,0,28,28);
 function layout(){
  width=canvas.clientWidth;height=canvas.clientHeight;
  if(!width||!height)return;
  dpr=Math.min(2,devicePixelRatio||1);canvas.width=stable.width=Math.round(width*dpr);canvas.height=stable.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);brush.setTransform(dpr,0,0,dpr,0,0);
  // 手机窄屏字号收小一些；无论字多字少都自动折行、自动缩字，保证整段愿望排在画布内不溢出。
  const small=matchMedia('(max-width:740px)').matches;
  const wrap=s=>{
   const cap=Math.max(1,Math.floor(width/s)),lines=[[]];
   char.forEach((c,n)=>{if(c==='\n'){lines.push([]);return}if(lines.at(-1).length>=cap)lines.push([]);lines.at(-1).push(n)});
   return lines;
  };
  const fit=Math.max(18,Math.sqrt(width*height/Math.max(12,char.length))*1.02);
  size=small?Math.min(30,fit):Math.min(width>315?46:38,fit);
  let lines=wrap(size);
  while(size>11&&lines.length*size*1.52>height-8){size-=1;lines=wrap(size)}
  const leading=size*1.52;
  const locs=[];
  lines.forEach((line,i)=>line.forEach((n,k)=>{locs[n]=[(width-line.length*size)*.5+k*size,Math.max(4,(height-lines.length*leading)*.47)+i*leading]}));
  placed=locs;
  for(let j=0;j<i;j++){const part=steps[j];for(const p of part.points)drawDot(part,p,false)}
  if(steps[i])for(let j=0;j<dot;j++)drawDot(steps[i],steps[i].points[j],false);
 }
 function drawDot(part,p,fresh){
  const at=placed[part.index];if(!at)return;
  if(fresh&&canvas.dataset.ink!=='true')canvas.dataset.ink='true';
  const x=at[0]+p[0]*size,y=at[1]+p[1]*size,r=.36+p[3]*.69;
  brush.globalAlpha=.58+p[3]*.41;
  brush.fillStyle=colors[Math.min(4,Math.floor(p[4]*5))];
  brush.beginPath();brush.arc(x,y,r*.55+.18,0,Math.PI*2);brush.fill();
  if(p[3]>.92){brush.globalAlpha=.68;brush.drawImage(spark,x-3.2,y-3.2,6.4,6.4)}
  if(fresh&&rng()>.62&&dust.length<235)dust.push({x,y,dx:(rng()-.50)*35,dy:-(7+rng()*35),r:2+rng()*7,age:0,l:.25+rng()*.50});
 }
 function tick(now){
  if(cancelled)return;
  const elapsed=Math.max(0,now-last),dt=Math.min(150,elapsed);last=now;
  if(fadeStart===null){
   time+=Math.min(750,elapsed)*speed;
   while(steps[i]){
    const part=steps[i],until=limit(time/part.ms);
    while(dot<part.points.length&&part.points[dot][2]<=until)drawDot(part,part.points[dot++],true);
    if(time<part.ms)break;
    time-=part.ms;i++;dot=0;
   }
   if(i>=steps.length){fadeStart=now;canvas.setAttribute('aria-label',text);onWrite?.();}
  }
  const fade=fadeStart===null?1:1-limit((now-fadeStart-800)/1750);
  ctx.clearRect(0,0,width,height);
  ctx.globalAlpha=fade;ctx.drawImage(stable,0,0,width,height);
  if(!reduce){
   for(const a of dust){a.age+=dt/1000;const f=1-a.age/a.l;if(f<=0)continue;
    ctx.globalAlpha=f*f*.83*fade;ctx.drawImage(spark,a.x+a.dx*a.age-a.r*.5,a.y+a.dy*a.age-a.r*.5,a.r,a.r);
   }
   dust=dust.filter(a=>a.age<a.l);
   const q=steps[i]?.points[Math.max(0,dot-1)],at=steps[i]&&placed[steps[i].index];
   if(q&&at&&dot){ctx.globalAlpha=.78;const h=15+q[3]*7;ctx.drawImage(spark,at[0]+q[0]*size-h/2,at[1]+q[1]*size-h/2,h,h);}
  }
  ctx.globalAlpha=1;
  if(fade===0){onEnd?.();return;}
  frame=requestAnimationFrame(tick);
 }
 const resize=new ResizeObserver(layout);resize.observe(canvas);layout();
 const render=prepareGlyphs(text).then(all=>{
  if(cancelled)return;
  const list=char.flatMap((c,n)=>!c.trim()?[]:inkDots(c,all[n],rng,work).map(points=>({index:n,points,ms:Math.max(42,Math.min(100,45+points.length*.56))})));
  const total=list.reduce((sum,p)=>sum+p.ms,0), ratio=Math.min(1,18500/Math.max(1,total));
  steps=list.map(p=>({...p,ms:p.ms*ratio}));
  last=performance.now();time=reduce?20000:-720;
  frame=requestAnimationFrame(tick);
 });
 return {render,faster(){speed=Math.min(9,speed*2.05)},stop(){cancelled=true;cancelAnimationFrame(frame);resize.disconnect();ctx.clearRect(0,0,width,height)}};
}
