import * as T from 'three';
import {random} from './random.js';
const MAX=16,SEG=13,V=SEG*6;
export function meteorShower(scene){
 const geo=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(MAX*V*3),3).setUsage(T.DynamicDrawUsage);
 const style=new T.BufferAttribute(new Float32Array(MAX*V*4),4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',position);geo.setAttribute('trail',style);
 const mat=new T.ShaderMaterial({toneMapped:false,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 vertexShader:`attribute vec4 trail;varying vec4 p;void main(){p=trail;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec4 p;void main(){
  float t=p.x,d=abs(p.y),broken=.77+.23*pow(.5+.5*sin(t*72.+p.w*28.),2.);
  float flame=exp(-d*d*17.)*(1.-smoothstep(.71,1.,t))*exp(-t*2.6)*broken;
  float fine=exp(-d*d*83.)*exp(-t*4.8)*1.58;
  float head=exp(-pow(t*17.,2.)-pow(d*3.6,2.))*1.72;
  float halo=exp(-d*d*3.4)*exp(-t*5.3)*.62;
  vec3 col=mix(vec3(.49,.68,1.),vec3(1.,.64,.39),fract(p.w*3.8));
  col=mix(col,vec3(.99,.98,.94),min(1.,head+.40*fine));
  float a=(flame*.82+fine+head+halo)*p.z;
  if(a<.009)discard;gl_FragColor=vec4(col,a);
 }`});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=2;scene.add(mesh);
 const v=new T.Vector3(),tip=new T.Vector3(),base=new T.Vector3(),side=new T.Vector3(),eye=new T.Vector3(),move=new T.Vector3(),edge=new T.Vector3();
 let rng,entries=[],age=0,next=0,active=false,lite=false,stopAt=0;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function emit(camera,hero=false){
  const q=rng(),z=28+rng()*78,life=hero?.84:.31+rng()*.65,h=Math.tan(camera.fov*Math.PI/360),w=h*camera.aspect;
  const x=hero?.75:.30+rng()*1.34,y=hero?.89:.28+rng()*.91;
  const origin=new T.Vector3(x*z*w,y*z*h,-z).applyMatrix4(camera.matrixWorld);
  const velocity=new T.Vector3(-z*w*(hero?.96:.52+rng()*.82),-z*h*(hero?1.03:.64+rng()*.72),z*(.014+rng()*.033)).applyQuaternion(camera.quaternion);
  entries.push({origin,velocity,life,started:age,tail:hero?.26:.083+rng()*.22,seed:rng(),bright:hero?1.35:.30+q*.95,width:(hero?.0014:.00028+q*.0009)*z,z,flash:hero||q>.89});
 }
 function burst(isLite){
  rng=random(Math.floor(performance.now())||5);entries=[];age=0;next=.14;lite=isLite;active=!reduce;stopAt=0;mesh.visible=!reduce;
 }
 function stop(){if(active){active=false;stopAt=age}}
 function sample(p,u,out){
  return out.copy(p.origin).addScaledVector(p.velocity,u*(1-.13*u/p.life));
 }
 function frame(camera,dt){
  if(!mesh.visible)return;age+=Math.min(dt,.095);
  if(active&&age>=next&&entries.length<MAX){
   emit(camera,next===.14);
   next=age+(lite?.18:.105)+rng()*(lite?.41:.32)+(rng()<.20?.37:0);
  }
  let total=0;
  entries=entries.filter(p=>age-p.started<p.life+p.tail*.92);
  if(!active&&!entries.length){mesh.visible=false;return}
  for(const p of entries){
   const lived=age-p.started,passed=Math.min(lived,p.life),lost=Math.max(0,lived-p.life);
   if(lost>p.tail)continue;
   sample(p,passed,tip);eye.subVectors(tip,camera.position).normalize();
   move.copy(p.velocity).normalize();side.crossVectors(move,eye).normalize();
   const t1=Math.min(lived,p.tail)*Math.max(.08,1-lost/p.tail);
   if(t1<.007)continue;
   for(let seg=0;seg<SEG;seg++){
    const f=seg/SEG,g=(seg+1)/SEG;
    for(const [d,s] of [[f,-1],[f,1],[g,1],[f,-1],[g,1],[g,-1]]){
     const at=Math.max(0,passed-d*t1),m=at/p.life;
     sample(p,at,base);
     const flare=p.flash?1+.66*Math.exp(-((m-.40)*(m-.40))/.013):1;
     const flick=.78+.22*Math.sin(at*88+p.seed*25)**2;
     const shade=Math.min(1,m*13)*Math.pow(Math.max(0,1-m),.52)*p.bright*flare*flick*Math.exp(-lost/(p.tail*.29+.012))*(active?1:Math.exp(-Math.max(0,age-stopAt)*.4));
     const width=p.width*(.65+d*.80)*(1+d*p.seed);
     edge.copy(side).multiplyScalar(s*width);
     v.copy(base).add(edge);position.setXYZ(total,v.x,v.y,v.z);style.setXYZW(total,d,s,shade,p.seed);total++;
    }
   }
  }
  geo.setDrawRange(0,total);position.needsUpdate=style.needsUpdate=true;
 }
 return {burst,stop,frame,clear(){active=false;mesh.visible=false;}};
}
