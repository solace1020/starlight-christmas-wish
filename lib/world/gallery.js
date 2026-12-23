import * as T from 'three';
import {random as seeded} from './random.js';
const THREE=T,turn=Math.PI*2;
// Wonderland’s paper surface; Aurora Noël’s orbit coordinates, pivot, and camera-relative pickup.
const clamp255=value=>Math.max(0,Math.min(255,value));

function paperSurface() {
  const size=512;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  const random=seeded(8840);
  // 大块斑驳先算好，避免逐像素重复计算。
  const blotch=seeded(4211);
  const blobs=Array.from({length:26},()=>({
    x:blotch()*size,y:blotch()*size,r:18+blotch()*92,a:.035+blotch()*.085,
  }));
  const image=ctx.createImageData(size,size);
  const data=image.data;
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const i=(y*size+x)*4;
      const edge=Math.min(x,size-1-x,y,size-1-y);
      const edgeFade=Math.exp(-edge*.085);
      let stain=0;
      for(const blob of blobs){
        const d=Math.hypot(x-blob.x,y-blob.y)/blob.r;
        if(d<1) stain+=blob.a*(1-d*d);
      }
      const fiber=Math.sin(x*.41+y*.07)*1.6+Math.sin(y*.53+x*.11)*1.1;
      const grain=(random()-.5)*9;
      const wash=2.6*Math.sin(x*.019+y*.013);
      // 米白纸基：边缘泛黄、蓝通道衰减更快，像放了很久的相纸。
      data[i]=clamp255(245+fiber+wash+grain-stain*46-edgeFade*14);
      data[i+1]=clamp255(233+fiber*.9+wash*.7+grain*.9-stain*32-edgeFade*16);
      data[i+2]=clamp255(208+fiber*.6+wash*.4+grain*.8-stain*16-edgeFade*22);
      data[i+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  // 纤维与细小杂点
  for(let i=0;i<620;i++){
    const x=random()*size,y=random()*size,len=3+random()*16,angle=(random()-.5)*.7;
    ctx.strokeStyle=`rgba(${150+random()*60|0},${125+random()*45|0},${95+random()*40|0},${(.03+random()*.09).toFixed(3)})`;
    ctx.lineWidth=.6+random()*.7;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+Math.cos(angle)*len,y+Math.sin(angle)*len);
    ctx.stroke();
  }
  // 霉斑（foxing）
  for(let i=0;i<60;i++){
    const x=random()*size,y=random()*size,r=1+random()*7;
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,`rgba(150,110,66,${(.05+random()*.11).toFixed(3)})`);
    grad.addColorStop(1,'rgba(150,110,66,0)');
    ctx.fillStyle=grad;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  // 一道浅折痕：高光与阴影错开一点，才像真的折过
  ctx.strokeStyle='rgba(255,255,255,.20)';
  ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(46,486);
  ctx.lineTo(470,58);
  ctx.stroke();
  ctx.strokeStyle='rgba(120,92,64,.13)';
  ctx.beginPath();
  ctx.moveTo(47.5,487);
  ctx.lineTo(471.5,59);
  ctx.stroke();
  // 四角氧化发黄
  for(const [cornerX,cornerY] of [[0,0],[size,0],[0,size],[size,size]]){
    const grad=ctx.createRadialGradient(cornerX,cornerY,0,cornerX,cornerY,size*.55);
    grad.addColorStop(0,'rgba(122,92,58,.13)');
    grad.addColorStop(1,'rgba(122,92,58,0)');
    ctx.fillStyle=grad;
    ctx.fillRect(0,0,size,size);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}


function polaroidFrame(){
 const map=paperSurface(), plate=new T.BoxGeometry(1.43,1.65,.038),picture=new T.PlaneGeometry(1.27,1.20),trim=new T.PlaneGeometry(1.294,1.22);
 const side=new T.MeshBasicMaterial({color:'#c5a782'}), front=new T.MeshBasicMaterial({map,toneMapped:false}), inset=new T.MeshBasicMaterial({color:'#927959'});
 const softBack=new T.MeshBasicMaterial({color:'#cab18c'});
 return {make(){
  const pivot=new T.Group(),box=new T.Mesh(plate,[side,side,side,side,front,softBack]);pivot.add(box);
  const insetMesh=new T.Mesh(trim,inset);insetMesh.position.set(0,.115,.020);pivot.add(insetMesh);
  const art=new T.Mesh(picture,new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}));art.position.set(0,.115,.021);pivot.add(art);
  return {pivot,box,art};
 },dispose(){for(const r of [map,plate,picture,trim,side,front,inset,softBack])r.dispose();}};
}
export function makeGallery(reduce, renderer) {
  const root = new T.Group()
  const cards = new Map()
  const ray = new T.Raycaster()
  const pointer = new T.Vector2()
  const desired = new T.Vector3(), preview = new T.Vector3()
  const facing = new T.Quaternion(), desiredRotation = new T.Quaternion(), pitch = new T.Quaternion()
  const up = new T.Vector3(0, 1, 0)
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy()
  const frameModel = polaroidFrame()
  const loader = new T.TextureLoader()
  const results = []
  let hitTargets = [], tapped = null, selected = null
  let nextPosition = 0

  function update(items) {
    const current = new Set(items.map(item => item.id))
    for (const [id, card] of cards) {
      if (current.has(id)) continue
      root.remove(card.group)
      card.art.material.map?.dispose()
      card.art.material.dispose()
      cards.delete(id)
    }
    for (const item of items) {
      if (cards.has(item.id)) continue
      const index = nextPosition++
      const angle = index * 2.399963 + .53
      const radius = 8 + Math.floor(index / 8) % 3 * .47
      const home = new T.Vector3(Math.sin(angle) * radius, -3.67 + (index * 7 % 9) * .60, Math.cos(angle) * radius)
      const group = new T.Group()
      group.position.copy(home)
      group.scale.setScalar(.87)
      const frame = frameModel.make()
      frame.box.userData.id = item.id
      group.add(frame.pivot)
      root.add(group)
      const card = {...frame, group, home, index, angle, id: item.id, flipTime: 1}
      cards.set(item.id, card)
      loader.load(item.url, texture => {
        if (cards.get(item.id) !== card) {
          texture.dispose()
          return
        }
        texture.colorSpace = T.SRGBColorSpace
        texture.anisotropy = maxAnisotropy
        const ratio = (texture.image.width / texture.image.height)/(1.27/1.20)
        if (ratio > 1) {
          texture.repeat.x = 1 / ratio
          texture.offset.x = (1 - texture.repeat.x) / 2
        } else if (ratio > 0) {
          texture.repeat.y = ratio
          texture.offset.y = (1 - ratio) / 2
        }
        card.art.material.color.set('#ffffff')
        card.art.material.map = texture
        card.art.material.needsUpdate = true
      }, undefined, () => {})
    }
    hitTargets = [...cards.values()].map(card => card.box)
    if (!cards.has(tapped)) tapped = null
    if (!cards.has(selected)) selected = null
  }

  function hitTest(camera, x, y, onlySelected=false) {
    if(!root.visible)return null;
    root.updateWorldMatrix(true, true)
    ray.setFromCamera(pointer.set(x, y), camera)
    results.length = 0
    const targets=onlySelected&&tapped&&cards.has(tapped)?[cards.get(tapped).box]:hitTargets;
    ray.intersectObjects(targets, false, results)
    return results[0]?.object.userData.id ?? null
  }

  function tap(camera, x, y) {
    const hit = hitTest(camera, x, y)
    tapped = hit ? hit : null
    return Boolean(hit)
  }

  function frame(camera, time, dt, orbitAngle, spread=0, spreadWidth=1, spreadHeight=1) {
    const selection=tapped;
    if(selection&&selection!==selected&&!reduce)cards.get(selection).flipTime=0;
    selected=selection;
    const narrow=camera.aspect<.8;

    root.getWorldQuaternion(facing).invert().multiply(camera.quaternion)
    if (selected) {
      preview.set(0, narrow? -.06 : -.02, narrow?-5.65:-4.8).applyQuaternion(camera.quaternion).add(camera.position)
      root.worldToLocal(preview)
    }

    const movement = 1 - Math.exp(-dt * 7.4)
    const alignment = 1 - Math.exp(-dt * 9)
    for (const card of cards.values()) {
      const active = card.id === selected
      desired.copy(card.home)
      if(spread>0){
        const a=card.angle+.61+Math.sin(card.index*3.2)*.44;
        desired.x+=(Math.sin(a)*(7+card.index%5)*spreadWidth)*spread;
        desired.z+=Math.cos(a)*(3+card.index%4)*spread;
        desired.y+=(1.7+Math.sin(a*2)*(5+card.index%3))*spread*spreadHeight;
      }
      if (!reduce) desired.y += Math.sin(time * .92 + card.index * 1.3) * .16
      if (active) desired.copy(preview)
      const tilt = active ? 0 : Math.sin(orbitAngle + card.angle) * .36
      desiredRotation.copy(facing).multiply(pitch.setFromAxisAngle(up, tilt))
      if (active) {
        // 放大后的照片直接钉在镜头前：树的缓慢自转会让"本地坐标"持续漂移，
        // 用 lerp 追踪会永远落后半格，手机窄屏上就表现为照片偏到一边被裁掉。
        if (!card.wasActive) card.fly = 0
        card.wasActive = true
        card.fly = Math.min(1, (card.fly||0) + dt / .36)
        const ease = card.fly * card.fly * (3 - 2 * card.fly)
        card.group.position.lerpVectors(card.home, preview, ease)
      } else {
        card.wasActive = false
        card.group.position.lerp(desired, movement)
      }
      card.group.quaternion.slerp(desiredRotation, alignment)
      card.group.scale.setScalar(T.MathUtils.damp(card.group.scale.x, active ? (narrow?1.02:1.3) : narrow?.79:.97, 5.6, dt))

      if (card.flipTime < 1) {
        card.flipTime = Math.min(1, card.flipTime + dt / .70)
        const eased = T.MathUtils.smoothstep(card.flipTime, 0, 1)
        card.pivot.rotation.y = eased < 1 ? eased * turn : 0
      }
    }
    return Boolean(selected)
  }

  return {
    root, update, frame, tap, hitTest, select(id){tapped=cards.has(id)?id:null}, get selected(){return tapped},
    dispose() {
      update([])
      frameModel.dispose()
    },
  }
}
