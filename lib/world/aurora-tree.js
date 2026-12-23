import * as T from 'three';
import {random} from './random.js';

// 圣诞树粒子：仅在缺少实体树模型时作为兜底外观使用。
const TAU = Math.PI * 2
const startY = -5.5
const height = 13.1
const radius = 5.15
const color = value => new T.Color(value)
function widthAt(t) { return radius * Math.pow(Math.max(0, 1-t), .82) * (.85+.15*Math.min(1,t*10)) }

function burstTarget(rng,index=0) {
  const arm=index%9, t=Math.pow(rng(),.7);
  const a=arm/9*TAU+.19+Math.sin(arm*2.4)*.28+t*(arm%2===0?.83:-.77)+(rng()-.5)*(.38+t*.31);
  const dist=(5+t*(21+7*Math.sin(arm*2.6)**2))*(.71+rng()*.30);
  const y=2.0+Math.sin(a)*dist*.88+(rng()-.5)*(2.4+t*4.2);
  return new T.Vector3(Math.cos(a)*dist,y,(rng()-.5)*22+(arm%3-1)*4+Math.sin(t*TAU+arm)*4);
}

const pointVertex=`
  uniform float time;
  uniform float spread;
  uniform float floating;
  uniform float burstWidth;
  uniform float pixels;
  uniform float audio;
  uniform float garland;
  uniform float reveal;
  uniform vec3 tintA, tintB;
  attribute float pigment;
  attribute vec3 drift;
  attribute vec3 color;
  attribute float seed;
  attribute float size;
  attribute float kind;
  varying vec3 vColor;
  varying float vKind;
  varying float vBurst;
  varying float vReveal;
  varying float vPulse;
  void main(){
    float s=seed*6.283185;
    vec3 target=position+drift;
    target.x*=burstWidth;
    float expansion=mix(floating*.76,1.,spread);
    vec3 p=mix(position,target,expansion);
    p+=expansion*vec3(sin(time*.61+s)*.61,cos(time*.48+s)*.56,sin(time*.54+s)*.62);
    vReveal=smoothstep(.05,.36,reveal-(position.y+5.5)*.037);
    float wave=.5+.5*sin(time*(1.3+seed*3.)+s*4.);
    vBurst=smoothstep(0.06,.78,spread);
    float chase=pow(.5+.5*sin(position.y*1.58-time*1.85),3.);
    float sparkle=mix(.58+.83*pow(wave,2.7),.93+.21*wave+.23*chase,garland);
    vec3 base=pigment<.01?color:mix(tintA,tintB,pow(pigment,2.08))*length(color);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    float front=.64+.44*smoothstep(-5.,4.,(modelMatrix*vec4(p,1.)).z);
    float hue=fract(seed*68.14);
    vec3 ash=mix(base,mix(tintA,tintB,smoothstep(.64,1.,hue))*.94,.49);
    if(hue>.87)ash=mix(ash,vec3(.94,.49,.19),.62);
    if(hue<.19)ash=mix(ash,vec3(.22,.52,.83),.54);
    vColor=mix(base*front,ash,vBurst)*sparkle;
    vPulse=pow(wave,5.); vKind=kind;
    if(pigment>.01){
      float remaining=mix(1.,smoothstep(.22,.39,fract(seed*357.86)),vBurst);
      vReveal*=remaining*mix(1.,.31+.17*vPulse,vBurst);
    }
    float sparkSize=mix(size*(.94+.25*vPulse),1.03+seed*2.42+step(.90,seed)*1.45+step(.991,seed)*3.0,vBurst);
    gl_PointSize=clamp(sparkSize*pixels*38./max(1.,-mv.z)*(1.+audio*.045),1.,mix(108.,18.,vBurst));
    gl_Position=projectionMatrix*mv;
  }
`
const pointFragment=`
  varying vec3 vColor;
  varying float vKind;
  varying float vBurst;
  varying float vReveal;
  varying float vPulse;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    float core=exp(-r*r*mix(26.,28.,vBurst));
    float halo=exp(-r*r*mix(5.7,8.1,vBurst))*(1.-smoothstep(.57,1.,r));
    float glint=exp(-abs(p.x)*36.-abs(p.y)*6.)+exp(-abs(p.y)*41.-abs(p.x)*6.);
    float brightness=halo*(1.05-.20*vBurst)+core*1.18+glint*vKind*(.48+.84*vPulse);
    brightness*=vReveal;
    if(brightness<.015)discard;
    gl_FragColor=vec4(vColor+core*mix(.078,.018,vBurst),brightness);
    #include <colorspace_fragment>
  }
`
export function makePoints(rows, garland=false) {
  const geometry=new T.BufferGeometry()
  for(const [name,size] of [['position',3],['drift',3],['color',3],['seed',1],['size',1],['kind',1],['pigment',1]]) {
    geometry.setAttribute(name,new T.Float32BufferAttribute(rows.flatMap(row=>row[name]??(size===3?[0,0,0]:0)),size))
  }
  const uniforms={ reveal:{value:1},tintA:{value:color('#e88db4')},tintB:{value:color('#fff2e9')},time:{value:0}, spread:{value:0}, floating:{value:0}, burstWidth:{value:1}, pixels:{value:1}, audio:{value:0}, garland:{value:garland?1:0} }
  const material=new T.ShaderMaterial({uniforms,vertexShader:pointVertex,fragmentShader:pointFragment,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
  const points=new T.Points(geometry,material)
  points.frustumCulled=false
  return points
}

function curveLine(curve, radius, material, segments=96, sides=5) {
  return new T.Mesh(new T.TubeGeometry(curve,segments,radius,sides,false),material)
}

function garland(lite, radiusAt=null) {
  const group=new T.Group()
  const rng=random(36093)
  function location(t, braid=0) {
    const k=.088+.876*t
    const a=t*TAU*7.15
    const twist=t*TAU*35
    const base=radiusAt?radiusAt(k):widthAt(k)
    const r=base*1.0+.035+Math.cos(a*2+.8)*.05+Math.cos(twist)*braid
    const y=startY+height*k+Math.sin(a*2+.9)*.09+Math.sin(twist)*braid
    return new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r)
  }
  const makeCurve=braid=>new T.CatmullRomCurve3(Array.from({length:420},(_,i)=>location(i/419,braid)))
  const curve=makeCurve(.034)
  const secondary=makeCurve(-.034)
  const gold=new T.MeshStandardMaterial({color:'#f0ae62',metalness:.64,roughness:.30,emissive:'#ffb055',emissiveIntensity:.95})
  const champagne=new T.MeshStandardMaterial({color:'#e6b47c',metalness:.67,roughness:.34,emissive:'#ffe0aa',emissiveIntensity:.72})
  const segments=lite?490:720
  group.add(curveLine(curve,.016,gold,segments,5),curveLine(secondary,.011,champagne,segments,5))
  const bulbs=[]
  const colors=['#ffc774','#ffdf9e','#fff0c6','#ff9295','#83ead7'].map(color)
  const count=lite?218:326
  for(let i=0;i<count;i++) {
    const progress=i/(count-1)
    const pos=(i%3===0?secondary:curve).getPointAt(progress)
    const accent=i%11===4 || i%11===8
    const glint=i%23===0
    const tint=colors[glint?2:accent?(i%2?3:4):i%3===0?1:0]
    bulbs.push({position:pos.toArray(),drift:[0,0,0],color:tint.clone().multiplyScalar(glint?2.55:1.88).toArray(),
      seed:rng(),size:glint?24:accent?13:9.2+rng()*3.8,kind:glint?.85:accent?.10:0})
  }
  const points=makePoints(bulbs,true)
  group.add(points)
  return { group, points }
}

function star() {
  const group=new T.Group()
  group.position.y=startY+height+.57
  const geom=new T.BufferGeometry()
  const vertices=[], colors=[]
  const rim=color('#ffb453').multiplyScalar(1.52), highlight=color('#fff0bf').multiplyScalar(2.8)
  const center=[0,0,.29], back=[0,0,-.29]
  const tips=Array.from({length:10},(_,i)=>{
    const a=Math.PI/2+i*TAU/10, r=i%2?.425:.985
    return [Math.cos(a)*r,Math.sin(a)*r,0]
  })
  for(let i=0;i<10;i++) {
    const a=tips[i], b=tips[(i+1)%10]
    vertices.push(...center,...a,...b,...back,...b,...a)
    const face=i%2?rim:highlight
    colors.push(...face.toArray(),...highlight.toArray(),...rim.toArray(),
      ...face.toArray(),...rim.toArray(),...highlight.toArray())
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geom.computeVertexNormals()
  const material=new T.MeshStandardMaterial({color:'#ffd48c',vertexColors:true,emissive:'#ff9d47',emissiveIntensity:.87,
    metalness:.45,roughness:.24,side:T.DoubleSide})
  const mesh=new T.Mesh(geom,material)
  const glow=makePoints([{position:[0,0,.05],drift:[0,0,0],color:color('#ffc77d').multiplyScalar(.86).toArray(),seed:.4,size:104,kind:.74}])
  const lamp=new T.PointLight('#ffc179',13,12,2)
  group.add(mesh,glow,lamp)
  return { group,mesh,glow,lamp }
}

// 实体树上的暖白小灯：贴着树面铺一层稀疏的光点，像真的串灯，而不是一层白雾。
function fairyLights(lite, radiusAt=null) {
  const rng=random(44711)
  const count=lite?900:1700
  const rows=[]
  for(let i=0;i<count;i++) {
    const h=Math.pow(rng(),1.22)*.962, yaw=rng()*TAU
    const base=radiusAt?radiusAt(h):widthAt(h)
    const r=base*(.94+rng()*.10)
    const seed=rng()
    const pick=i%11
    const tint=pick===0?[1,.82,.52]:pick===3?[1,.9,.72]:[1,.97,.9]
    const power=1.5+rng()*1.1
    rows.push({position:[Math.cos(yaw)*r,startY+height*h,Math.sin(yaw)*r],drift:[0,0,0],pigment:0,
      color:[tint[0]*power,tint[1]*power,tint[2]*power],seed,size:1.1+seed*2.2,kind:seed>.88?1:0})
  }
  const points=makePoints(rows)
  const group=new T.Group()
  group.add(points)
  return {group,points}
}

export {startY,height,radius,widthAt,burstTarget,garland,star,fairyLights};
