import * as T from 'three';
import {makePoints,burstTarget,garland,star,fairyLights,startY,height,widthAt} from './lib/world/aurora-tree.js';
import {makeGallery} from './lib/world/gallery.js';
import {makeEnvironment,studioEnvironment,starFlare,parcelGlow} from './lib/world/space.js';
import {present,disposePresent,giftContents,disposeContents,ornament} from './lib/world/objects.js';
import {random} from './lib/world/random.js';
import {defaultGift} from './lib/settings.mjs';
import {meteorShower} from './lib/world/meteors.js';
import {referenceBurst} from './lib/world/reference-burst.js';
import {preloadModels} from './lib/world/models.js';
import {makeSolidTree} from './lib/world/solid-tree.js';
import {makeBloom} from './lib/world/bloom.js';
const TAU=Math.PI*2;
const {clamp,damp,smoothstep,lerp}=T.MathUtils;
const palettes={rose:['#ef6ba5','#fff1f7'],pine:['#28d68a','#d3ffda']};
const tmp=new T.Vector3();
function treeRows(n){
 const rng=random(8968),burst=random(28749);
 return Array.from({length:n},(_,i)=>{
  const h=Math.pow(rng(),1.32)*.99, yaw=rng()*TAU;
  const wh=widthAt(h);
  const tier=h*7.2;
  const skirt=.79+.23*Math.pow(.5+.5*Math.cos((tier-.12)*TAU),2.15);
  const r=wh*skirt*(rng()<.75?.72+rng()*.34:.15+rng()*.70);
  const y=startY+height*h+(rng()-.49)*(.55+.25*(1-h)), x=r*Math.cos(yaw), z=r*Math.sin(yaw);
  const target=burstTarget(burst,i), seed=rng(), pigment=.055+.94*Math.pow(rng(),.84),ine=.31+seed*.68;
  return {position:[x,y,z],drift:[target.x-x,target.y-y,target.z-z],
   pigment,color:[ine*1.16,ine*.87,ine*.93],seed,size:.78+Math.pow(seed,2.4)*(seed>.989?8.8:4.2),kind:seed>.964?.70:0};
 });
}
function entrance(){
 const geom=new T.BufferGeometry();
 const n=120, p=new Float32Array(n*3), t=new Float32Array(n);
 for(let i=0;i<n;i++)t[i]=i/(n-1);
 geom.setAttribute('position',new T.BufferAttribute(p,3));geom.setAttribute('trail',new T.BufferAttribute(t,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,toneMapped:false,uniforms:{age:{value:0},px:{value:1}},
 vertexShader:`
 uniform float age,px;attribute float trail;varying float v;
 vec3 arc(float p){return vec3(mix(17.,0.,p),mix(12.,8.17,p)+sin(p*3.14)*4.4,mix(-22.,0.,p)+sin(p*4.2)*4.);}
 void main(){float raw=age-trail*.31;float t=clamp(raw,0.,1.);t=t*t*(3.-2.*t);vec3 q=arc(t);q.xy+=vec2(sin(trail*42.)*.25,cos(trail*67.)*.19)*trail;vec4 e=modelViewMatrix*vec4(q,1.);
 gl_Position=projectionMatrix*e;gl_PointSize=(2.+11.*pow(1.-trail,4.))*px;v=smoothstep(0.,.13,raw)*(1.-smoothstep(1.,1.16,raw))*pow(1.-trail,1.4);}
 `,
 fragmentShader:`varying float v;void main(){vec2 p=2.*gl_PointCoord-1.;float r=dot(p,p);float a=(exp(-r*10.)+.39*exp(-r*3.))*(1.-smoothstep(.5,1.,r));gl_FragColor=vec4(1.,.72,.52,a*v);}`
 });
 const o=new T.Points(geom,mat);o.frustumCulled=false;o.renderOrder=15;return o;
}
function giftMagic(){
 const g=new T.BufferGeometry(), r=random(9750);
 const p=Float32Array.from({length:450},()=>r());
 g.setAttribute('position',new T.BufferAttribute(p,3));
 const material=new T.ShaderMaterial({
  toneMapped:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{time:{value:0},strength:{value:0},px:{value:1}},
  vertexShader:`
   uniform float time,strength,px;varying float v;void main(){
    float u=fract(time*(.22+.11*position.y)+position.z);
    float a=6.283*position.x+u*(1.4+position.y*.6);
    float r=(.16+u*.72)*(.27+.73*position.y);
    vec3 q=vec3(cos(a)*r,.92+u*(1.66+position.y*.96),sin(a)*r+.19);
    vec4 mv=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;
    gl_PointSize=(2.3+pow(position.y,9.)*7.)*px*(1.-u*.32);
    v=strength*smoothstep(0.,.08,u)*(1.-smoothstep(.49,1.,u))*(.36+.64*sin(time*4.+position.x*25.)*sin(time*4.+position.x*25.));
   }`,
  fragmentShader:`varying float v;void main(){vec2 p=2.*gl_PointCoord-1.;float r=dot(p,p);float a=(exp(-r*14.)+.4*exp(-r*4.))*(1.-smoothstep(.54,1.,r));gl_FragColor=vec4(1.,.73,.44,a*v);}`
 });
 const o=new T.Points(g,material);o.frustumCulled=false;return o;
}
export class Scene{
 constructor(canvas,callbacks={}){
  this.callbacks=callbacks;this.canvas=canvas;this.mode='tree';this.pal='rose';this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.world=new T.Scene();this.world.background=new T.Color('#05070f');
  this.camera=new T.PerspectiveCamera(37,1,.11,310);
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance'});
  if(!gl)throw new Error('WebGL 2 is unavailable');
  this.renderer=new T.WebGLRenderer({canvas,context:gl});
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.1;
  this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.lite=matchMedia('(max-width: 740px), (pointer: coarse)').matches;
  const lamps=[['#ffe4ca',2.40,[8,12,10]],['#b4c7ff',2.65,[-8,8,-11]],['#d4a4df',1.33,[1,2,9]],['#b98cf3',1.03,[.5,12,-5]]];
  this.world.add(new T.HemisphereLight('#ffeada','#472d4e',1.14));
  for(const [col,intensity,p] of lamps){const light=new T.DirectionalLight(col,intensity);light.position.set(...p);this.world.add(light);}
  this.envMap=studioEnvironment(this.renderer);this.world.environment=this.envMap.texture;this.world.environmentIntensity=.63;
  this.space=makeEnvironment(this.world,this.lite);
  this.tree=new T.Group();this.world.add(this.tree);
  // 实体圣诞树：程序化树枝 + 针叶（沿用 E:\shengdanshu 的形象），灯带、挂饰仍是本工程的。
  this.treeBody=new T.Group();this.treeBody.position.y=startY;this.tree.add(this.treeBody);
  this.solidTree=makeSolidTree(this.lite);this.treeBody.add(this.solidTree.group);
  this.measureProfile();
  this.lights=fairyLights(this.lite,k=>this.radiusAt(k));this.tree.add(this.lights.group);
  // 树前的暖色补光，把针叶从阴影里提出来。
  this.fill=new T.PointLight('#ffd8a6',300,60,2);this.fill.position.set(0,4,13);this.world.add(this.fill);
  // 侧光与冷调轮廓光：给树冠做出明暗层次，针叶不会糊成一片。
  const side=new T.PointLight('#ffe6b8',230,52,2);side.position.set(-8.5,7.5,11);this.world.add(side);
  const rim=new T.PointLight('#ffca8a',150,58,2);rim.position.set(7,9.5,-11);this.world.add(rim);
  this.points=makePoints(treeRows(this.lite?14000:26000));this.points.renderOrder=3;this.tree.add(this.points);
  this.points.visible=false;
  this.garland=garland(this.lite,k=>this.radiusAt(k));this.tree.add(this.garland.group);
  this.burstElements=referenceBurst(this.lite);this.tree.add(this.burstElements.group);
  this.topper=star();this.topper.group.scale.setScalar(.67);this.tree.add(this.topper.group);
  this.flare=starFlare();this.flare.position.y=startY+height+.57;this.world.add(this.flare);
  this.gallery=makeGallery(this.reduce,this.renderer);this.tree.add(this.gallery.root);
  this.jewels=new T.Group();this.tree.add(this.jewels);
  this.items=[];
  const rng=random(25680),bur=random(86147);
  const types=['bauble','bell','sock','wreath','ginger','cane','bauble','wreath','sock','ginger'];
  const count=this.lite?27:42;
  for(let i=0;i<count;i++){
   const t=.10+(i+.65)/count*.79, a=i*2.39996+(rng()-.5)*.52,r=this.radiusAt(t)*(.82+rng()*.15);
   const type=types[i%types.length];
   const o=ornament(type,i);
   const home=new T.Vector3(Math.cos(a)*r,startY+height*t,Math.sin(a)*r),end=burstTarget(bur,i);end.y=Math.max(-8.1,end.y);
   const boost=type==='wreath'?1.30:type==='ginger'?1.48:type==='cane'?1.12:1;
   const scale=(.65+rng()*.49)*(1.02-t*.24)*boost;
   o.position.copy(home);o.rotation.y=-a+1.57;this.jewels.add(o);
   this.items.push({o,home,end,scale,heading:-a+1.57,seed:rng()});
  }
  this.parcels=new T.Group();this.world.add(this.parcels);this.packages=[];this.packagePool=[];this.giftsKey='';
  this.stage=new T.Scene();this.stage.environment=this.envMap.texture;this.stage.environmentIntensity=.88;
  this.stageCamera=new T.PerspectiveCamera(37,1,.11,100);
  this.stage.add(new T.HemisphereLight('#c7d8ff','#6f354a',.72));
  for(const [rgb,power,p] of [['#ffdcbe',2.68,[-3.6,5,1.6]],['#9db6ff',1.71,[4,1.4,-5]],['#f5b879',1.86,[-1,3,-11]]]){
   const lamp=new T.DirectionalLight(rgb,power);lamp.position.set(...p);lamp.target.position.set(0,0,-8);this.stage.add(lamp,lamp.target);
  }
  this.veilScene=new T.Scene();
  this.veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
   uniforms:{amount:{value:0}},
   vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=vec4(position.xy,.9,1.);}',
   fragmentShader:'varying vec2 p;uniform float amount;void main(){float halo=exp(-dot(p,p)*2.5);gl_FragColor=vec4(mix(vec3(.027,.032,.069),vec3(.10,.075,.14),halo),amount*(.68+length(p)*.11));}'
  }));this.veil.frustumCulled=false;this.veilScene.add(this.veil);
  this.magic=giftMagic();
  this.meteors=meteorShower(this.world);this.wishLight=0;this.wishTarget=0;this.wishOffset=0;this.firstFrame=true;
  this.comet=entrance();this.world.add(this.comet);
  this.yaw=.29;this.yawGoal=.29;this.pitch=.19;this.pitchGoal=.19;this.zoom=1;this.zoomGoal=1;
  this.rotation=0;this.gestureSpinVelocity=0;this.gestureSpinTarget=0;
  this.gestureOrbit={active:false,lastX:0,lastY:0,lastAt:0,lastMoveAt:0};
  this.spread=0;this.intro=this.reduce?1:0;this.t=0;this.sizes={};this.chosen=null;
  this.ray=new T.Raycaster();this.mouse=new T.Vector2();this.cameraAt=new T.Vector3(0,.95,0);this.pointers=new Map();
  this.tintA=new T.Color(palettes.rose[0]);this.tintB=new T.Color(palettes.rose[1]);this.goalA=this.tintA.clone();this.goalB=this.tintB.clone();
  this.resize();new ResizeObserver(()=>{this.resize();this.forceFrame=true}).observe(canvas);
  this.bloom=makeBloom(this.renderer,this.lite);
  if(this.w&&this.h)this.bloom.setSize(this.w,this.h,this.dpr);
  preloadModels(['santa','deer','minitree','sock','sockgreen','teddy']);
  this.hookPointer();const clock=performance.now();this.previous=clock;this.start=clock;
  const frame=now=>{
   requestAnimationFrame(frame);
   if(document.hidden||(this.frozen&&!this.forceFrame)){this.previous=now;return}
   if(this.menuOpen&&!this.forceFrame&&now-this.previous<95)return;
   this.forceFrame=false;const dt=clamp((now-this.previous)/1000,.001,.15);this.previous=now;this.frame(now,dt);
  };
  requestAnimationFrame(frame);
 }
 resize(){
  this.w=this.canvas.clientWidth;this.h=this.canvas.clientHeight;if(!this.w||!this.h)return;
  this.aspect=this.w/this.h;this.camera.aspect=this.stageCamera.aspect=this.aspect;this.camera.updateProjectionMatrix();this.stageCamera.updateProjectionMatrix();
  const sizeChanged=this.mobile!==undefined&&this.mobile!==(this.w<=740);
  this.mobile=this.w<=740;
  this.dpr=Math.min(devicePixelRatio||1,this.lite?1.85:1.6,Math.sqrt(2400000/(this.w*this.h)));
  this.renderer.setPixelRatio(this.dpr);this.renderer.setSize(this.w,this.h,false);
  this.bloom?.setSize(this.w,this.h,this.dpr);
  this.dist=Math.max(33.5,this.h/this.w*(this.mobile?18.3:17.4))+(this.mobile?.7:0);
  // 散开时星云的纵向铺开比例：电脑端保持 1；竖屏按横向半宽换算纵向半宽，
  // 让手机上的粒子云在屏幕空间呈圆形星云，同时铺满整屏（直径约为原来的两倍）。
  const burstW=clamp(this.aspect*.72,.84,1.25);
  this.scatterHeight=this.aspect<.8?burstW*21*1.07/19.2:1;
  if(sizeChanged&&this.giftSettings){this.closeGift();this.setGifts(...this.giftSettings)}
 }
 hookPointer(){
  const surface=this.canvas;
  surface.addEventListener('pointerdown',e=>{
   if(e.button>0)return;
   if(!this.pointers.size){this.dragDistance=0;this.wasPinching=false}
   else this.wasPinching=true;
   this.pointers.set(e.pointerId,[e.clientX,e.clientY]);surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove',e=>{
   if(!this.pointers.has(e.pointerId)) { if(e.pointerType==='mouse')this.cursor(e);return }
   const before=this.pointers.get(e.pointerId),dx=e.clientX-before[0],dy=e.clientY-before[1];this.dragDistance+=Math.hypot(dx,dy);
   if(this.pointers.size>1){const other=[...this.pointers].find(([k])=>k!==e.pointerId)[1];const a=Math.hypot(before[0]-other[0],before[1]-other[1]),b=Math.hypot(e.clientX-other[0],e.clientY-other[1]);if(a>8)this.zoomGoal=clamp(this.zoomGoal*a/b,.76,1.38)}
   else if(this.dragDistance>5&&!this.wasPinching&&!this.chosen&&!this.gallery.selected){
    this.yawGoal-=dx*.0061;this.pitchGoal=clamp(this.pitchGoal+dy*.0048,.025,.62);
   }
   this.pointers.set(e.pointerId,[e.clientX,e.clientY]);
  });
  surface.addEventListener('pointerup',e=>{
   if(!this.pointers.delete(e.pointerId))return;
   if(this.dragDistance<7&&!this.wasPinching&&!this.pointers.size)this.click(e);
  });
  surface.addEventListener('pointercancel',e=>this.pointers.delete(e.pointerId));
  surface.addEventListener('wheel',e=>{e.preventDefault();if(this.chosen||this.gallery.selected)return;this.zoomGoal=clamp(this.zoomGoal+e.deltaY*.0008,.76,1.38)},{passive:false});
 }
 setMode(mode){this.mode=mode}
 setFrozen(value){this.frozen=value}
 setMenuOpen(value){this.menuOpen=value}
 startWish(){this.wishLight=3.9;this.wishTarget=1;this.meteors.burst(this.lite)}
 finishWish(){this.wishTarget=0;this.meteors.stop()}
 setPalette(p){if(palettes[p]){this.pal=p;this.goalA.set(palettes[p][0]);this.goalB.set(palettes[p][1])}}
 setPhotos(photos){this.gallery.update(photos)}
 setGifts(count,notes,foil,types={},seed=0){
  const key=JSON.stringify([count,notes,foil,types,seed,Boolean(this.mobile)]);if(key===this.giftsKey)return;
  this.giftSettings=[count,notes,foil,types,seed];
  this.giftsKey=key;
  for(const p of this.packages)this.parcels.remove(p.root);
  this.packages=[];
  const rng=random(74421), burst=random(5487);
  for(let i=0;i<count;i++){
   const row=count>12?i%2:0, lane=count>12?Math.floor(i/2):i, lanes=count>12?Math.floor((count+1-row)/2):count;
   const a=(lane+.27+row*.58)/lanes*TAU-.58,r=(this.mobile?4.35:4.88)+row*(this.mobile?1.58:1.86)+i%3*(this.mobile?.42:.56)+rng()*.2;
   const kind=types[i]||defaultGift(i,seed),gold=foil&&kind==='note';const scale=(.58+rng()*.34)*2;
   let itm=this.packagePool[i];
   if(itm&&itm.gold!==gold){disposePresent(itm);itm=null;}
   if(!itm){itm=present(i,gold);itm.gold=gold;this.packagePool[i]=itm;}
   itm.home=new T.Vector3(Math.sin(a)*r,-5.91+(rng()-.5)*.20,Math.cos(a)*r);
   itm.root.position.copy(itm.home);itm.root.rotation.y=a+.52;itm.root.scale.setScalar(scale);itm.hit.userData.gift=i;itm.note=notes[i]||'';itm.kind=kind;itm.yaw=a+.52;itm.pulse=rng()*TAU;
   itm.end=burstTarget(burst,i+3);itm.end.y=Math.max(-7.7,itm.end.y);
   if(gold&&!itm.halo){
    itm.halo=parcelGlow();
    itm.halo.scale.setScalar(1.25);
    itm.root.add(itm.halo);
   }
   this.parcels.add(itm.root);this.packages.push(itm);
  }
 }
 client(e){const r=this.canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2]}
 pickGifts(x,y){
  this.ray.setFromCamera(this.mouse.set(x,y),this.camera);
  return this.ray.intersectObjects(this.packages.filter(p=>p.root.visible).map(p=>p.hit),false)[0]?.object.userData.gift;
 }
 pickStar(x,y){
  const {sx,sy,show}=this.positions||{};return show>.54&&Math.hypot((x+1)*this.w*.5-sx,(1-y)*this.h*.5-sy)<(this.mobile?30:37);
 }
 cursor(e){
  if(this.chosen||this.gallery.selected){this.canvas.style.cursor='pointer';return}
  if(this.t-(this.lastHover||0)<.075)return;
  this.lastHover=this.t;
  const [x,y]=this.client(e);
  this.canvas.style.cursor=this.pickStar(x,y)||this.gallery.hitTest(this.camera,x,y)||this.pickGifts(x,y)!=null?'pointer':'grab';
 }
 click(e){
  const [x,y]=this.client(e);
  if(this.chosen){
   const gift=this.chosen;
   this.ray.setFromCamera(this.mouse.set(x,y),this.stageCamera);
   const hit=this.ray.intersectObject(gift.box.hit,false).length>0;
   if(gift.clock<.57&&!hit)return;
   if(hit&&!gift.open)this.openGift();
   if(!hit&&!(gift.open&&Math.abs(x)<.28&&Math.abs(y)<.51))this.closeGift();
   return;
  }
  if(this.gallery.selected){if(!this.gallery.hitTest(this.camera,x,y,true))this.selectPhoto(null);return}
  if(this.pickStar(x,y)){this.callbacks.onStar?.();return}
  const photo=this.gallery.hitTest(this.camera,x,y);
  if(photo){this.selectPhoto(photo);return}
  const gift=this.pickGifts(x,y);
  if(gift!=null){this.focusGift(gift);return}
  this.callbacks.onInteract?.();
 }
 selectPhoto(id){this.gallery.select(id);this.callbacks.onPhoto?.(this.gallery.selected)}
 focusGift(i){
  if(!this.packages[i])return;this.closeGift(true);this.selectPhoto(null);
  const ref=this.packages[i],box=present(i,ref.gold);
  if(ref.gold){box.halo=parcelGlow();box.halo.scale.setScalar(1.55);box.root.add(box.halo);}
  const pos=ref.root.getWorldPosition(new T.Vector3());
  this.camera.worldToLocal(pos);
  box.root.position.copy(pos);box.root.rotation.set(.22,.64,.045);box.root.scale.setScalar(ref.root.scale.x);
  this.stage.add(box.root);this.chosen={i,box,reference:ref,open:false,lid:0,rise:0,clock:0,start:performance.now()};
  ref.root.visible=false;
  this.callbacks.onGift?.(i,'closed',ref.note,ref.kind);
 }
 openGift(){
  const c=this.chosen;if(!c||c.open)return;
  c.contents=giftContents(c.reference.kind,c.reference.note,c.i);c.box.root.add(c.contents,this.magic);c.contents.visible=false;
  c.open=true;c.age=this.t;this.callbacks.onGift?.(c.i,'open',c.reference.note,c.reference.kind);
 }
 closeGift(silent=false){
  const c=this.chosen;if(!c)return;
  this.stage.remove(c.box.root);this.magic.removeFromParent();if(c.contents)disposeContents(c.contents);disposePresent(c.box);
  c.reference.root.visible=true;this.chosen=null;this.grabShift=0;if(!silent)this.callbacks.onGift?.(null,null,'');
 }
 // 手势捏合：光圈落在哪个礼盒或照片上就抓哪一个。
 grabAt(x,y){
  if(this.chosen){this.openGift();return 'gift'}
  if(this.gallery.selected)return 'photo';
  const gift=this.pickGifts(x,y);
  if(gift!=null){this.focusGift(gift);this.openGift();return 'gift'}
  const photo=this.gallery.hitTest(this.camera,x,y);
  if(photo){this.selectPhoto(photo);return 'photo'}
  return null;
 }
 grabMove(nx){if(this.chosen)this.grabShift=clamp((nx-.5)*3.2,-1.9,1.9)}
 // 散开后的手掌方向控制：左右移动给出绕树角速度，上下移动调整相机俯仰。
 orbitByGesture(nx,ny){
  if(this.mode!=='scatter'||this.spread<.72)return false;
  const now=performance.now(),s=this.gestureOrbit;
  if(!s.active||now-s.lastAt>260){
   s.active=true;s.lastX=nx;s.lastY=ny;s.lastAt=now;s.lastMoveAt=now;
   return true;
  }
  const elapsed=Math.max(.016,Math.min(.18,(now-s.lastAt)/1000));
  const dx=nx-s.lastX,dy=ny-s.lastY;
  if(Math.abs(dx)>.0015){
   const angular=clamp(dx/elapsed*2.45,-3.4,3.4);
   this.gestureSpinTarget=lerp(this.gestureSpinTarget,angular,.38);
  }
  if(Math.abs(dy)>.0015)this.pitchGoal=clamp(this.pitchGoal-dy*.58,.025,.62);
  s.lastX=nx;s.lastY=ny;s.lastAt=now;s.lastMoveAt=now;
  return true;
 }
 endGestureOrbit(){this.gestureOrbit.active=false;this.gestureOrbit.lastMoveAt=0}
 grabEnd(){
  if(this.chosen)this.closeGift();
  if(this.gallery.selected)this.selectPhoto(null);
 }
 frame(now,dt){
  const elapsed=(now-this.start)/1000;
  if(!this.reduce)this.t+=dt;
  const t=this.t, px=this.dpr;
  this.intro=this.reduce?1:smoothstep(elapsed,.20,2.55);
  this.yaw=damp(this.yaw,this.yawGoal,6,dt);this.pitch=damp(this.pitch,this.pitchGoal,6,dt);this.zoom=damp(this.zoom,this.zoomGoal,5,dt);
  const opening=1-this.intro;
  const orbit=this.yaw+.20*opening, pitch=this.pitch+.052*opening;
  const d=this.dist*this.zoom*(1+.115*opening);
  this.camera.position.set(Math.sin(orbit)*d*Math.cos(pitch),this.cameraAt.y+d*Math.sin(pitch),Math.cos(orbit)*d*Math.cos(pitch));
  this.wishOffset=damp(this.wishOffset,this.wishTarget?this.mobile?.125:.38:0,3.9,dt);
  if(this.w!==this.lastViewW||this.h!==this.lastViewH||Math.abs(this.wishOffset-(this.lastWishOffset??-1))>.0002){
   this.camera.setViewOffset(this.w,this.h,this.w*this.wishOffset*.5,0,this.w,this.h);
   this.lastWishOffset=this.wishOffset;this.lastViewW=this.w;this.lastViewH=this.h;
  }
  this.camera.lookAt(this.cameraAt);this.camera.updateMatrixWorld();
  this.space.frame(t,px);
  this.meteors.frame(this.camera,dt);
  this.comet.visible=!this.reduce&&elapsed<2;this.comet.material.uniforms.age.value=elapsed/1.35;this.comet.material.uniforms.px.value=px;
  this.spread=damp(this.spread,this.mode==='scatter'?1:0,this.mode==='scatter'?7.6:5.9,dt);
  if(this.mode==='scatter'&&this.spread>.999)this.spread=1;if(this.mode!=='scatter'&&this.spread<.0007)this.spread=0;
  this.tintA.lerp(this.goalA,1-Math.exp(-dt*5));this.tintB.lerp(this.goalB,1-Math.exp(-dt*5));
  const burstWidth=clamp(this.aspect*.72,.84,1.25);
  const burstHeight=this.scatterHeight||1;
  // 竖屏时按屏幕比例放大纵向，星云铺满整屏而不是挤成一小团。
  const burstY=y=>1.5+(y-1.5)*burstHeight;
  // 系统开启“减少动态效果”时仍保留用户主动用手势控制的旋转，只关闭自动空转。
  const gestureTurning=this.mode==='scatter'&&this.spread>.72&&performance.now()-this.gestureOrbit.lastMoveAt<170;
  this.gestureSpinVelocity=damp(this.gestureSpinVelocity,gestureTurning?this.gestureSpinTarget:0,gestureTurning?10:3.2,dt);
  this.gestureSpinTarget=damp(this.gestureSpinTarget,0,gestureTurning?4.6:8,dt);
  const rotation=this.rotation+dt*((this.reduce?0:.095)+this.gestureSpinVelocity);this.rotation=rotation;this.tree.rotation.y=rotation;
  this.burstElements.frame(t,this.spread,burstWidth,px,burstHeight);
  this.space.setBurst(this.spread);
  const a=this.points.material.uniforms;
  a.time.value=t;a.pixels.value=px*(this.mobile?1.12:1.18);a.spread.value=this.spread;a.burstWidth.value=burstWidth;a.tintA.value.copy(this.tintA);a.tintB.value.copy(this.tintB);a.reveal.value=this.intro;
  this.fadeTree(this.spread);
  const l=this.lights.points.material.uniforms;
  l.time.value=t;l.pixels.value=px*(this.mobile?1.12:1.18);l.reveal.value=this.intro*(1-smoothstep(this.spread,.04,.48));
  const show=smoothstep(this.intro,.35,.96);
  this.garland.group.visible=show>.01;this.topper.group.visible=show>.035;
  this.garland.group.scale.setScalar(.93+.07*show);
  for(const p of [this.garland.points,this.topper.glow]){const u=p.material.uniforms;u.time.value=t;u.pixels.value=px;u.reveal.value=show;u.audio.value=.045}
  this.topper.mesh.rotation.y=Math.sin(t*.54)*.7;this.topper.mesh.rotation.z=Math.sin(t*.61)*.085;
  this.wishLight=damp(this.wishLight,this.wishTarget*.96,3.5,dt);
  this.topper.lamp.intensity=(4.7+this.wishLight*10)*show;
  this.flare.scale.setScalar(1+this.wishLight*.33);
  this.flare.quaternion.copy(this.camera.quaternion);this.flare.children[0].material.uniforms.strength.value=show*(.89+this.wishLight*1.15);this.flare.children[0].material.uniforms.time.value=t;
  this.jewels.visible=this.intro>.14;
  const jewelry=smoothstep(this.intro,.21,.91);
  for(const {o,home,end,scale,heading,seed} of this.items){
   o.position.set(lerp(home.x,end.x*burstWidth,this.spread),lerp(home.y,burstY(end.y),this.spread)+Math.sin(this.spread*Math.PI)*.64,lerp(home.z,end.z,this.spread));
   o.rotation.set(this.spread*seed*3,heading+this.spread*(seed-.5)*4,Math.sin(t*1.12+seed*26)*.10+this.spread*(seed-.5)*3);
   o.scale.setScalar(Math.max(.001,scale*jewelry));
  }
  this.parcels.visible=this.intro>.35;this.parcels.rotation.y=rotation;
  for(const p of this.packages){
   p.root.visible=(!this.chosen||p!==this.chosen.reference)&&this.parcels.visible;
   const {home,end}=p,f=this.spread;
   p.root.position.set(lerp(home.x,end.x*burstWidth,f),lerp(home.y,burstY(end.y),f)+Math.sin(f*Math.PI)*1.1+Math.sin(t*.75+p.pulse)*f*.28,lerp(home.z,end.z,f));
   p.root.rotation.set(f*(Math.sin(p.pulse)*1.49+Math.sin(t*.62+p.pulse)*.16),p.yaw+f*(p.pulse+Math.sin(t*.49)*.26),f*Math.cos(p.pulse)*1.64);
   if(p.halo){
    const u=p.halo.children[0].material.uniforms;p.halo.position.y=.55;p.halo.position.z=-.25;
    p.halo.quaternion.copy(p.root.quaternion).invert().multiply(this.camera.quaternion);
    p.halo.children[0].rotation.z=t*.28+p.pulse;
    u.strength.value=1.15+.22*Math.sin(t*2.1+p.pulse);u.time.value=t;
   }
  }
  this.gallery.root.visible=this.intro>.39;
  if(this.gallery.root.visible)this.gallery.frame(this.camera,t,dt,this.tree.rotation.y,this.spread,burstWidth,burstHeight);
  if(this.chosen){
   const g=this.chosen;g.clock=(now-g.start)/1000;
   const lift=smoothstep(g.clock,0,.67);
   const z=this.mobile?-9.6:-9.25, dest=tmp.set((this.grabShift||0)*(g.open?.55:.8),g.open?-1.48:-.71,z);
   const speed=this.reduce||g.clock>1.1?1:1-Math.exp(-dt*(lift<.6?8:10));
   g.box.root.position.lerp(dest,speed);g.box.root.scale.setScalar(damp(g.box.root.scale.x,this.mobile?.97:1.05,6,dt));
   g.box.root.rotation.y=damp(g.box.root.rotation.y,(g.open?.18:.45)+Math.sin(t*.9)*.055,5.5,dt);
   g.box.root.rotation.x=damp(g.box.root.rotation.x,g.open?.075:.22,5,dt);
   g.box.root.rotation.z=damp(g.box.root.rotation.z,g.open?-.063:.035,5,dt);
   if(g.box.halo){
    const halo=g.box.halo;halo.position.set(0,.58,-1.05);
    halo.quaternion.copy(g.box.root.quaternion).invert();
    halo.children[0].rotation.z=t*.3;
    halo.children[0].material.uniforms.time.value=t;
    halo.children[0].material.uniforms.strength.value=1.5+.22*Math.sin(t*2.1);
   }
   if(g.open){
    g.lid=damp(g.lid,1,this.reduce?80:6,dt);
   g.box.lid.rotation.x=-.95*g.lid;
   // 盒子较高，除了翻盖再整体抬一点，像真的把盖子端起来。
   g.box.lid.position.y=(g.box.lid.userData.y0||0)+g.lid*(this.mobile?.30:.36);
    g.rise=damp(g.rise,g.lid>.46?1:0,this.reduce?90:4.7,dt);
    const p=g.contents;p.visible=g.rise>.05;
    const kind=g.reference.kind,note=kind==='note',figure=kind!=='apple'&&!note;
    p.position.set(0,.55+g.rise*(note?1.44:figure?1.75:1.55)+Math.sin(t*1.6)*.058*g.rise,.07+g.rise*.48);
    p.scale.setScalar(.36+(note?(this.mobile?.45:.60):figure?.56:.47)*g.rise);
    p.rotation.set(note?-.08:figure?.04:.16,note?-.12+Math.sin(t*.91)*.095:figure?Math.sin(t*.59)*.37:t*.38,.043+Math.sin(t*.95)*.062);
    const u=this.magic.material.uniforms;u.time.value=1.5+Math.max(0,t-g.age);u.strength.value=g.lid*(.53+.47*Math.exp(-Math.max(0,t-g.age)*.58));u.px.value=px;
   }
  }
  if(this.chosen){
   this.parcels.visible=false;this.gallery.root.visible=false;
  }
  this.world.updateMatrixWorld();
  tmp.set(0,startY+height+.57,0).project(this.camera);
  this.positions={sx:(tmp.x+1)*this.w*.5,sy:(1-tmp.y)*this.h*.5,show};
  this.callbacks.onPosition?.(this,t);
  this.bloom.render(this.world,this.camera);
  this.renderer.autoClear=false;
  if(this.chosen){
   this.veil.material.uniforms.amount.value=smoothstep(this.chosen.clock,0,.51)*.91;
   this.renderer.render(this.veilScene,this.stageCamera);this.renderer.clearDepth();this.renderer.render(this.stage,this.stageCamera);
  }
  this.renderer.autoClear=true;
  if(this.firstFrame&&this.intro>.72){this.firstFrame=false;this.callbacks.onReady?.()}
 }

// 按树的实际顶点逐层量出树冠半径，灯带、挂饰、小灯都贴着这个轮廓走，避免浮在树外面。
// 取每层 93% 分位而不是最大值：零星的翘枝不会把灯带顶到树冠外面。
 measureProfile(){
  const buckets=30,lists=Array.from({length:buckets},()=>[]),v=new T.Vector3();
  this.treeBody.updateWorldMatrix(true,true);
  this.treeBody.traverse(node=>{
   if(!node.isMesh)return;
   const pos=node.geometry.attributes.position;
   for(let i=0;i<pos.count;i+=3){
    v.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld);
    const k=(v.y-startY)/height;
    if(k<0||k>=1)continue;
    lists[Math.min(buckets-1,Math.floor(k*buckets))].push(Math.hypot(v.x,v.z));
   }
  });
  const prof=lists.map(list=>{
   if(!list.length)return 0;
   list.sort((a,b)=>a-b);
   return list[Math.min(list.length-1,Math.floor(list.length*.93))];
  });
  this.profile=prof.map((r,i)=>{
   const a=prof[Math.max(0,i-1)],b=prof[Math.min(buckets-1,i+1)],ref=(a+b)*.5*1.16;
   return ref>0?Math.min(r,ref):r;
  });
 }
 radiusAt(k){
  if(!this.profile)return widthAt(k);
  const n=this.profile.length,f=Math.max(0,Math.min(1,k))*(n-1),i=Math.floor(f),j=Math.min(n-1,i+1),t=f-i;
  return (this.profile[i]*(1-t)+this.profile[j]*t)*.99;
 }
// 实体树在“散开”时淡出消失，灯带和挂饰继续留在原位飞散。
 fadeTree(spread){
  this.points.visible=false;
  if(!this.treeMaterials)this.treeMaterials=this.solidTree.materials.map(material=>({material,opacity:material.opacity??1}));
  const fade=1-smoothstep(spread,.04,.52);
  const fading=fade<.999;
  for(const {material,opacity} of this.treeMaterials){
   // transparent 会影响着色器程序的编译分支，切换时必须标记 needsUpdate，
   // 否则散开再聚合回来仍沿用透明版本的程序，颜色会跟初始状态不一致。
   if(material.transparent!==fading){material.transparent=fading;material.needsUpdate=true}
   material.opacity=fading?opacity*fade:opacity;
   material.depthWrite=true;
  }
  this.treeBody.visible=fade>.02;
 }
}
