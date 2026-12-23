import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// 外部 3D 模型统一登记表。文件存在就自动启用；可选模型缺失时返回 null，
// 调用方退回程序化几何体，保证工程在没有素材时也能跑起来。
const SOURCES={
 santa:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/santa.glb',
 deer:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/deer.glb',
 minitree:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/minitree.glb',
 sock:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/sock-red.glb',
 sockgreen:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/sock-green.glb',
 stockings:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/stockings.glb',
 teddy:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/teddy.glb',
 wreath:'https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/wreath.glb',
 giftbox:'https://raw.githubusercontent.com/wdaaaa/nocturne-de-noel/e5abdfa6657bd707f777552e6962105eb5bfaa09/public/models/giftbox.glb',
};
const OPTIONAL=new Set(['wreath','giftbox']);const templates={},waiting={},loading={};
function shrinkTexture(texture){
 const image=texture?.image;
 if(!image||!image.width||!image.height)return;
 const max=1024;
 if(Math.max(image.width,image.height)<=max)return;
 const scale=max/Math.max(image.width,image.height);
 const canvas=document.createElement('canvas');
 canvas.width=Math.round(image.width*scale);
 canvas.height=Math.round(image.height*scale);
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 texture.image=canvas;
 texture.needsUpdate=true;
}

function optimize(root){
 root.traverse(node=>{
  if(!node.isMesh)return;
  node.frustumCulled=false;
  const materials=Array.isArray(node.material)?node.material:[node.material];
  for(const material of materials){
   if(!material)continue;
   for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap']){
    if(material[key])shrinkTexture(material[key]);
   }
   if(material.map){material.map.anisotropy=8;material.map.colorSpace=T.SRGBColorSpace}
   material.envMapIntensity=1.15;
   material.needsUpdate=true;
  }
 });
}

// 把模型缩放并平移成：底面贴 y=0、XZ 居中、总高度为 height。
function normalize(scene,height){
 scene.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(scene);
 const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 const scale=height/Math.max(.0001,size.y);
 const wrap=new T.Group();
 scene.scale.setScalar(scale);
 scene.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
 wrap.add(scene);
 wrap.userData.size=size.clone().multiplyScalar(scale);
 return wrap;
}

function start(kind,height){
 if(templates[kind]||loading[kind])return;
 loading[kind]=true;
 new GLTFLoader().load(SOURCES[kind],gltf=>{
  optimize(gltf.scene);
  const root=normalize(gltf.scene,height);
  templates[kind]=root;
  loading[kind]=false;
  const list=waiting[kind]||[];
  waiting[kind]=[];
  for(const attach of list)attach(root);
 },undefined,error=>{
  loading[kind]=false;
  templates[kind]=null;
  const list=waiting[kind]||[];
  waiting[kind]=[];
  for(const attach of list)attach(null);
  (OPTIONAL.has(kind)?console.info:console.error)('3D model unavailable:',kind,error?.message||error);
 });
}

export function getModel(kind){return templates[kind]||null}

export function modelPending(kind){return loading[kind]||templates[kind]!==undefined}

// 返回容器；模型未就绪时先留空，加载完成后自动补进去。
// 返回 'ready' / 'loading' / 'missing'，调用方据此决定是否使用兜底外观。
export function instantiateModel(kind,target,height=1.55,onAttach){
 const cached=templates[kind];
 if(cached){const clone=cached.clone(true);target.add(clone);onAttach?.(clone);return 'ready'}
 if(templates[kind]===null)return 'missing';
 (waiting[kind]||=[]).push(root=>{
  if(!root)return;
  const clone=root.clone(true);
  target.add(clone);
  onAttach?.(clone);
 });
 start(kind,height);
 return 'loading';
}

// 首屏与星空完成后再加载模型，避免抢首帧带宽。
export function preloadModels(kinds){
 let delay=2600;
 for(const kind of kinds){
  setTimeout(()=>start(kind,1.55),delay);
  delay+=1300;
 }
}

// 场景搭建前必需的核心模型（树、礼物盒、花环、圣诞袜）：先等它们就绪，避免模型替换造成闪变。
export function preloadCritical(heights){
 return Promise.all(Object.entries(heights).map(([kind,height])=>new Promise(resolve=>{
  if(templates[kind]!==undefined){resolve();return}
  (waiting[kind]||=[]).push(()=>resolve());
  start(kind,height);
 })));
}
