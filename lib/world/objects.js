import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {random} from './random.js';
import {holidayToy} from './toys.js';
import {instantiateModel,getModel} from './models.js';
const TAU=Math.PI*2, W=1.72, D=1.60, H=1.10;
const boxGeo=new Map();
function geo(w,h,d,r=.024){const key=[w,h,d,r].join();if(!boxGeo.has(key))boxGeo.set(key,new RoundedBoxGeometry(w,h,d,2,r));return boxGeo.get(key)}
function piece(parent,geometry,material,x=0,y=0,z=0){const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh}
function box(parent,m,w,h,d,x,y,z,r){return piece(parent,geo(w,h,d,r),m,x,y,z)}
function texture(n=256){const c=document.createElement('canvas');c.width=c.height=n;return [c,c.getContext('2d')]}
function linen(){
 const [c,x]=texture();const n=c.width,data=x.createImageData(n,n),rnd=random(833);
 for(let y=0;y<n;y++)for(let i=0;i<n;i++){const k=(y*n+i)*4;const v=Math.round(201+24*Math.cos(i*Math.PI*.5)*Math.sin(y*Math.PI*.5)+14*(rnd()-.5));data.data.set([v,v,v,255],k)}
 x.putImageData(data,0,0);const tm=new T.CanvasTexture(c);tm.wrapS=tm.wrapT=T.RepeatWrapping;tm.repeat.set(2.7,2.7);return tm;
}
let fiber;
function materials(index,gold){
 fiber??=linen();
 const palette=[['#a02a41','#f2c14e'],['#2d7561','#f0cf8a'],['#3a465e','#d8b188'],['#672f49','#f3cca0'],['#395f60','#d0bc8a'],['#58436c','#c9b4b8'],['#80513e','#f4d3af']];
 const [p,r]=palette[index%palette.length];
 const paper=new T.MeshPhysicalMaterial({color:gold?'#e2a941':p,emissive:gold?'#e9a021':'#000000',emissiveIntensity:gold?.21:0,roughness:gold?.26:.64,metalness:gold?.86:.16,bumpMap:fiber,bumpScale:gold?.013:.026,clearcoat:gold?.44:.08,envMapIntensity:gold?1.5:.84});
 const lining=new T.MeshStandardMaterial({color:gold?'#694624':'#291e2d',roughness:.86,metalness:.06});
 const ribbon=new T.MeshPhysicalMaterial({color:gold?'#f2d18a':r,roughness:gold?.24:.32,metalness:gold?.72:.54,clearcoat:.38,anisotropy:.62,envMapIntensity:1.34});
 return {paper,lining,ribbon};
}
function ribbonGeometry(curve,width,wave=0){
 const pts=[],uv=[],idx=[];const count=36;
 for(let i=0;i<=count;i++){const t=i/count,v=curve.getPoint(t),g=curve.getTangent(t);let side=new T.Vector3(-g.z*.6,.20,g.x).normalize().multiplyScalar(width*(.75+.25*Math.sin(t*Math.PI)));side.y+=Math.sin(t*TAU)*wave;
  for(const k of [-1,1]){pts.push(v.x+side.x*k,v.y+side.y*k,v.z+side.z*k);uv.push(t,(k+1)*.5)}
  if(i<count){const x=i*2;idx.push(x,x+1,x+2,x+1,x+3,x+2)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
function makeBow(parent,mat,x,y,z,scale=1){
 const b=new T.Group();b.position.set(x,y,z);b.scale.setScalar(scale);parent.add(b);
 for(const side of [-1,1]){
  const a=new T.Vector3(0,.02,0);
  const loop=new T.CubicBezierCurve3(a,new T.Vector3(side*.78,.77,-.21),new T.Vector3(side*.88,.13,.42),a);
  const tail=new T.CubicBezierCurve3(a,new T.Vector3(side*.31,.14,.22),new T.Vector3(side*.42,-.10,.48),new T.Vector3(side*.54,-.10,.67));
  piece(b,ribbonGeometry(loop,.087,.036),mat);piece(b,ribbonGeometry(tail,.072,.025),mat);
 }
 box(b,mat,.23,.16,.21,0,.073,0,.05);return b;
}
const STYLES=[
 {w:1.72,d:1.60,h:1.10,lid:.16,bow:1.00,vert:true,horiz:true},
 {w:1.30,d:1.26,h:1.62,lid:.20,bow:.68,vert:true,horiz:false},
 {w:2.02,d:1.46,h:.86,lid:.13,bow:1.28,vert:false,horiz:true},
 {w:1.46,d:1.46,h:1.46,lid:.19,bow:1.45,vert:true,horiz:true},
 {w:1.66,d:1.18,h:1.24,lid:.15,bow:.90,vert:true,horiz:false},
];
// 礼物盒换成真实 3D 模型：按高度把盒身与盒盖切成两组，开盖时盒盖绕后沿翻转。
let giftKit=null;
function splitGiftbox(){
 if(giftKit!==null)return giftKit;
 const root=getModel('giftbox');
 if(!root){giftKit=false;return null}
 root.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(root);
 const size=bounds.getSize(new T.Vector3());
 // 盒身与盒盖的分界：实测模型在 57% 高度处收腰，从这里切开整片盖子（含蝴蝶结）一起抬起。
 const cut=bounds.min.y+size.y*.57;
 const body=[],lid=[],materials=[];
 root.traverse(node=>{
  if(!node.isMesh||!node.geometry)return;
  const geo=node.geometry.clone();
  geo.applyMatrix4(node.matrixWorld);
  geo.userData.shared=true;
  const pos=geo.attributes.position,index=geo.index,total=index?index.count:pos.count;
  const lo=[],hi=[];
  for(let i=0;i<total;i+=3){
   const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
   const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
   (y<cut?lo:hi).push(a,b,c);
  }
  if(lo.length){const g=geo.clone();g.setIndex(lo);g.userData.shared=true;body.push({g,m:node.material})}
  if(hi.length){geo.setIndex(hi);lid.push({g:geo,m:node.material})}
  if(!materials.includes(node.material))materials.push(node.material);
 });
 giftKit={size,cut,body,lid,variants:wrapVariants(materials)};
 return giftKit;
}
// 同一张包装纸转几个色相，得到红、绿、金、蓝等不同款式，避免树下礼盒全是同一种。
function wrapVariants(materials){
 const base=materials.find(m=>m&&m.map&&m.map.image);
 if(!base)return materials;
 const source=base.map,image=source.image;
 const out=[];
 for(const deg of [0,118,196,262,318]){
  if(!deg){out.push(base);continue}
  const w=Math.min(512,image.width||512),h=Math.min(512,image.height||512);
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.filter='hue-rotate('+deg+'deg) saturate(1.04)';
  ctx.drawImage(image,0,0,w,h);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=source.colorSpace;
  texture.flipY=source.flipY;
  texture.wrapS=source.wrapS;texture.wrapT=source.wrapT;
  texture.anisotropy=8;
  const mat=base.clone();
  mat.map=texture;
  mat.needsUpdate=true;
  out.push(mat);
 }
 return out;
}
// 金色礼盒专用材质：在包装纸贴图上叠金色自发光，金属度拉满，远看就是一只发光的金盒。
// 把包装纸贴图转成灰度金箔图，保留压印纹理但去掉原来的红/绿底色。
function goldTexture(kit){
 if(kit.goldMap)return kit.goldMap;
 const source=kit.variants[0]?.map;
 const image=source?.image;
 if(!image)return null;
 const size=Math.min(512,image.width||512);
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d');
 ctx.filter='grayscale(1) brightness(1.42) contrast(1.06)';
 ctx.drawImage(image,0,0,size,size);
 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=source.colorSpace;
 texture.flipY=source.flipY;
 texture.wrapS=source.wrapS;texture.wrapT=source.wrapT;
 texture.anisotropy=8;
 return kit.goldMap=texture;
}
function goldVariant(kit){
 if(kit.gold)return kit.gold;
 const base=kit.variants[0];
 const mat=base.clone();
 const map=goldTexture(kit);
 if(map&&'map' in mat)mat.map=map;
 if(map&&'emissiveMap' in mat)mat.emissiveMap=map;
 mat.color.set('#ffdc95');
 if(mat.emissive)mat.emissive.set('#ffb43c');
 mat.emissiveIntensity=.62;
 mat.metalness=.94;
 mat.roughness=.2;
 mat.envMapIntensity=2.2;
 mat.needsUpdate=true;
 return kit.gold=mat;
}
function presentModel(kit,index,gold){
 const {size,cut,body,lid,variants}=kit;
 const material=gold?goldVariant(kit):variants[((index%variants.length)+variants.length)%variants.length];
 const root=new T.Group(),lidGroup=new T.Group(),lidLocal=new T.Group();
 for(const part of body)root.add(new T.Mesh(part.g,material));
 lidGroup.position.set(0,cut,-size.z*.5);
 lidGroup.userData.y0=cut;
 lidLocal.position.set(0,-cut,size.z*.5);
 for(const part of lid)lidLocal.add(new T.Mesh(part.g,material));
 lidGroup.add(lidLocal);root.add(lidGroup);
 const hit=box(root,new T.MeshBasicMaterial({visible:false}),size.x+.24,size.y+.30,size.z+.24,0,size.y*.5,0);
 return {root,lid:lidGroup,hit,paper:null,lining:null,ribbon:null};
}
export function present(index,gold){
 const kit=splitGiftbox();
 if(kit)return presentModel(kit,index,gold);
 const style=STYLES[((index%STYLES.length)+STYLES.length)%STYLES.length];
 const {w:W,d:D,h:H,lid:lidH}=style;
 const {paper,lining,ribbon}=materials(index*3+1,gold);ribbon.side=T.DoubleSide;
 const root=new T.Group(),lid=new T.Group(),lidLocal=new T.Group();
 const body=new T.Group();root.add(body,lid);lid.add(lidLocal);lid.position.set(0,H,-D*.5);lid.userData.y0=H;lidLocal.position.z=D*.5;
 box(body,lining,W-.035,.13,D-.035,0,.08,0);box(body,paper,W,.12,D,0,.06,0);
 for(const s of [-1,1]){
  box(body,paper,W,H,.075,0,H*.5,s*(D*.5-.04));box(body,paper,.075,H,D-.105,s*(W*.5-.04),H*.5,0);
  box(body,lining,W-.12,H-.113,.029,0,H*.53,s*(D*.5-.095));box(body,lining,.031,H-.11,D-.175,s*(W*.5-.094),H*.53,0);
  if(style.vert){
   box(body,ribbon,.225,H+.007,.035,0,H*.50,s*(D*.5+.008),.008);box(body,ribbon,.034,H+.007,.225,s*(W*.5+.009),H*.50,0,.008);
  }
  if(style.horiz){
   box(body,ribbon,W-.11,.022,.032,0,H*.12,s*(D*.5+.006),.006);box(body,ribbon,.032,.022,D-.1,s*(W*.5+.006),H*.12,0,.006);
  }
 }
 box(lidLocal,paper,W+.13,lidH,D+.115,0,lidH*.18,0,.040);
 box(lidLocal,lining,W-.015,.034,D-.012,0,-lidH*.30,0,.014);
 box(lidLocal,ribbon,.23,.033,D+.125,0,lidH*.78,0,.010);box(lidLocal,ribbon,W+.14,.034,.218,0,lidH*.78,0,.010);
 makeBow(lidLocal,ribbon,0,lidH*.92,-.045,style.bow);
 const hit=box(root,new T.MeshBasicMaterial({visible:false}),W+.3,H+.55,D+.3,0,H*.53,0);
 return {root,lid,hit,paper,lining,ribbon};
}
export function disposePresent(p){for(const m of [p.paper,p.lining,p.ribbon,p.hit?.material,p.halo?.children[0].material])m?.dispose();p.root.traverse(x=>{if(x.geometry&&!x.geometry.userData.shared&&!Array.from(boxGeo.values()).includes(x.geometry))x.geometry.dispose()})}
function appleSkin(){
 const [c,x]=texture(512),rng=random(1234);
 const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#653742');g.addColorStop(.22,'#a33a47');g.addColorStop(.43,'#b93f4d');g.addColorStop(.69,'#ab3743');g.addColorStop(1,'#652a37');x.fillStyle=g;x.fillRect(0,0,512,512);
 for(let i=0;i<520;i++){const u=rng()*512,v=rng()*512,a=rng();x.strokeStyle=i%6===0?'rgba(247,170,97,.26)':'rgba(117,16,32,.22)';x.beginPath();x.moveTo(u,v);x.quadraticCurveTo(u+2+3*a,v+8+15*a,u+3,v+13+32*a);x.stroke()}
 for(let i=0;i<1500;i++){const u=rng()*512,v=rng()*512,r=rng();x.fillStyle=i%4?'rgba(248,164,144,'+(.15+r*.27)+')':'rgba(99,25,34,.4)';x.beginPath();x.ellipse(u,v,.35+r*1.0,.25+r*.45,0,0,TAU);x.fill()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function apple(){
 const root=new T.Group();
 const n=64,m=44,pos=[],uv=[],idx=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const p=j/m*Math.PI,a=i/n*TAU, s=Math.sin(p),cn=Math.cos(p);
  const r=s*(.76+.125*cn+.048*Math.cos(p*3))*(1+(.034+.028*Math.abs(cn))*Math.cos(a*5+.25));
  const y=cn*.73-.205*Math.exp(-s*s*13)*Math.sign(cn)+.030*Math.cos(a*5)*Math.pow(Math.abs(cn),4)*s;
  pos.push(Math.cos(a)*r,y,Math.sin(a)*r);uv.push(i/n,1-j/m);
  if(j<m&&i<n){const at=j*(n+1)+i;idx.push(at,at+1,at+n+1,at+1,at+n+2,at+n+1)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 // Material highlights follow the sculpted five lobes, not a painted shine.
 const skin=appleSkin();piece(root,g,new T.MeshPhysicalMaterial({map:skin,roughness:.36,metalness:.015,clearcoat:.62,clearcoatRoughness:.26,envMapIntensity:1.28}));
 const stalk=new T.CubicBezierCurve3(new T.Vector3(0,.50,0),new T.Vector3(.06,.65,.01),new T.Vector3(.05,.83,-.08),new T.Vector3(.18,.94,-.07));
 piece(root,new T.TubeGeometry(stalk,14,.033,8,false),new T.MeshStandardMaterial({color:'#6f492c',roughness:.91}));
 const leaf=new T.CubicBezierCurve3(new T.Vector3(.09,.80,-.04),new T.Vector3(.30,.96,.08),new T.Vector3(.57,1.0,.06),new T.Vector3(.70,.97,-.04));
 const pts=[],ix=[],uv2=[];
 for(let j=0;j<=20;j++)for(let i=0;i<=8;i++){const t=j/20,k=i/4-1,p=leaf.getPoint(t),w=.133*Math.sin(t*Math.PI);pts.push(p.x,p.y+.36*w*k-.28*w*Math.abs(k),p.z+w*k);uv2.push(t,i/8);if(j<20&&i<8){const a=j*9+i;ix.push(a,a+1,a+9,a+1,a+10,a+9)}}
 const lg=new T.BufferGeometry();lg.setAttribute('position',new T.Float32BufferAttribute(pts,3));lg.setAttribute('uv',new T.Float32BufferAttribute(uv2,2));lg.setIndex(ix);lg.computeVertexNormals();
 const lm=new T.MeshPhysicalMaterial({color:'#516d45',roughness:.5,side:T.DoubleSide,clearcoat:.26});piece(root,lg,lm);
 piece(root,new T.TubeGeometry(leaf,20,.008,5,false),new T.MeshStandardMaterial({color:'#b2a869',roughness:.7}));
 return root;
}
function ink(note){
 const c=document.createElement('canvas');c.width=960;c.height=660;const x=c.getContext('2d');
 const p=x.createLinearGradient(0,0,920,560);p.addColorStop(0,'#cba976');p.addColorStop(.21,'#f7e2ae');p.addColorStop(.64,'#f4dfb4');p.addColorStop(1,'#cfa877');x.fillStyle=p;x.fillRect(0,0,960,660);
 const q=random(14142);
 for(let i=0;i<9700;i++){x.fillStyle=i%2?'rgba(135,90,58,.083)':'rgba(255,249,207,.14)';x.fillRect(q()*960,q()*660,q()*4+1,q()*.9+.3)}
 x.strokeStyle='#987248';x.lineWidth=2;x.strokeRect(34,32,892,596);x.strokeStyle='#b08c55';x.lineWidth=1.2;x.strokeRect(45,43,870,574);
 x.fillStyle='#876045';x.textAlign='center';x.font='31px Georgia';x.fillText('✦     A  W I N T E R  N O T E     ✦',480,100);
 const line=[];for(const word of note.split('\n')){const chars=[...word];if(!chars.length)line.push('');while(chars.length)line.push(chars.splice(0,13).join(''))}
 const fs=line.length>4?43:53;const lh=line.length>6?56:73;const onset=Math.max(137,330-(line.length-1)*lh*.5);x.font='600 '+fs+'px "Noto Serif SC","Songti SC","SimSun",serif';x.fillStyle='#251621';x.strokeStyle='#251621';x.lineWidth=1.2;x.textBaseline='middle';
 line.slice(0,8).forEach((s,i)=>{x.strokeText(s,480,onset+i*lh,810);x.fillText(s,480,onset+i*lh,810)});
 x.fillStyle='#926a4d';x.font='24px Georgia';x.fillText('✧',480,566);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
function parchment(note){
 const root=new T.Group(),map=ink(note),g=new T.PlaneGeometry(2.23,1.53,40,27);
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),kx=x/1.115,ky=y/.765;
  const curled=.22*Math.pow(Math.abs(kx),5)+.11*Math.sin(x*2.9+y*1.9)+.20*Math.pow(Math.max(0,ky)*Math.max(0,kx),2);
  p.setXYZ(i,x*(1-.025*ky*ky),y+.06*Math.sin(x*3.2),curled);
 }
 g.computeVertexNormals();
 piece(root,g,new T.MeshPhysicalMaterial({color:'#d8cbc0',map,side:T.FrontSide,roughness:.95,metalness:0,specularIntensity:.12,bumpMap:fiber,bumpScale:.013,envMapIntensity:.33}));
 piece(root,g,new T.MeshStandardMaterial({color:'#d2ae72',side:T.BackSide,roughness:.94}));
 return root;
}
export function giftContents(kind,note,seed=0){return kind==='note'&&note?parchment(note):kind==='apple'||kind==='note'?apple():holidayToy(kind,seed)}
export function disposeContents(root){const g=new Set,m=new Set;root.traverse(x=>{if(x.geometry)g.add(x.geometry);if(x.material)m.add(x.material)});g.forEach(x=>x.dispose());m.forEach(x=>{x.map?.dispose();x.dispose()})}
export function ornament(type,index){
 const root=new T.Group();
 // 花环与圣诞袜改用真实 3D 模型；模型缺失时继续用下面的程序化版本。
 if(type==='wreath'&&instantiateModel('wreath',root,.92)!=='missing')return root;
 if(type==='sock'&&instantiateModel('stockings',root,.62,(clone)=>{
  const socks=[];
  clone.traverse(node=>{if(node.isMesh)socks.push(node)});
  socks.forEach((node,i)=>{node.visible=i===index%socks.length});
 })!=='missing')return root;fiber??=linen();
 const polished=new T.MeshPhysicalMaterial({color:index%3===0?'#ecc486':index%3===1?'#d6a6b9':'#9fb0dc',metalness:.85,roughness:.23,clearcoat:.53,envMapIntensity:1.46});
 const gold=new T.MeshPhysicalMaterial({color:'#e5bb76',metalness:.87,roughness:.31,envMapIntensity:1.48});
 const hook=new T.TorusGeometry(.081,.014,5,16);
 if(type==='bauble'){
  piece(root,new T.SphereGeometry(.32,24,18),polished,0,-.02);
  piece(root,new T.CylinderGeometry(.093,.11,.091,15),gold,0,.32);
  piece(root,hook,gold,0,.414);
  const band=new T.TorusGeometry(.321,.012,5,32);const detail=piece(root,band,gold);detail.rotation.x=Math.PI*.5;
 }else if(type==='bell'){
  const profile=[[0,.35],[.09,.335],[.18,.25],[.208,.11],[.233,-.08],[.29,-.20],[.366,-.285],[.385,-.322],[.361,-.348],[.314,-.321],[.26,-.254],[.204,-.105],[.173,.108],[.13,.23],[0,.292]].map(p=>new T.Vector2(...p));
  gold.color.set(['#e5bb76','#e5a2bd','#a3c7da'][Math.floor(index/2)%3]);
  const g=new T.LatheGeometry(profile,34);piece(root,g,gold);
  const rim=piece(root,new T.TorusGeometry(.354,.022,6,32),polished,0,-.327);rim.rotation.x=Math.PI*.5;
  piece(root,new T.SphereGeometry(.073,12,10),polished,0,-.37);piece(root,hook,gold,0,.432);
 }else if(type==='sock'){
  const shape=new T.Shape();shape.moveTo(-.18,.32);shape.lineTo(.18,.32);shape.lineTo(.175,-.07);shape.bezierCurveTo(.21,-.12,.42,-.05,.44,-.23);shape.bezierCurveTo(.45,-.40,.17,-.45,.02,-.38);shape.bezierCurveTo(-.19,-.31,-.21,-.15,-.18,.32);
  const felt=new T.MeshStandardMaterial({color:'#854752',roughness:.9,bumpMap:fiber,bumpScale:.045});
  const cuff=new T.MeshStandardMaterial({color:'#efdbb9',roughness:1,bumpMap:fiber,bumpScale:.037});
  const geom=new T.ExtrudeGeometry(shape,{depth:.11,bevelEnabled:true,bevelSegments:3,bevelSize:.055,bevelThickness:.037,steps:1});
  geom.translate(-.04,0,-.055);piece(root,geom,felt);
  box(root,cuff,.455,.145,.25,-.036,.29,0,.052);piece(root,hook,gold,-.09,.48);
 }else if(type==='wreath'){
  // 松枝花环：环体做起伏，配上红果、金球和红色蝴蝶结。
  const ring=new T.TorusGeometry(.30,.105,12,30);
  const pos=ring.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),a=Math.atan2(y,x);
   const swell=1+.11*Math.sin(a*13)+.06*Math.sin(a*27+1.2);
   pos.setXY(pos.getX(i)*swell,pos.getY(i)*swell);
  }
  ring.computeVertexNormals();
  const green=new T.MeshStandardMaterial({color:'#2f6b45',roughness:.92,bumpMap:fiber,bumpScale:.055});
  piece(root,ring,green);
  const red=new T.MeshPhysicalMaterial({color:'#b51f33',roughness:.34,clearcoat:.5});
  const berry=new T.SphereGeometry(.045,10,8);
  const goldBall=new T.SphereGeometry(.058,12,10);
  const spots=[[-.25,.16],[.26,.13],[-.19,-.24],[.21,-.22],[.02,-.30]];
  for(const [x,y] of spots)piece(root,berry,red,x,y,.08);
  piece(root,goldBall,gold,-.12,.26,.07);piece(root,goldBall,gold,.14,-.02,.08);
  for(const side of [-1,1]){
   const loop=piece(root,new T.SphereGeometry(1,12,9),red,side*.09,.31,.075);
   loop.scale.set(.115,.062,.035);loop.rotation.z=side*.32;
   const tail=piece(root,new T.BoxGeometry(.075,.16,.02),red,side*.055,.19,.07);
   tail.rotation.z=side*.24;
  }
  piece(root,new T.SphereGeometry(.045,10,8),gold,0,.30,.09);
  piece(root,hook,gold,0,.44,.02);
 }else if(type==='ginger'){
  const cookie=new T.MeshStandardMaterial({color:'#bd7a3d',roughness:.86,bumpMap:fiber,bumpScale:.03});
  const icing=new T.MeshStandardMaterial({color:'#fff3dd',roughness:.72});
  const green=new T.MeshStandardMaterial({color:'#2f6b45',roughness:.65});
  const head=piece(root,new T.SphereGeometry(.145,18,14),cookie,0,.32,0);head.scale.z=.34;
  const body=piece(root,new T.CapsuleGeometry(.105,.12,4,12),cookie,0,.04,0);body.scale.z=.34;
  for(const side of [-1,1]){
   const arm=piece(root,new T.CapsuleGeometry(.043,.16,4,10),cookie,side*.145,.09,0);arm.rotation.z=side*-.72;arm.scale.z=.4;
   const leg=piece(root,new T.CapsuleGeometry(.052,.15,4,10),cookie,side*.072,-.19,0);leg.rotation.z=side*.10;leg.scale.z=.4;
   const eye=piece(root,new T.SphereGeometry(.024,10,8),icing,side*.052,.355,.048);
   const cheek=piece(root,new T.SphereGeometry(.028,10,8),new T.MeshStandardMaterial({color:'#df8f78',roughness:.8}),side*.09,.30,.045);
   piece(root,new T.SphereGeometry(.028,10,8),icing,side*.028,-.02,.042);
  }
  const smile=piece(root,new T.TorusGeometry(.043,.008,6,14,Math.PI),icing,0,.29,.05);smile.rotation.z=Math.PI;
  const bowL=piece(root,new T.ConeGeometry(.042,.085,8),green,-.045,.19,.05);bowL.rotation.z=Math.PI*.5;
  const bowR=piece(root,new T.ConeGeometry(.042,.085,8),green,.045,.19,.05);bowR.rotation.z=-Math.PI*.5;
  piece(root,new T.SphereGeometry(.022,8,6),gold,0,.19,.06);
  piece(root,hook,gold,0,.49,.01);
 }else if(type==='cane'){
  const curve=new T.CatmullRomCurve3([
   new T.Vector3(0,-.46,0),new T.Vector3(0,-.22,0),new T.Vector3(0,.04,0),
   new T.Vector3(.01,.22,0),new T.Vector3(.09,.33,0),new T.Vector3(.20,.35,0),
   new T.Vector3(.285,.27,0),new T.Vector3(.30,.16,0),
  ]);
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle='#f7f0e4';c.fillRect(0,0,64,128);
  c.strokeStyle='#c02738';c.lineWidth=18;
  for(let i=-140;i<260;i+=36){c.beginPath();c.moveTo(i,0);c.lineTo(i+80,128);c.stroke()}
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  const material=new T.MeshStandardMaterial({map,roughness:.48,metalness:.02});
  piece(root,new T.TubeGeometry(curve,34,.055,10,false),material);
  const green=new T.MeshStandardMaterial({color:'#2f6b45',roughness:.62});
  const bowL=piece(root,new T.ConeGeometry(.05,.10,8),green,-.05,.11,.02);bowL.rotation.z=Math.PI*.5;
  const bowR=piece(root,new T.ConeGeometry(.05,.10,8),green,.05,.11,.02);bowR.rotation.z=-Math.PI*.5;
  piece(root,new T.SphereGeometry(.023,8,6),new T.MeshStandardMaterial({color:'#b51f33',roughness:.4}),0,.11,.04);
  piece(root,hook,gold,0,.40,.01);
 }else{
  const small=present(index,false);small.root.scale.setScalar(.40);small.root.position.y=-.29;root.add(small.root);
 }
 const wire=piece(root,new T.CylinderGeometry(.0075,.0075,.24,4),gold,0,.59);
 wire.visible=type!=='gift';return root;
}
