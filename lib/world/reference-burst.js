import * as T from 'three';
import {random} from './random.js';
// Original Aurora Noël burst points and decorative instances.
const TAU = Math.PI * 2
const startY = -5.5
const height = 13.1
const radius = 5.15
const color = value => new T.Color(value)
const dummy = new T.Object3D()


function widthAt(t) { return radius * Math.pow(Math.max(0, 1-t), .82) * (.85+.15*Math.min(1,t*10)) }

function burstTarget(rng) {
  const yaw=rng()*TAU
  const vertical=rng()*2-1
  const reach=Math.pow(rng(),.36)
  const horizontal=Math.sqrt(1-vertical*vertical)*reach
  const wobble=1+.10*Math.sin(yaw*5+vertical*5)+.06*Math.sin(yaw*9);
  return new T.Vector3(Math.cos(yaw)*horizontal*21*wobble,1.5+vertical*reach*19.2,Math.sin(yaw)*horizontal*18)
}

const pointVertex=`
  uniform float time;
  uniform float spread;
  uniform float floating;
  uniform float burstWidth;
  uniform float burstHeight;
  uniform float pixels;
  uniform float audio;
  uniform float garland;
  uniform float envelope;
  attribute vec3 drift;
  attribute vec3 color;
  attribute float seed;
  attribute float size;
  attribute float kind;
  varying vec3 vColor;
  varying float vKind;
  varying float vBurst;
  varying float vEnvelope;
  void main(){
    float s=seed*6.283185;
    vec3 target=position+drift;
    target.xz*=burstWidth;
    // 竖屏时按屏幕比例单独拉伸纵向，让星云铺满整屏并溢出画面边缘，和电脑端一样是爆散开的状态。
    target.y=1.5+(target.y-1.5)*burstHeight;
    float expansion=mix(floating*.76,1.,spread);
    vec3 p=mix(position,target,expansion);
    p+=expansion*vec3(sin(time*.61+s)*.61,cos(time*.48+s)*.56,sin(time*.54+s)*.62);
    float wave=.5+.5*sin(time*(1.3+seed*3.)+s*4.);
    vEnvelope=envelope;
    vBurst=smoothstep(0.06,.78,spread);
    float chase=pow(.5+.5*sin(position.y*1.58-time*1.85),3.);
    float sparkle=mix(.67+.68*pow(wave,2.),.93+.21*wave+.23*chase,garland);
    vColor=color*(sparkle+audio*.35)*(1.+1.78*vBurst);
    vKind=kind;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    float sparkSize=size+vBurst*(5.2+7.2*seed*seed);
    gl_PointSize=clamp(sparkSize*pixels*35./max(1.,-mv.z)*(1.+audio*.045),1.,118.);
    gl_Position=projectionMatrix*mv;
  }
`
const pointFragment=`
  varying vec3 vColor;
  varying float vKind;
  varying float vBurst;
  varying float vEnvelope;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    float core=exp(-r*r*mix(44.,14.,vBurst));
    float halo=exp(-r*r*mix(9.,8.0,vBurst))*(1.-smoothstep(.57,1.,r));
    float haze=exp(-r*r*2.35)*(1.-smoothstep(.74,1.,r))*.34;
    float glint=exp(-abs(p.x)*36.-abs(p.y)*6.)+exp(-abs(p.y)*41.-abs(p.x)*6.);
    float brightness=halo*(.90+.26*vBurst)+core*1.02+glint*vKind*.70+haze*vBurst;
    brightness*=vEnvelope;
    if(brightness<.015)discard;
    gl_FragColor=vec4(vColor+core*.78,brightness);
    #include <colorspace_fragment>
  }
`
export function makePoints(rows, garland=false) {
  const geometry=new T.BufferGeometry()
  for(const [name,size] of [['position',3],['drift',3],['color',3],['seed',1],['size',1],['kind',1]]) {
    geometry.setAttribute(name,new T.Float32BufferAttribute(rows.flatMap(row=>row[name]),size))
  }
  const uniforms={ envelope:{value:0},time:{value:0}, spread:{value:0}, floating:{value:0}, burstWidth:{value:1}, burstHeight:{value:1}, pixels:{value:1}, audio:{value:0}, garland:{value:garland?1:0} }
  const material=new T.ShaderMaterial({uniforms,vertexShader:pointVertex,fragmentShader:pointFragment,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
  const points=new T.Points(geometry,material)
  points.frustumCulled=false
  return points
}

function particleRows(count, config) {
  const rng=random(4618)
  const burstRng=random(28749)
  const tints=[config.primary,config.accent,'#fff2d5','#a6defb'].map(color)
  return Array.from({length:count},()=>{
    const t=Math.pow(rng(),1.36)*.99
    const angle=rng()*TAU, r=widthAt(t)*(.55+rng()*.49)
    const y=startY+height*t+(rng()-.5)*.43
    const x=Math.cos(angle)*r,z=Math.sin(angle)*r
    const p=rng(), bright=rng()
    const tint=tints[p<.62?0:p<.80?1:p<.92?2:3].clone().multiplyScalar(.14+bright*.58)
    const target=burstTarget(burstRng)
    return {
      position:[x,y,z],drift:[target.x-x,target.y-y,target.z-z],
      color:tint.toArray(), seed:rng(), size:.72+bright*bright*(bright>.978?11.4:4.5),kind:bright>.989?.62:0,
    }
  })
}

function seedInstances(geometry, material, capacity) {
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  return mesh
}

function place(mesh, i, x,y,z,sx,sy,sz, ax=0,ay=0,az=0) {
  dummy.position.set(x,y,z)
  dummy.rotation.set(ax,ay,az)
  dummy.scale.set(sx,sy,sz)
  dummy.updateMatrix()
  mesh.setMatrixAt(i,dummy.matrix)
}

function ornamentMotion(home, rng, lift) {
  const target=burstTarget(rng)
  target.y=Math.max(startY+.3,target.y)
  const axis=new T.Vector3(rng()-.5,rng()-.5,rng()-.5).normalize()
  return {home,target,axis,spin:(.55+rng()*1.9)*(rng()<.5?-1:1),lift}
}

function animateOrnaments(parts, motion) {
  const matrices=parts.map(([mesh,stride=1])=>({mesh,stride,home:mesh.instanceMatrix.array.slice()}))
  const transform=new T.Matrix4(), component=new T.Matrix4()
  const position=new T.Vector3(), translatedOrigin=new T.Vector3(), rotation=new T.Quaternion()
  let lastSpread=0, lastWidth=1, lastHeight=1, lastCount=0
  return (count,spread,width,height=1)=>{
    if(spread===lastSpread && width===lastWidth && height===lastHeight && count===lastCount)return
    if(spread===0) {
      if(lastSpread!==0)for(const {mesh,home} of matrices) {
        mesh.instanceMatrix.array.set(home)
        mesh.instanceMatrix.needsUpdate=true
      }
    } else {
      const rise=Math.sin(spread*Math.PI)
      for(let i=0;i<count;i++) {
        const {home,target,axis,spin,lift}=motion[i]
        position.set(
          T.MathUtils.lerp(home.x,target.x*width,spread),
          T.MathUtils.lerp(home.y,1.5+(target.y-1.5)*height,spread)+rise*lift,
          T.MathUtils.lerp(home.z,target.z*width,spread),
        )
        rotation.setFromAxisAngle(axis,spin*spread)
        translatedOrigin.copy(home).applyQuaternion(rotation)
        transform.makeRotationFromQuaternion(rotation).setPosition(position.sub(translatedOrigin))
        for(const {mesh,stride,home:rest} of matrices) {
          for(let part=0;part<stride;part++) {
            const instance=i*stride+part
            component.fromArray(rest,instance*16).premultiply(transform)
            mesh.setMatrixAt(instance,component)
          }
        }
      }
      for(const {mesh} of matrices)mesh.instanceMatrix.needsUpdate=true
    }
    lastSpread=spread
    lastWidth=width
    lastHeight=height
    lastCount=count
  }
}

function decorations(lite) {
  const rng=random(69917)
  const burstRng=random(86147)
  const boxes=new T.Group(), baubles=new T.Group()
  const ballMaterial=new T.MeshPhysicalMaterial({metalness:.74,roughness:.22,clearcoat:.8,clearcoatRoughness:.13,envMapIntensity:1.25})
  const metal=new T.MeshStandardMaterial({color:'#f7bb64',metalness:.79,roughness:.29,envMapIntensity:1.22})
  const wrap=new T.MeshStandardMaterial({roughness:.48,metalness:.37,envMapIntensity:.95})
  const ribbon=new T.MeshStandardMaterial({roughness:.34,metalness:.52,envMapIntensity:1.15})
  const caps=seedInstances(new T.CylinderGeometry(.49,.55,.38,9),metal,600)
  const balls=seedInstances(new T.SphereGeometry(1,lite?9:14,lite?7:10),ballMaterial,600)
  const bands=seedInstances(new T.TorusGeometry(1.005,.026,5,14),metal,600)
  const packageWrap=seedInstances(new T.BoxGeometry(1,1,1),wrap,600)
  const ribbonA=seedInstances(new T.BoxGeometry(1,1,1),ribbon,600)
  const ribbonB=seedInstances(new T.BoxGeometry(1,1,1),ribbon,600)
  const knots=seedInstances(new T.TorusGeometry(.26,.085,6,10),ribbon,1200)
  const ballRows=[], boxRows=[], ballMotion=[], boxMotion=[]
  for(let i=0;i<600;i++) {
    const k=.112+Math.pow(rng(),1.14)*.79, a=rng()*TAU
    const r=widthAt(k)*(.86+rng()*.16), s=(i<30?.17:.08)+Math.pow(rng(),1.7)*(i<30?.20:.16)
    const [x,y,z]=[Math.cos(a)*r,startY+height*k,Math.sin(a)*r]
    place(balls,i,x,y,z,s,s*(.92+rng()*.15),s)
    place(caps,i,x,y+s*.97,z,s,s,s)
    place(bands,i,x,y,z,s,s,s,Math.PI*.5,0,rng()*.25)
    ballRows.push(rng())
    ballMotion.push(ornamentMotion(new T.Vector3(x,y,z),burstRng,.53))
    const crowd=i%9
    const angle=crowd*TAU/9+(rng()-.5)*(.45+(i%4)*.045)
    const dist=3.4+Math.pow(rng(),.73)*(2.75+(crowd%3)*.49)
    const bx=Math.cos(angle)*dist, bz=Math.sin(angle)*dist
    const size=i<26?.45+rng()*.72:.12+rng()*.36
    const tall=size*(.47+rng()*.62), by=startY-.41+tall*.5+(i%27===0 && i>12?.29:0)
    const rot=rng()*TAU
    place(packageWrap,i,bx,by,bz,size,tall,size,0,rot)
    place(ribbonA,i,bx,by,bz,size*.17,tall*1.017,size*1.014,0,rot)
    place(ribbonB,i,bx,by,bz,size*1.014,tall*1.019,size*.14,0,rot)
    for(let n=0;n<2;n++){
      const sgn=n?1:-1
      place(knots,i*2+n,bx+Math.cos(rot)*sgn*size*.13,by+tall*.57,
        bz-Math.sin(rot)*sgn*size*.13,size*.66,size*.44,size*.6,Math.PI*.44,0,sgn*.26)
    }
    boxRows.push(rng())
    boxMotion.push(ornamentMotion(new T.Vector3(bx,by,bz),burstRng,1.8))
  }
  boxes.add(packageWrap,ribbonA,ribbonB,knots)
  baubles.add(balls,caps,bands)
  const animateBalls=animateOrnaments([[balls],[caps],[bands]],ballMotion)
  const animateBoxes=animateOrnaments([[packageWrap],[ribbonA],[ribbonB],[knots,2]],boxMotion)
  function update(config) {
    const gold=color(config.bellColor), cranberry=color('#a22642'), ivory=color('#edf0d7'), glass=color('#387e84')
    const red=color(config.box1), green=color(config.box2), honey=color('#f6c979'), pearl=color('#e5eee0')
    for(let i=0;i<config.bells;i++){
      const k=ballRows[i]
      balls.setColorAt(i,k<.42?gold:k<.68?cranberry:k<.84?ivory:glass)
    }
    for(let i=0;i<config.boxes;i++){
      const k=boxRows[i], tint=k>.86?pearl:k>.49?green:red
      packageWrap.setColorAt(i,tint)
      ribbonA.setColorAt(i,k>.86?red:honey)
      ribbonB.setColorAt(i,k>.86?red:honey)
      knots.setColorAt(i*2,k>.86?red:honey)
      knots.setColorAt(i*2+1,k>.86?red:honey)
    }
    balls.count=caps.count=config.bells
    bands.count=config.bells
    packageWrap.count=ribbonA.count=ribbonB.count=config.boxes
    knots.count=config.boxes*2
    for(const mesh of [balls,packageWrap,ribbonA,ribbonB,knots]) if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
  return { boxes, baubles, update, frame(spread,width,height=1) {
    animateBalls(balls.count,spread,width,height)
    animateBoxes(packageWrap.count,spread,width,height)
  } }
}


export function referenceBurst(lite){
 const points=makePoints(particleRows(lite?2800:9500,{primary:'#ffd98a',accent:'#ff5964'}));
 const jewelry=decorations(lite);
 const group=new T.Group();group.add(points,jewelry.baubles);
 const config={bells:0,boxes:0,bellColor:'#f2c14e',box1:'#a02a41',box2:'#2d7561'};
 function frame(time,spread,width,pixels,height=1){
  const f=T.MathUtils.smoothstep(spread,.07,.83);group.visible=f>.002;
  if(!group.visible)return;
  const u=points.material.uniforms;
  u.time.value=time;u.spread.value=spread;u.burstWidth.value=width;u.burstHeight.value=height;u.pixels.value=pixels*.86;u.envelope.value=f*1.02;
  const b=Math.round((lite?83:157)*T.MathUtils.smoothstep(spread,.11,.87)),q=Math.round((lite?68:124)*T.MathUtils.smoothstep(spread,.13,.86));
  if(b!==config.bells||q!==config.boxes){config.bells=b;config.boxes=q;jewelry.update(config)}
  jewelry.baubles.scale.setScalar(.91+f*.09);
  jewelry.frame(spread,width,height);
 }
 return {group,frame};
}
