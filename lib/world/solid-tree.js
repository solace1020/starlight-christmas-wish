import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {random} from './random.js';
import {height,widthAt} from './aurora-tree.js';

// 实体圣诞树：程序化生成的树枝 + 针叶（来自 E:\shengdanshu 的形象），
// 坐标以树底 y=0 为原点、总高 height，由外部 treeBody 平移到 startY。
const TAU=Math.PI*2;
const dummy=new T.Object3D(),up=new T.Vector3(0,1,0);

function needleGeometry(lite){
 const rng=random(5479);
 const vertices=[],colors=[],wood=[];
 // 以原版深杉绿为底：饱和度与对比度拉高，亮度略提，保留真实松针的深浅层次。
 const shades=['#16573a','#1e7a4a','#28965a','#0f422d','#30a868','#1b7048','#3bb97a'].map(v=>new T.Color(v));
 const frosts=['#6f9c88','#96bfa9','#c6dfd1'].map(v=>new T.Color(v));
 const tip=new T.Vector3(),branch=new T.Vector3();
 const stock=new T.CylinderGeometry(.61,1,1,5,1).toNonIndexed();
 const branches=lite?19:23;
 for(let tier=0;tier<branches;tier++){
  const level=.055+tier/(branches-1)*.917;
  const spokes=Math.round(17-level*9);
  for(let j=0;j<spokes;j++){
   const theta=(j/spokes)*TAU+tier*.83+(rng()-.5)*.30;
   const length=widthAt(level)*(.76+.30*rng());
   const y=height*level+(rng()-.5)*.34;
   const x=Math.cos(theta),z=Math.sin(theta);
   const lift=(rng()-.41)*.41+.17;
   const curl=.54+length*.065;
   const curve=new T.CubicBezierCurve3(
    new T.Vector3(x*.12,y,z*.12),
    new T.Vector3(x*length*.40,y-.36,z*length*.40),
    new T.Vector3(x*length*.76,y+lift-curl,z*length*.76),
    new T.Vector3(x*length,y+lift,z*length)
   );
   for(let k=0;k<4;k++){
    const a=curve.getPoint(k/4),b=curve.getPoint((k+1)/4);
    branch.subVectors(b,a);
    dummy.position.copy(a).lerp(b,.5);
    dummy.quaternion.setFromUnitVectors(up,tip.copy(branch).normalize());
    const thickness=(.027+length*.011)*(1-k*.17);
    dummy.scale.set(thickness,branch.length(),thickness);
    dummy.updateMatrix();
    wood.push(stock.clone().applyMatrix4(dummy.matrix));
   }
   const sprigs=lite?26:35;
   for(let k=0;k<sprigs;k++){
    const u=.08+k/sprigs*.91;
    const node=curve.getPoint(u);
    const angle=theta+(k%2?1:-1)*(.29+rng()*1.32);
    const alongX=Math.cos(angle),alongZ=Math.sin(angle);
    const sprigLength=(.10+length*.175)*Math.pow(1-u,.45)*(.64+.61*rng());
    const sprigRise=.14+rng()*.55;
    const needles=lite?11:15;
    const spruce=shades[Math.floor(rng()*shades.length)];
    const under=rng()<.22;
    for(let n=0;n<needles;n++){
     const v=(n+.4)/needles,spin=n*2.399963+(rng()-.5)*.78;
     const xx=node.x+alongX*sprigLength*v;
     const zz=node.z+alongZ*sprigLength*v;
     const yy=node.y+sprigLength*v*sprigRise;
     const slender=(.095+rng()*.17+length*.016)*(1-v*.55);
     const ox=Math.cos(spin)*Math.sin(angle),oz=-Math.cos(spin)*Math.cos(angle);
     const oy=Math.sin(spin)*.78+(under?-.17:.22);
     const blade=.012+rng()*.019;
     const blX=Math.sin(angle)*blade,blZ=-Math.cos(angle)*blade;
     vertices.push(xx-blX,yy-.007,zz-blZ,xx+blX,yy+.009,zz+blZ,
      xx+(ox+alongX*.40)*slender,yy+oy*slender,zz+(oz+alongZ*.40)*slender);
     const frost=oy>.31&&rng()<.15&&u>.49;
     const shade=frost?frosts[Math.floor(rng()*frosts.length)]:spruce;
     const value=.52+rng()*.48;
     colors.push(spruce.r*.42,spruce.g*.42,spruce.b*.42,
      spruce.r*value,spruce.g*value,spruce.b*value,shade.r*1.15,shade.g*1.15,shade.b*1.15);
    }
   }
  }
 }
 stock.dispose();
 const needles=new T.BufferGeometry();
 needles.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 needles.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 needles.computeVertexNormals();
 const branchGeo=mergeGeometries(wood);
 wood.forEach(g=>g.dispose());
 return {needles,branches:branchGeo};
}

export function makeSolidTree(lite=false){
 const group=new T.Group();
 const {needles,branches}=needleGeometry(lite);
 // 针叶用不受方向光影响的着色：整棵树统一呈现暗面的深松绿，不会一侧亮一侧暗。
 // 明暗层次由顶点色控制（枝干深处偏暗、叶尖略亮、少量霜白）。
 const needleMaterial=new T.MeshBasicMaterial({
  vertexColors:true,side:T.DoubleSide
 });
 const woodMaterial=new T.MeshStandardMaterial({color:'#4a3826',roughness:.92});
 group.add(new T.Mesh(branches,woodMaterial),new T.Mesh(needles,needleMaterial));
 const trunk=new T.Mesh(new T.CylinderGeometry(.13,.28,2.55,9),woodMaterial);
 trunk.position.y=.68;
 group.add(trunk);
 return {group,materials:[needleMaterial,woodMaterial]};
}
