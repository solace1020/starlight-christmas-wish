import * as T from 'three';

// 轻量泛光：把画面里最亮的一层（灯带、星星、星尘）单独抽出做多级模糊再叠加，
// 让整棵树有“灯火在发光”的梦幻感，而不需要额外的后处理依赖。
const quad=new T.PlaneGeometry(2,2);
const flatCamera=new T.Camera();

function pass(fragmentShader,uniforms){
 const material=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:false,transparent:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader,
 });
 const mesh=new T.Mesh(quad,material);
 mesh.frustumCulled=false;
 const scene=new T.Scene();
 scene.add(mesh);
 return {scene,material,uniforms};
}

export function makeBloom(renderer,lite=false){
 let w=1,h=1,dpr=1;
 const sceneRT=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,stencilBuffer:false,samples:lite?0:4});
 const glowA=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false});
 const glowB=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false});
 sceneRT.texture.minFilter=sceneRT.texture.magFilter=T.LinearFilter;
 for(const rt of [glowA,glowB]){rt.texture.minFilter=rt.texture.magFilter=T.LinearFilter}

 const bright=pass(`
  uniform sampler2D source;uniform float threshold;varying vec2 vUv;
  void main(){
   // 半浮点目标里叠加色会远超 1，先按显示范围截断再取亮部，否则泛光会整片糊白。
   vec3 c=clamp(texture2D(source,vUv).rgb,0.,1.);
   float l=max(c.r,max(c.g,c.b));
   float k=max(0.,min(1.,l-threshold))/max(.0001,1.-threshold);
   gl_FragColor=vec4(c*k*k,1.);
  }`,{source:{value:sceneRT.texture},threshold:{value:.88}});

 const blur=pass(`
  uniform sampler2D source;uniform vec2 direction;varying vec2 vUv;
  void main(){
   vec3 sum=vec3(0.);
   sum+=texture2D(source,vUv-direction*3.230769).rgb*.070270;
   sum+=texture2D(source,vUv-direction*1.384615).rgb*.316216;
   sum+=texture2D(source,vUv).rgb*.227027;
   sum+=texture2D(source,vUv+direction*1.384615).rgb*.316216;
   sum+=texture2D(source,vUv+direction*3.230769).rgb*.070270;
   gl_FragColor=vec4(sum,1.);
  }`,{source:{value:glowA.texture},direction:{value:new T.Vector2()}});

 const composite=pass(`
  uniform sampler2D source;uniform sampler2D glow;uniform float strength;varying vec2 vUv;
  void main(){
   vec3 base=texture2D(source,vUv).rgb;
   vec3 add=texture2D(glow,vUv).rgb*strength;
   // 屏幕混合叠加：亮处不再继续加白，只在暗部与中调形成光晕，避免整棵树过曝。
   vec3 outC=1.-(1.-clamp(base,0.,1.))*(1.-clamp(add,0.,1.));
   gl_FragColor=vec4(outC,1.);
   #include <colorspace_fragment>
  }`,{source:{value:sceneRT.texture},glow:{value:glowB.texture},strength:{value:.20}});

 function setSize(width,height,pixelRatio){
  const bw=Math.max(2,Math.round(width*pixelRatio)),bh=Math.max(2,Math.round(height*pixelRatio));
  if(bw===w&&bh===h)return;
  w=bw;h=bh;dpr=pixelRatio;
  sceneRT.setSize(w,h);
  const gw=Math.max(2,Math.round(w*(lite?.28:.35))),gh=Math.max(2,Math.round(h*(lite?.28:.35)));
  glowA.setSize(gw,gh);glowB.setSize(gw,gh);
 }

 function render(scene,camera){
  renderer.setRenderTarget(sceneRT);
  renderer.clear();
  renderer.render(scene,camera);

  renderer.setRenderTarget(glowB);
  renderer.render(bright.scene,flatCamera);

  blur.uniforms.source.value=glowB.texture;
  blur.uniforms.direction.value.set(1/glowB.width,0);
  renderer.setRenderTarget(glowA);
  renderer.render(blur.scene,flatCamera);

  blur.uniforms.source.value=glowA.texture;
  blur.uniforms.direction.value.set(0,1/glowA.height);
  renderer.setRenderTarget(glowB);
  renderer.render(blur.scene,flatCamera);

  renderer.setRenderTarget(null);
  renderer.render(composite.scene,flatCamera);
 }

 return {setSize,render,uniforms:{strength:composite.uniforms.strength,threshold:bright.uniforms.threshold}};
}
