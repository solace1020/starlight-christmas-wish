import * as T from 'three';
import {random} from './random.js';
const TAU=Math.PI*2;
export function makeEnvironment(scene,lite){
 const bg=new T.TextureLoader().load('./public/nebula.png');
 bg.anisotropy=4;bg.wrapS=T.RepeatWrapping;
 const sky=new T.Mesh(new T.SphereGeometry(265,28,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,toneMapped:false,
  uniforms:{nebula:{value:bg},ready:{value:0},burst:{value:0}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`
   varying vec3 v;uniform sampler2D nebula;uniform float ready,burst;
   void main(){vec3 d=normalize(v);
   vec2 uv=vec2(.5+atan(d.z,d.x)/6.283185,.5+asin(clamp(d.y,-1.,1.))/3.141593);
   vec3 raw=texture2D(nebula,uv).rgb;
   // 压低蓝紫星云，做更深邃的宇宙底色。
   raw=pow(max(raw,vec3(0.)),vec3(1.14))*.62;
   float lum=dot(raw,vec3(.32,.52,.16));
   raw=mix(vec3(lum*.92,lum*.88,lum*.98),raw,.62);
   vec3 skyColor=mix(vec3(.006,.009,.018),raw,ready);
   float arc=d.y+.105+.17*sin(d.x*3.8+.45)+d.x*.10;
   float arc2=arc-.11-.07*sin(d.x*6.3);
   float folds=.67+.33*sin(d.x*29.+arc*16.)*sin(d.x*29.+arc*16.);
   float window=exp(-d.x*d.x*3.3)*smoothstep(.35,.83,-d.z);
   skyColor+=burst*window*(vec3(.023,.25,.22)*exp(-abs(arc)*39.)*folds+vec3(.028,.11,.15)*exp(-abs(arc2)*23.)*.85);
   gl_FragColor=vec4(pow(max(skyColor,vec3(0.)),vec3(2.2)),1.);}
  `
 }));
 sky.renderOrder=-20;scene.add(sky);
 const rng=random(45341);
 function cloud(count,kind){
  const p=[],seed=[],shade=[];
  for(let i=0;i<count;i++){
   const a=rng()*TAU, w=rng(), v=rng(), k=rng(), j=rng(), f=rng();
   if(kind===0){
    const yy=2*w-1, rr=Math.sqrt(1-yy*yy), d=72+v*137;
    p.push(Math.cos(a)*rr*d,yy*d,Math.sin(a)*rr*d);
    const sw=[[.80,.87,1],[.90,.95,1],[1,.91,.74],[1,.86,.90],[.84,.99,.95]][Math.floor(f*5)];
    shade.push(...sw);
   }else if(kind===1){
    const r=w<.60?1.05+Math.pow(v,.72)*25.4:11+Math.pow(v,.79)*55.5;
    const phase=a+r*.27,kink=(j-.5)*.64, spiral=.65+.35*Math.cos(phase*3);
    p.push(Math.cos(a)*r,-5.97+(k-.45)*(.25+r*.041)+Math.sin(phase*2)*.19,Math.sin(a)*r*.89);
    shade.push(1,.64+.30*f,.30+.42*f);
    seed.push(k,j,kink*.5+.5,Math.max(.14,spiral)*(1-r/82));
    continue;
   }else{
    p.push((w-.5)*58,(v-.43)*29,(k-.55)*49);
    shade.push(f<.45?.48:.84,f<.45?.62:.63,f<.45?1:.82);
   }
   seed.push(k,j,f,1);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(p,3));geom.setAttribute('vSeed',new T.Float32BufferAttribute(seed,4));geom.setAttribute('tint',new T.Float32BufferAttribute(shade,3));
  const points=new T.Points(geom,new T.ShaderMaterial({
   uniforms:{time:{value:0},px:{value:1},kind:{value:kind}},
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
   vertexShader:`
     uniform float time,px,kind;attribute vec4 vSeed;attribute vec3 tint;varying vec4 v;varying vec3 c;
     void main(){vec3 p=position;float k=vSeed.x,j=vSeed.y;float d=length(position.xz);
      if(kind==1.){float a=time*(.025/(1.+d*.034));float cs=cos(a),sn=sin(a);p.xz=mat2(cs,-sn,sn,cs)*p.xz;p.y+=sin(time*.33+k*21.+d*.38)*.14;}
      if(kind==2.){p+=vec3(sin(time*.20+k*12.)*.48,cos(time*.29+j*15.)*.52,cos(time*.23+k*18.)*.49);}
      vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
      float tw=.18+.82*pow(.5+.5*sin(time*(.76+k*2.4)+j*62.),3.2);
      float glint=step(kind==1.?.990:.966,k);
      float depth=max(2.,-eye.z);
      float radius=kind==0.?(1.48+k*k*k*2.88+glint*(7.5+j*8.6))*(.89+tw*.16):kind==1.?(1.35+pow(k,2.7)*4.15+glint*9.2)*clamp(43./depth,.48,1.92):(1.2+k*k*4.55)*clamp(26./depth,.20,2.4);
      if(kind==2.)tw*=smoothstep(1.5,7.,depth)*.70;
      if(kind==1.)tw*=vSeed.w*(.64+.46*smoothstep(5.,23.,depth));
      gl_PointSize=clamp(radius*px,1.,kind==0.?22.:34.);v=vec4(tw,glint,kind,j);c=tint;
     }`,
   fragmentShader:`
    varying vec4 v;varying vec3 c;
    void main(){vec2 q=2.*gl_PointCoord-1.;float angle=v.w*1.57;float s=sin(angle),c0=cos(angle);vec2 p=abs(mat2(c0,-s,s,c0)*q);float rr=dot(p,p);float core=exp(-rr*18.),halo=exp(-rr*4.4)*(1.-smoothstep(.5,1.,rr));
     float shine=v.y*(exp(-p.x*29.-p.y*3.2)+exp(-p.y*31.-p.x*4.3))*(.72+v.x*.58)*(1.-smoothstep(.6,1.,max(p.x,p.y)));
     if(v.y>.5&&v.w>.65){vec2 f=abs(vec2(q.x+q.y,q.y-q.x)*.707);shine+=exp(-f.x*33.-f.y*8.)*.34+exp(-f.y*33.-f.x*8.)*.34;}
     float a=(core*.85+halo*.39+shine)*v.x;
     if(a<.012)discard;gl_FragColor=vec4(c*(.79+core*.38),a*(v.z==0.?1.22:v.z==1.?1.62:.81));}
   `
  }));
  points.frustumCulled=false;points.renderOrder=kind===0?-18:kind===1?-9:5;scene.add(points);return points;
 }
 const fields=[cloud(lite?11800:20000,0),cloud(lite?24000:46000,1),cloud(lite?320:720,2)];
 const glow=new T.Mesh(new T.PlaneGeometry(168,168),new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,uniforms:{burst:{value:0}},
  vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 p;uniform float burst;
  void main(){float r=length(p),a=atan(p.y,p.x);float fil=.60+.40*cos(3.*a+r*21.);float v=exp(-2.55*r)*(1.-smoothstep(.57,.99,r))*smoothstep(0.,.10,r);
  float flash=exp(-r*10.)*smoothstep(0.,.03,r)*burst*.82;
  gl_FragColor=vec4(vec3(.92,.60,.22)*.58,(v*(.11+fil*.16)+exp(-pow((r-.29)*13.,2.))*.03+flash)*.72);}
  `
 }));
 glow.rotation.x=-Math.PI*.5;glow.position.y=-6.25;glow.renderOrder=-14;scene.add(glow);
 return {setBurst(s){sky.material.uniforms.burst.value=s;glow.material.uniforms.burst.value=s},frame(t,px){if(bg.image)sky.material.uniforms.ready.value=1;for(const f of fields){const u=f.material.uniforms;u.time.value=t;u.px.value=px}}};
}
export function studioEnvironment(renderer){
 const scene=new T.Scene();scene.background=new T.Color('#080e1c');
 const panel=(w,h,p,col,power)=>{
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(power),side:T.DoubleSide}));
  m.position.set(...p);m.lookAt(0,0,0);scene.add(m);
 };
 panel(8,6,[-6,5,5],'#fff0d7',4.0);panel(3.6,7,[5,1,4],'#8caaf9',2.2);
 panel(.7,7,[-1,5,-5],'#ffffff',7);panel(2.5,6,[5,-2,-4],'#d69be1',3.1);panel(7,4,[0,-6,1],'#c97343',.85);
 const gen=new T.PMREMGenerator(renderer);const rt=gen.fromScene(scene,.035, .1, 25);
 scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});gen.dispose();return rt;
}
export function starFlare(){
 const make=(size,frag)=>{
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,toneMapped:false,blending:T.AdditiveBlending,
   uniforms:{strength:{value:0},time:{value:0}},
   vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 p;uniform float strength,time;'+frag});
  return new T.Mesh(new T.PlaneGeometry(size,size),mat);
 };
 const g=new T.Group();
 g.add(make(9,`void main(){float d=length(p),a=atan(p.y,p.x);float theta=a-.29;
  float s=pow(max(0.,cos(theta*5.)),21.)+pow(max(0.,cos((a+.18)*4.)),36.)*.44;
  float ray=s*exp(-d*4.)*(1.-smoothstep(.45,.98,d))*(.62+.38*sin(time*1.7+a*4.)*.5);
  float line=exp(-abs(p.y)*145.)*exp(-abs(p.x)*5.2)*.31+exp(-abs(p.x)*156.)*exp(-abs(p.y)*8.)*.37;
  float aura=exp(-d*10.)*.68+exp(-d*4.)*.087;
  gl_FragColor=vec4(mix(vec3(1.,.54,.20),vec3(1.,.91,.70),exp(-d*7.)),(ray*.59+line+aura)*strength*(1.-smoothstep(.78,1.,d)));
 }`));
 g.renderOrder=12;return g;
}
export function parcelGlow(){
 const material=new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false,
  uniforms:{strength:{value:1},time:{value:0}},
  vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 p;uniform float strength,time;
   void main(){float r=length(p*vec2(.89,1.11));float fade=1.-smoothstep(.40,.98,r);
   float glow=(.34*exp(-r*3.4)+.17*exp(-r*r*1.7))*fade;
   float angle=atan(p.y,p.x);float spin=angle+time*.35;
   float rays=pow(abs(cos(spin*4.+.6)),12.)*exp(-r*2.9)*fade*.17;
   float rays2=pow(abs(cos(spin*2.-.4)),24.)*exp(-r*2.1)*fade*.21;
   float core=exp(-r*r*30.)*fade*.34;
   gl_FragColor=vec4(mix(vec3(1.,.50,.10),vec3(1.,.90,.60),exp(-r*2.4)),(glow+rays+rays2+core)*strength);}
  `
 });
 const root=new T.Group(),m=new T.Mesh(new T.PlaneGeometry(5.8,5.8),material);
 root.add(m);return root;
}
