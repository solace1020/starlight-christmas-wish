import * as T from 'three';
import {instantiateModel} from './models.js';
import {customFigure} from './custom-figures.js';

// 礼盒内容全部使用真实 3D 模型；原来的雪人与程序化玩偶已移除。
const GLB_KINDS={santa:'santa',deer:'deer',minitree:'minitree',teddy:'teddy'};

function fallbackBox(seed){
 const g=new T.Group();
 const paper=new T.MeshPhysicalMaterial({color:seed%2?'#2d7561':'#a02a41',roughness:.58,metalness:.18,clearcoat:.2});
 const ribbon=new T.MeshPhysicalMaterial({color:'#f2c14e',roughness:.3,metalness:.55,clearcoat:.4});
 const body=new T.Mesh(new T.BoxGeometry(.5,.42,.42),paper);body.position.y=.21;g.add(body);
 const bandA=new T.Mesh(new T.BoxGeometry(.52,.43,.09),ribbon);bandA.position.y=.21;g.add(bandA);
 const bandB=new T.Mesh(new T.BoxGeometry(.09,.43,.44),ribbon);bandB.position.y=.21;g.add(bandB);
 return g;
}

export function holidayToy(kind,seed=0){
 const figure=customFigure(kind);
 if(figure)return figure;
 const g=new T.Group();
 let model=GLB_KINDS[kind];
 if(kind==='sock')model=seed%2?'sockgreen':'sock';
 if(!model){g.add(fallbackBox(seed));return g}
 const state=instantiateModel(model,g,1.55);
 if(state==='missing')g.add(fallbackBox(seed));
 return g;
}
