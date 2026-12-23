import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const Y_AXIS = new T.Vector3(0, 1, 0);

function plastic(color, {roughness=.42, metalness=0, clearcoat=.34, side=T.FrontSide}={}){
 const material=new T.MeshPhysicalMaterial({
  color,roughness,metalness,clearcoat,clearcoatRoughness:.3,envMapIntensity:1.15,side,
 });
 return material;
}

function add(parent,geometry,material,position=[0,0,0],scale=[1,1,1],rotation=[0,0,0]){
 const mesh=new T.Mesh(geometry,material);
 mesh.position.set(...position);mesh.scale.set(...scale);mesh.rotation.set(...rotation);
 parent.add(mesh);return mesh;
}

function ball(parent,material,position,scale,segments=18){
 return add(parent,new T.SphereGeometry(1,segments,Math.max(10,segments-4)),material,position,scale);
}

function capsule(parent,material,position,length,radius,rotation=[0,0,0],scale=[1,1,1]){
 return add(parent,new T.CapsuleGeometry(radius,length,6,Math.max(10,radius*70)),material,position,scale,rotation);
}

function cylinderBetween(parent,start,end,radius,material,radial=9){
 const a=new T.Vector3(...start),b=new T.Vector3(...end),direction=b.clone().sub(a);
 const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius*1.06,direction.length(),radial,1),material);
 mesh.position.copy(a).add(b).multiplyScalar(.5);
 mesh.quaternion.setFromUnitVectors(Y_AXIS,direction.normalize());
 parent.add(mesh);return mesh;
}

function smile(parent,material,y,z,radius,flip=false){
 const mesh=add(parent,new T.TorusGeometry(radius,radius*.22,7,18,Math.PI),material,[0,y,z],[1,flip?-.72:.72,1]);
 if(!flip)mesh.rotation.z=Math.PI;
 return mesh;
}

function candyMaterial(){
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff4df';ctx.fillRect(0,0,64,128);
 ctx.strokeStyle='#c62c3b';ctx.lineWidth=20;
 for(let i=-150;i<270;i+=42){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+92,128);ctx.stroke()}
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.2,2.8);
 return plastic('#ffffff',{roughness:.48,clearcoat:.24}).setValues({map});
}

function wrapFigure(build,scale){
 const outer=new T.Group(),inner=new T.Group();
 inner.scale.setScalar(scale);build(inner);outer.add(inner);
 outer.userData.figureHeight=1.58;
 return outer;
}

// 水豚噜噜：黄色圆体、橙色短裤、高举的双手和头顶的小橘子。
function lulu(root){
 const yellow=plastic('#ffd152',{roughness:.4,clearcoat:.5});
 const yellowLight=plastic('#ffe699',{roughness:.42,clearcoat:.44});
 const orange=plastic('#ef8629',{roughness:.46,clearcoat:.42});
 const orangeDark=plastic('#bd4f1f',{roughness:.52,clearcoat:.26});
 const dark=plastic('#39231e',{roughness:.23,clearcoat:.66});
 const gloss=plastic('#201719',{roughness:.16,clearcoat:.76});
 const white=plastic('#fff9e8',{roughness:.38,clearcoat:.42});
 const mouth=plastic('#5c211d',{roughness:.55,clearcoat:.2});
 const tongue=plastic('#f26f79',{roughness:.5,clearcoat:.3});
 const green=plastic('#62914a',{roughness:.72,clearcoat:.12});

 add(root,new T.CylinderGeometry(.49,.53,.10,28),[plastic('#e9b944',{roughness:.5,metalness:.08})],[0,.05,0]);
 ball(root,yellowLight,[0,.08,0],[.43,.055,.43],22);

 // 两只橘色小脚和圆润的短裤。
 capsule(root,orange,[-.2,.25,.12],.12,.115,[0,0,Math.PI*.5]);
 capsule(root,orange,[.2,.25,.12],.12,.115,[0,0,Math.PI*.5]);
 ball(root,orange,[0,.48,.01],[.39,.27,.34],20);
 ball(root,yellow,[0,.78,.03],[.42,.48,.34],22);
 ball(root,yellowLight,[0,.73,.29],[.29,.33,.10],18);

 // 大头、浅色口鼻区、眼睛与张开的笑嘴。
 ball(root,yellow,[0,1.22,.03],[.51,.43,.42],22);
 ball(root,yellowLight,[0,1.14,.35],[.38,.26,.18],20);
 ball(root,dark,[-.205,1.38,.385],[.060,.078,.046],16);
 ball(root,dark,[.205,1.38,.385],[.060,.078,.046],16);
 ball(root,white,[-.22,1.405,.425],[.019,.024,.012],12);
 ball(root,white,[.19,1.405,.425],[.019,.024,.012],12);
 ball(root,orangeDark,[-.10,1.22,.505],[.036,.029,.02],12);
 ball(root,orangeDark,[.10,1.22,.505],[.036,.029,.02],12);
 ball(root,mouth,[0,1.08,.505],[.175,.115,.045],18);
 ball(root,tongue,[0,1.045,.54],[.095,.047,.025],14);
 ball(root,white,[-.055,1.135,.54],[.035,.026,.012],10);
 ball(root,white,[.055,1.135,.54],[.035,.026,.012],10);

 // 小耳朵与举起的双臂。
 for(const side of [-1,1]){
  ball(root,yellow,[side*.44,1.47,-.02],[.105,.13,.09],16);
  const arm=side<0?[side*.54,1.08,.01]:[side*.54,1.08,.01];
  capsule(root,yellow,arm,.34,.115,[0,0,side*-.82]);
  ball(root,yellowLight,[side*.665,1.285,.02],[.135,.13,.125],16);
  for(let i=0;i<3;i++){
   ball(root,yellowLight,[side*(.69+i*.035),1.37+(i===1?.035:0),.015+(i-1)*.06],[.038,.052,.042],10);
  }
 }

 // 头顶的小橘子和叶片。
 ball(root,orange,[0,1.72,.02],[.19,.145,.18],18);
 cylinderBetween(root,[0,1.82,.02],[.035,1.91,.01],.023,orangeDark,7);
 add(root,new T.SphereGeometry(1,12,8),green,[.095,1.895,.012],[.095,.028,.045],[0,0,.38]);
}

// 驯鹿装 Rayan：蓬松鹿角帽、棕色刘海、绿色坐姿、红色针织袖和糖杖。
function rayanDeer(root){
 const cream=plastic('#fff0d8',{roughness:.82,clearcoat:.08});
 const creamShadow=plastic('#dfcbb1',{roughness:.84,clearcoat:.07});
 const peach=plastic('#efd0b7',{roughness:.5,clearcoat:.34});
 const blush=plastic('#e89a91',{roughness:.62,clearcoat:.2});
 const brown=plastic('#7b553d',{roughness:.56,clearcoat:.28});
 const brownDark=plastic('#493126',{roughness:.34,clearcoat:.44});
 const green=plastic('#647a47',{roughness:.62,clearcoat:.22});
 const greenDark=plastic('#344733',{roughness:.7,clearcoat:.18});
 const red=plastic('#a9403b',{roughness:.76,clearcoat:.1});
 const black=plastic('#262126',{roughness:.34,clearcoat:.5});
 const eye=plastic('#241b22',{roughness:.16,clearcoat:.75});
 const white=plastic('#fffaf2',{roughness:.38,clearcoat:.4});
 const candy=candyMaterial();

 add(root,new T.CylinderGeometry(.48,.51,.11,28),greenDark,[0,.055,0]);
 ball(root,green,[0,.51,-.01],[.41,.45,.33],20);
 ball(root,creamShadow,[-.32,.48,-.10],[.22,.25,.2],16);

 for(const side of [-1,1]){
  capsule(root,green,[side*.23,.31,.15],.18,.135,[Math.PI*.34,0,side*.18]);
  ball(root,black,[side*.24,.20,.34],[.165,.115,.25],16);
  ball(root,creamShadow,[side*.24,.22,.50],[.17,.105,.07],14);
 }

 // 蓬松的鹿角帽环、耳朵与分叉鹿角。
 add(root,new T.TorusGeometry(.49,.145,12,30),cream,[0,1.20,-.015],[1,.94,1]);
 for(const side of [-1,1]){
  capsule(root,cream,[side*.55,1.47,-.03],.19,.11,[0,0,side*-.58]);
  ball(root,blush,[side*.57,1.48,.04],[.055,.07,.025],12);
  cylinderBetween(root,[side*.25,1.54,-.02],[side*.31,1.78,-.03],.030,brown,8);
  cylinderBetween(root,[side*.30,1.68,-.03],[side*.43,1.77,-.04],.023,brown,7);
  cylinderBetween(root,[side*.29,1.74,-.03],[side*.20,1.84,-.04],.022,brown,7);
 }
 ball(root,cream,[.51,1.13,-.25],[.15,.15,.14],16);

 // 脸与棕色碎发。
 ball(root,peach,[0,1.13,.07],[.47,.42,.40],22);
 ball(root,brown,[0,1.39,.03],[.46,.24,.39],22);
 ball(root,brown,[-.23,1.35,.32],[.21,.16,.12],[0,0,-.28]);
 ball(root,brown,[.06,1.37,.36],[.23,.17,.11],[0,0,.14]);
 ball(root,brown,[.28,1.31,.32],[.17,.18,.10],[0,0,.40]);
 capsule(root,brown,[-.42,1.19,.05],.22,.075,[0,0,.08]);
 capsule(root,brown,[.42,1.19,.05],.22,.075,[0,0,-.08]);
 ball(root,peach,[0,1.0,.455],[.095,.065,.05],14);
 ball(root,creamShadow,[0,.96,.46],[.145,.08,.035],14);

 // 半睁的困倦眼睛、鼻子与腮红。
 for(const side of [-1,1]){
  ball(root,eye,[side*.175,1.12,.45],[.075,.055,.032],[0,0,side*.16]);
  ball(root,white,[side*.19,1.13,.48],[.018,.02,.01],10);
  ball(root,blush,[side*.30,1.02,.385],[.09,.05,.024],14);
 }
 ball(root,brownDark,[0,1.02,.49],[.035,.027,.026],12);

 // 毛领、红围巾、身体与交叠在胸前的针织手臂。
 add(root,new T.TorusGeometry(.35,.10,10,24),cream,[0,.80,.05],[1,1,1],[Math.PI*.5,0,0]);
 add(root,new T.TorusGeometry(.36,.085,9,24),red,[0,.75,.06],[1,1,1],[Math.PI*.5,0,0]);
 capsule(root,red,[-.36,.58,.12],.25,.11,[0,0,-.58]);
 capsule(root,red,[.36,.58,.12],.25,.11,[0,0,.58]);
 ball(root,red,[-.17,.58,.37],[.14,.12,.11],14);
 ball(root,red,[.17,.58,.37],[.14,.12,.11],14);
 ball(root,peach,[-.13,.59,.45],[.105,.09,.08],14);
 ball(root,peach,[.13,.59,.45],[.105,.09,.08],14);

 // 胸前红白条纹糖杖。
 const curve=new T.CatmullRomCurve3([
  new T.Vector3(-.20,.27,.50),new T.Vector3(-.19,.50,.50),new T.Vector3(-.15,.72,.48),
  new T.Vector3(-.02,.83,.46),new T.Vector3(.13,.77,.45),new T.Vector3(.18,.65,.44),
 ]);
 add(root,new T.TubeGeometry(curve,30,.052,9,false),candy);
}

// 圣诞装 Rayan：红帽金球、棕发蓝眼、白毛衣、菱格围巾、红披风和黑靴。
function rayanSanta(root){
 const red=plastic('#ad3437',{roughness:.52,clearcoat:.34});
 const redDark=plastic('#71252e',{roughness:.62,clearcoat:.22});
 const cream=plastic('#f5eee0',{roughness:.7,clearcoat:.16});
 const creamShadow=plastic('#d9d0c0',{roughness:.76,clearcoat:.12});
 const peach=plastic('#eac4ad',{roughness:.5,clearcoat:.36});
 const blush=plastic('#dc8e86',{roughness:.64,clearcoat:.2});
 const brown=plastic('#76513c',{roughness:.55,clearcoat:.28});
 const brownDark=plastic('#402a25',{roughness:.38,clearcoat:.44});
 const blue=plastic('#4d88c7',{roughness:.22,clearcoat:.72});
 const eye=plastic('#1d1b22',{roughness:.14,clearcoat:.78});
 const white=plastic('#fffdf4',{roughness:.38,clearcoat:.5});
 const black=plastic('#252229',{roughness:.38,clearcoat:.48});
 const gold=plastic('#d9a442',{roughness:.26,metalness:.68,clearcoat:.4});
 const mouth=plastic('#713038',{roughness:.42,clearcoat:.35});

 add(root,new T.CylinderGeometry(.48,.52,.09,28),plastic('#26342f',{roughness:.72}),[0,.045,0]);
 // 红披风只包住背面，不挡住正面衣服。
 add(root,new T.CylinderGeometry(.34,.59,.98,24,1,true,Math.PI*.5,Math.PI),red,[0,.72,-.01],[1,1,1]);

 // 黑裤、短靴与金色鞋扣。
 for(const side of [-1,1]){
  capsule(root,black,[side*.17,.38,.03],.17,.13,[0,0,side*.03]);
  ball(root,black,[side*.18,.17,.16],[.18,.115,.27],16);
  add(root,new T.BoxGeometry(.34,.035,.32),gold,[side*.18,.075,.17]);
  ball(root,gold,[side*.18,.18,.40],[.035,.035,.025],10);
 }

 // 白毛衣、腰带与红色袖子。
 add(root,new T.CylinderGeometry(.37,.45,.58,24,1,false),cream,[0,.80,.03]);
 add(root,new T.TorusGeometry(.405,.07,9,24),creamShadow,[0,.58,.03],[1,1,1],[Math.PI*.5,0,0]);
 add(root,new T.CylinderGeometry(.425,.425,.075,24,1,false),black,[0,.58,.03]);
 add(root,new T.BoxGeometry(.17,.15,.06),gold,[0,.58,.43]);
 add(root,new T.BoxGeometry(.09,.07,.065),black,[0,.58,.47]);
 for(const side of [-1,1]){
  capsule(root,red,[side*.47,.79,.04],.38,.12,[0,0,side*-.16]);
  add(root,new T.TorusGeometry(.125,.032,8,18),cream,[side*.48,.57,.04],[1,1,1],[Math.PI*.5,0,0]);
  ball(root,peach,[side*.48,.49,.05],[.115,.11,.10],14);
 }

 // 黑白菱格围巾斜穿过胸前。
 for(let i=0;i<6;i++){
  const light=i%2===0;
  add(root,new T.BoxGeometry(.145,.145,.045),light?cream:black,[-.27+i*.105,1.005-i*.066,.405],[1,1,1],[0,0,-.56]);
 }

 // 头部、耳朵、棕发与蓝色眼睛。
 ball(root,peach,[0,1.36,.06],[.46,.43,.41],22);
 for(const side of [-1,1])ball(root,peach,[side*.44,1.34,.03],[.10,.14,.09],14);
 ball(root,brown,[0,1.62,.02],[.48,.24,.42],22);
 ball(root,brown,[-.25,1.56,.34],[.21,.18,.12],[0,0,-.26]);
 ball(root,brown,[0,1.60,.36],[.22,.17,.12],[0,0,.04]);
 ball(root,brown,[.24,1.55,.34],[.20,.19,.11],[0,0,.3]);
 capsule(root,brown,[-.41,1.40,.04],.23,.08,[0,0,.09]);
 capsule(root,brown,[.41,1.40,.04],.23,.08,[0,0,-.09]);

 for(const side of [-1,1]){
  ball(root,white,[side*.175,1.39,.42],[.115,.092,.04],16);
  ball(root,blue,[side*.17,1.39,.455],[.052,.074,.028],14);
  ball(root,eye,[side*.17,1.385,.478],[.023,.052,.017],12);
  ball(root,white,[side*.185,1.415,.495],[.014,.019,.009],9);
  add(root,new T.BoxGeometry(.17,.035,.028),brownDark,[side*.185,1.535,.405],[1,1,1],[0,0,side*.25]);
  ball(root,blush,[side*.31,1.25,.375],[.075,.043,.022],13);
 }
 add(root,new T.TorusGeometry(.073,.016,7,18,Math.PI),mouth,[0,1.195,.445],[1,.78,1]);

 // 红色圣诞帽、白色帽檐、弯下的帽尖与金色绒球。
 const hat=new T.Group();root.add(hat);
 add(hat,new T.ConeGeometry(.46,.64,26,1,false),red,[.025,1.96,-.015],[1,1,1],[0,0,.34]);
 add(hat,new T.TorusGeometry(.39,.095,11,28),cream,[0,.04,.01],[1,1,1],[Math.PI*.5,0,-.13]);
 cylinderBetween(hat,[-.23,.35,-.02],[-.43,.20,-.03],.105,red,12);
 ball(hat,gold,[-.48,.17,-.03],[.145,.145,.14],18);
}

const PHOTO_FIGURES={
 lulu:{src:'./public/figures/lulu.png',width:1.03,height:1.48,frame:'#f0c34f',base:'#dba742',accent:'#ffd96b'},
 rayanDeer:{src:'./public/figures/rayan-deer.png',width:1.00,height:1.50,frame:'#ead9bd',base:'#8a6e4d',accent:'#f2d49a'},
 rayanSanta:{src:'./public/figures/rayan-santa.png',width:1.10,height:1.48,frame:'#d6b16d',base:'#9a3036',accent:'#f0c368'},
};

function roundedPhotoTexture(source,accent){
 const scale=Math.min(1,920/Math.max(source.width,source.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.round(source.width*scale);canvas.height=Math.round(source.height*scale);
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,r=Math.min(w,h)*.055;
 ctx.clearRect(0,0,w,h);
 ctx.save();
 ctx.beginPath();ctx.roundRect(5,5,w-10,h-10,r);ctx.clip();
 ctx.drawImage(source,0,0,w,h);

 // 保留照片原貌，只压一层很淡的影棚高光与底部暗角，让卡面融入礼物舞台。
 const gloss=ctx.createLinearGradient(0,0,w,h);
 gloss.addColorStop(0,'rgba(255,248,225,.15)');gloss.addColorStop(.32,'rgba(255,255,255,0)');gloss.addColorStop(1,'rgba(22,12,20,.14)');
 ctx.fillStyle=gloss;ctx.fillRect(0,0,w,h);
 const shade=ctx.createLinearGradient(0,h*.72,0,h);
 shade.addColorStop(0,'rgba(8,5,12,0)');shade.addColorStop(1,'rgba(8,5,12,.24)');
 ctx.fillStyle=shade;ctx.fillRect(0,h*.70,w,h*.30);
 ctx.restore();

 ctx.strokeStyle='rgba(255,241,197,.92)';ctx.lineWidth=Math.max(5,w*.012);
 ctx.beginPath();ctx.roundRect(6,6,w-12,h-12,r-1);ctx.stroke();
 ctx.strokeStyle=accent;ctx.lineWidth=Math.max(2,w*.005);
 ctx.beginPath();ctx.roundRect(13,13,w-26,h-26,r-5);ctx.stroke();

 // 右上角的一颗小金星是实体卡框的延伸。
 ctx.save();ctx.translate(w*.88,h*.09);ctx.fillStyle='rgba(255,230,156,.96)';ctx.shadowColor='#ffd374';ctx.shadowBlur=12;
 ctx.beginPath();ctx.moveTo(0,-18);ctx.quadraticCurveTo(4,-4,18,0);ctx.quadraticCurveTo(4,4,0,18);ctx.quadraticCurveTo(-4,4,-18,0);ctx.quadraticCurveTo(-4,-4,0,-18);ctx.fill();
 ctx.restore();

 const texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 return texture;
}

// 礼盒开盖后的照片收藏立牌：真实照片作为正面，厚圆角卡框和底座仍参与舞台光照。
function photoFigure(kind){
 const config=PHOTO_FIGURES[kind];
 if(!config)return null;
 const root=new T.Group(),card=new T.Group();
 const baseHeight=.10,cardY=baseHeight+config.height*.5+.03;
 root.add(card);

 const back=plastic(config.frame,{roughness:.34,metalness:.56,clearcoat:.5});
 const inner=plastic('#211b24',{roughness:.72,metalness:.08,clearcoat:.16});
 const gold=plastic(config.accent,{roughness:.24,metalness:.72,clearcoat:.5});
 const base=plastic(config.base,{roughness:.38,metalness:.42,clearcoat:.44});

 add(card,new RoundedBoxGeometry(config.width+.15,config.height+.15,.10,4,.085),back,[0,cardY,-.02]);
 add(card,new RoundedBoxGeometry(config.width+.045,config.height+.045,.035,3,.060),inner,[0,cardY,.046]);

 const photoMat=new T.MeshBasicMaterial({color:'#d8c7b0',transparent:true,alphaTest:.02,toneMapped:false,side:T.DoubleSide});
 const photo=add(card,new T.PlaneGeometry(config.width,config.height),photoMat,[0,cardY,.071]);
 new T.TextureLoader().load(config.src,texture=>{
  const ready=roundedPhotoTexture(texture.image,config.accent);
  texture.dispose();photoMat.map=ready;photoMat.color.set('#ffffff');photoMat.needsUpdate=true;
 });

 add(root,new T.CylinderGeometry(.40,.47,baseHeight,30),base,[0,baseHeight*.5,0]);
 add(root,new T.TorusGeometry(.415,.026,8,30),gold,[0,.09,0],[1,1,1],[Math.PI*.5,0,0]);
 for(const side of [-1,1]){
  const star=add(card,new T.OctahedronGeometry(.060,0),gold,[side*(config.width*.5+.105),cardY+config.height*.5-.02,.062],[1,1,.44],[0,0,Math.PI*.25]);
  star.scale.z=.36;
 }
 // 背后的小支架让立牌不只是悬空的一张平面贴图。
 add(root,new T.CylinderGeometry(.045,.065,config.height*.48,12),base,[0,baseHeight+config.height*.20,-.115],[1,1,1],[Math.PI*.16,0,0]);
 root.userData.figureHeight=cardY+config.height*.5+.09;
 root.userData.photoFigure=kind;
 return root;
}

export function customFigure(kind){
 return photoFigure(kind);
}
