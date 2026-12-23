import {engrave,prepareGlyphs} from './lib/engrave.js';
import {MAX_PHOTOS,MIN_GIFTS,MAX_GIFTS,GIFT_KINDS,GIFT_LABELS,defaultGift,giftPalette,normalizeGiftSettings} from './lib/settings.mjs';
import {prefs,savePrefs,media,compressPhoto,shareGift,api,decodeStaticShare} from './lib/storage.js?v=20261223-photo-share';
import {compressAudio} from './lib/audio.js';
import {CameraGestures,GestureState} from './lib/gestures.js';
const $=(id,scope=document)=>scope.getElementById?scope.getElementById(id):scope.querySelector('#'+id);
const all=(s,root=document)=>[...root.querySelectorAll(s)];
const art={
 music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>',
 eye:'<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
 'eye-off':'<path d="M3 3l18 18M10 6a10 10 0 0 1 2-.5c6.5 0 10 6.5 10 6.5s-1 1.7-3 3.5m-3 2.3a10 10 0 0 1-4 .7C5.5 18.5 2 12 2 12s1.5-2.7 4.4-4.6"/>',
 spark:'<path d="M12 2c1.5 6.5 3.5 8.5 10 10-6.5 1.5-8.5 3.5-10 10C10.5 15.5 8.5 13.5 2 12c6.5-1.5 8.5-3.5 10-10Z"/>',
 arrow:'<path d="M4 12h15m-6-5 6 5-6 5"/>',
 scatter:'<path d="m12 9 3 3-3 3-3-3 3-3ZM12 2v4m0 12v4M2 12h4m12 0h4M4.9 4.9l2.8 2.8m8.6 8.6 2.8 2.8m0-14.2-2.8 2.8m-8.6 8.6-2.8 2.8"/>',
 photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 5"/><circle cx="16" cy="8.5" r="1.4"/>',
 gift:'<rect x="4" y="10" width="16" height="11" rx="1"/><path d="M12 7v14M4 13h16M12 8c-1.7.2-5 .2-5-2 0-2.8 4-2 5 2Zm0 0c1.7.2 5 .2 5-2 0-2.8-4-2-5 2Z"/>',
 camera:'<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.9l1.2-2h6.8l1.2 2h1.9A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5Z"/><circle cx="12" cy="13" r="3.6"/>',
 send:'<path d="m3 11 18-8-6.5 18-3.7-7L3 11Zm7.8 3L21 3"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 fast:'<path d="m4 5 7 7-7 7m9-14 7 7-7 7"/>',
 upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6"/>',
 unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M9 10V7a4 4 0 0 1 7-2.6m-4 10v2"/>'
 ,account:'<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/>'
};
const icon=name=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+art[name]+'</svg>';
const enhance=(scope=document)=>all('[data-icon]',scope).forEach(el=>{el.innerHTML=icon(el.dataset.icon)});
enhance();
const root=$('experience'),dialog=$('dialog'),canvas=$('sky'),audio=$('audio'),gestureVideo=$('gesture-video');
const stock='https://cdn.jsdelivr.net/gh/wdaaaa/nocturne-de-noel@e5abdfa6657bd707f777552e6962105eb5bfaa09/public/audio/christmas-ikson-night.mp3';
let model=prefs(),received=false,photos=[],customMusic,musicURL;
let accountUser=null,accountSyncTimer=0,accountSyncing=false;
let musicRevision=0,wishPlayback=null;
let scene,sceneReady=false,introFading=false,openMinimum=false,openingGuide=false,skipIntro=false;
let mode='tree',toastTimer,cleanModal,returnFocus,formToken=0,shareBusy=false,capturedPress=false;
let pendingPhotos;
let modalKind='',focusGiftIndex=null;
const escapeText=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(label,extra='',primary=false)=>'<button type="button" class="'+(primary?'action':'subaction')+'" '+extra+'>'+label+'</button>';
function toast(message){const t=$('toast');t.textContent=message;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),2900)}
function save(){if(!received&&!savePrefs(model))toast('当前浏览器无法保存，改动仅在本次访问有效。');queueAccountSync()}
function profileSnapshot(){
 return {
  wish:model.wish||'',initials:model.initials||'',palette:giftPalette(model.palette),
  giftCount:model.giftCount,gold:Boolean(model.gold),giftSeed:model.giftSeed>>>0,
  customGiftCount:Boolean(model.customGiftCount),notes:model.notes||{},giftKinds:model.giftKinds||{},
 };
}
async function accountRequest(path,options={}){
 let response;
 try{response=await fetch('/api/auth/'+path,{credentials:'same-origin',...options,headers:{...(options.body?{'content-type':'application/json'}:{}),...options.headers}})}
 catch{throw Error('无法连接账号服务，请确认当前地址由项目自带服务提供。')}
 const result=await response.json().catch(()=>null);
 if(!response.ok||!result)throw Error(result?.error||'账号服务暂时不可用');
 return result;
}
function updateAccountButton(){
 const label=$('account-label'),button=$('account');
 label.textContent=accountUser?accountUser.username.slice(0,8):'登录';
 button.classList.toggle('signed-in',Boolean(accountUser));
 button.setAttribute('aria-label',accountUser?'账号：'+accountUser.username:'登录账号');
 button.title=accountUser?'已登录：'+accountUser.username+' · 点击管理账号':'登录 / 注册';
}
function applyAccountProfile(profile){
 if(!profile)return;
 model={...model,...profile,palette:giftPalette(profile.palette),...normalizeGiftSettings(profile.notes,profile.giftKinds)};
 savePrefs(model);scene?.setPalette(model.palette);scene?.closeGift();refreshGifts();updateLabels();
 if(model.wish)prepareGlyphs(model.wish);
}
function queueAccountSync(){
 if(!accountUser)return;
 clearTimeout(accountSyncTimer);
 accountSyncTimer=setTimeout(()=>syncAccountProfile().catch(()=>{}),700);
}
async function syncAccountProfile(status){
 if(!accountUser)throw Error('请先登录');
 if(accountSyncing)return;
 accountSyncing=true;status?.('正在同步…');
 try{
  const result=await accountRequest('profile',{method:'PUT',body:JSON.stringify({profile:profileSnapshot()})});
  accountUser=result.user;updateAccountButton();status?.('已同步到账号');return result;
 }catch(error){
  if(/重新登录|过期/.test(error.message)){accountUser=null;updateAccountButton()}
  status?.(error.message);throw error;
 }finally{accountSyncing=false}
}
async function restoreAccount(){
 try{
  const result=await accountRequest('me');
  if(!result.authenticated)return;
  accountUser=result.user;updateAccountButton();applyAccountProfile(accountUser.profile);
 }catch{ /* 离线静态部署仍可匿名使用 */ }
}
const authMessages={login:'登录后会恢复你在电脑或手机上保存的愿望、礼盒布置与配色。',register:'注册后会立即登录，并把当前电脑上的愿望与礼盒布置保存到账号。'};
function account(){
 if(accountUser){
  const created=new Date(accountUser.createdAt).toLocaleDateString('zh-CN');
  mount('account','我的星夜账号','<section class="account-card"><span class="account-avatar" aria-hidden="true">✦</span><div><strong>'+escapeText(accountUser.username)+'</strong><small>创建于 '+created+' · 会话保留 30 天</small></div></section><p class="account-copy">愿望、礼盒数量与布置、配色已和这个账号关联。照片和音乐仍保存在各自设备中。</p><div class="account-actions"><button type="button" class="action" id="sync-account">立即同步</button><button type="button" class="subaction" id="logout-account">退出登录</button></div><p class="account-sync" id="account-sync" role="status">登录状态正常</p>');
  $('sync-account').onclick=async()=>{const status=text=>$('account-sync').textContent=text;try{await syncAccountProfile(status);toast('账号资料已同步。')}catch(error){status(error.message)}};
  $('logout-account').onclick=async()=>{
   try{await accountRequest('logout',{method:'POST'})}catch{}
   accountUser=null;clearTimeout(accountSyncTimer);updateAccountButton();close();toast('已退出账号，本机内容仍然保留。');
  };return;
 }
 let authMode='login',busy=false;
 mount('account','登录星夜账号','<div class="auth-tabs" role="tablist"><button type="button" data-auth-mode="login" aria-pressed="true">登录</button><button type="button" data-auth-mode="register" aria-pressed="false">注册新账号</button></div><form id="account-form" novalidate><label class="field">用户名<input id="account-name" name="username" autocomplete="username" maxlength="20" placeholder="3–20 个字符" data-focus></label><label class="field">密码<input id="account-password" name="password" type="password" autocomplete="current-password" maxlength="72" placeholder="至少 6 个字符"></label><label class="field" id="account-confirm-field" hidden>确认密码<input id="account-confirm" type="password" autocomplete="new-password" maxlength="72" placeholder="再次输入密码"></label><p class="auth-hint" id="auth-hint">'+authMessages.login+'</p><p class="auth-error" id="auth-error" role="alert"></p><div class="modal-actions"><button type="submit" class="action" id="auth-submit">登录</button></div></form><p class="auth-cross">电脑网页与手机网页使用同一账号登录；手机需访问服务启动时显示的 Wi-Fi 地址。</p>');
 const draw=()=>{
  all('[data-auth-mode]',dialog).forEach(button=>button.setAttribute('aria-pressed',button.dataset.authMode===authMode));
  $('account-confirm-field').hidden=authMode!=='register';$('auth-hint').textContent=authMessages[authMode];$('auth-submit').textContent=authMode==='register'?'注册并登录':'登录';
  $('account-password').autocomplete=authMode==='register'?'new-password':'current-password';$('auth-error').textContent='';
 };
 all('[data-auth-mode]',dialog).forEach(button=>button.onclick=()=>{authMode=button.dataset.authMode;draw();(authMode==='register'?$('account-password'):$('account-name')).focus()});
 $('account-form').onsubmit=async event=>{
  event.preventDefault();if(busy)return;
  const username=$('account-name').value.trim(),password=$('account-password').value,confirm=$('account-confirm').value,error=$('auth-error');
  if(username.length<3){error.textContent='用户名至少需要 3 个字符。';$('account-name').focus();return}
  if(password.length<6){error.textContent='密码至少需要 6 个字符。';$('account-password').focus();return}
  if(authMode==='register'&&password!==confirm){error.textContent='两次输入的密码不一致。';$('account-confirm').focus();return}
  busy=true;$('auth-submit').disabled=true;$('auth-submit').textContent=authMode==='register'?'正在创建账号…':'正在登录…';
  try{
   const result=await accountRequest(authMode,{method:'POST',body:JSON.stringify({username,password,...(authMode==='register'?{profile:profileSnapshot()}:{})})});
   accountUser=result.user;updateAccountButton();applyAccountProfile(result.user.profile);close();toast(authMode==='register'?'账号已创建并登录。':'欢迎回来，'+accountUser.username+'。');
  }catch(error){error.textContent=error.message;$('auth-submit').disabled=false;busy=false;draw();error.textContent=error.message}
 };
 draw();
}
function prop(key,value){model[key]=value;save()}
function mount(kind,title,html,{pickFocus=true}={}){
 if(wishPlayback)endWish();
 cleanModal?.();cleanModal=null;formToken++;
 if(!dialog.open)returnFocus=document.activeElement;
 modalKind=kind;dialog.dataset.kind=kind;
 dialog.innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+title+'</h2><button type="button" class="ghost" aria-label="关闭" data-close>'+icon('close')+'</button></div>'+html;
 enhance(dialog);
 for(const x of all('[data-close]',dialog))x.addEventListener('click',close);
 scene?.setMenuOpen(true);
 if(!dialog.open)dialog.showModal();
 if(pickFocus)dialog.querySelector('[data-focus]')?.focus();
}
function close(){
 if(!dialog.open)return;
 cleanModal?.();cleanModal=null;formToken++;modalKind='';
 scene?.setMenuOpen(false);
 dialog.close();if(returnFocus?.isConnected&&!returnFocus.hidden)returnFocus.focus({preventScroll:true});
 if(openingGuide){openingGuide=false;skipIntro=true;finishIntro();}
}
dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
dialog.addEventListener('pointerdown',e=>{capturedPress=e.target===dialog});
dialog.addEventListener('pointerup',e=>{if(capturedPress&&e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}capturedPress=false});
function updateLabels(){
 $('star').setAttribute('aria-label',model.wish?'点击树顶星星重温愿望':'点击树顶星星许愿');
 $('scatter').setAttribute('aria-pressed',mode==='scatter');
 $('scatter-label').textContent=mode==='scatter'?'聚拢':'散开';
}
function setMode(next){mode=next;root.dataset.mode=next;scene?.setMode(next);updateLabels()}
function refreshGifts(){scene?.setGifts(model.giftCount,model.notes,model.gold,model.giftKinds,model.giftSeed)}
function refreshOrbit(){scene?.setPhotos(photos.slice(0,MAX_PHOTOS))}
function positionScene(s){
 const {sx,sy,show}=s.positions;
 if(s.chosen&&s.chosen.clock>.62)root.dataset.focusReady='true';
 const star=$('star');
 star.hidden=show<.65||Boolean(s.chosen)||Boolean(s.gallery.selected);
 star.style.transform='translate3d('+sx+'px,'+sy+'px,0) translate(-50%,-50%)';
}
function showObjectUI(kind){
 root.dataset.focus=kind||'';
 delete root.dataset.focusReady;
 $('focus-tools').hidden=!kind;
}
function giftFocus(index,state,note,kind){
 focusGiftIndex=index;showObjectUI(index===null?'':'gift');
 $('open-present').hidden=state!=='closed';$('edit-present').hidden=state!=='open';
 $('object-caption').textContent=state==='closed'?'再点一次礼盒，揭开惊喜':state==='open'?(note?'一张写给你的纸条':kind==='apple'?'平安喜乐，岁岁如愿。':GIFT_LABELS[kind]||'你的礼物'):'';
 $('object-caption').setAttribute('aria-label',state==='open'&&note?note:$('object-caption').textContent);
}
function photoFocus(id){
 showObjectUI(id?'photo':'');$('open-present').hidden=true;$('edit-present').hidden=true;
 $('object-caption').textContent=id?'拍立得 · 点外侧星空收回':'';
 $('object-caption').removeAttribute('aria-label');
}
function showWish(){model.wish?readWish():editWish();}
function finishIntro(){
 if(introFading||!sceneReady||openingGuide||(!skipIntro&&!openMinimum))return;
 introFading=true;clearTimeout(introTimer);
 const intro=$('opening');intro.classList.add('leaving');intro.inert=true;root.inert=false;
 audio.play().catch(()=>{});
 setTimeout(()=>intro.hidden=true,610);
}
$('skip-opening').onclick=()=>{skipIntro=true;$('skip-opening').textContent=sceneReady?'跳过':'正在点亮星空…';finishIntro()};
$('opening-guide').onclick=()=>{openingGuide=true;guide()};
const initialStars=document.createDocumentFragment();
let introSeed=13061;
const rn=()=>{introSeed=(Math.imul(introSeed,1664525)+1013904223)>>>0;return introSeed/4294967296};
for(let i=0;i<240;i++){
 const x=document.createElement('i'),w=rn();
 x.className=w>.93?'opening-cross':'opening-dot';
 x.style.cssText='--ix:'+(rn()*100).toFixed(3)+'%;--iy:'+(rn()*100).toFixed(3)+'%;--is:'+(.75+Math.pow(w,4)*3.7)+'px;--io:'+(.16+rn()*.65)+';--id:'+(-rn()*7)+'s;--it:'+(2+rn()*4)+'s;--ic:'+['#b7eaf4','#f5cc99','#b7acff','#92eccc'][i%4];
 initialStars.append(x);
}
$('opening-stars').append(initialStars);
const introTimer=setTimeout(()=>{openMinimum=true;finishIntro()},1400);
requestAnimationFrame(()=>requestAnimationFrame(async()=>{
 try{
  const {Scene}=await import('./scene.js');
  const {preloadCritical}=await import('./lib/world/models.js');
  await preloadCritical({giftbox:1,wreath:.92,stockings:.62});
  scene=new Scene(canvas,{onPosition:positionScene,onInteract:()=>setMode(mode==='scatter'?'tree':'scatter'),onGift:giftFocus,onPhoto:photoFocus,onStar:showWish,onReady:()=>{sceneReady=true;finishIntro()}});
  if(new URLSearchParams(location.search).has('debug'))window.__nocturneScene=scene;
  scene.setPalette(model.palette);refreshGifts();refreshOrbit();
 }catch(error){console.error(error);$('webgl-error').hidden=false;sceneReady=true;finishIntro();}
}));
updateLabels();
$('open-present').onclick=()=>scene?.openGift();
$('edit-present').onclick=()=>{if(focusGiftIndex!==null)editGift(focusGiftIndex)};
$('close-object').onclick=()=>{scene?.closeGift();scene?.selectPhoto(null)};

function setMusic(file,play=false){
 const old=musicURL;
 customMusic=file;musicURL=file?URL.createObjectURL(file.blob):null;
 audio.src=musicURL||stock;audio.volume=.55;if(old)URL.revokeObjectURL(old);if(play)audio.play().catch(()=>toast('这首音乐无法播放，请换一个音频文件。'));
}
setMusic(null);
// 浏览器拦截自动播放时，第一次点击/触摸补上音乐。
document.addEventListener('pointerdown',()=>{if(audio.paused&&!customMusic)audio.play().catch(()=>{})},{once:true,capture:true});
function toggleSound(){if(audio.paused)audio.play().catch(()=>toast('音乐暂未播放，请检查音频文件。'));else audio.pause()}
function updateSound(){const on=!audio.paused;$('sound').setAttribute('aria-pressed',on);$('sound').setAttribute('aria-label',on?'暂停音乐':'播放音乐');$('sound-label').textContent=on?'播放中':'音乐'}
audio.addEventListener('play',updateSound);audio.addEventListener('pause',updateSound);audio.addEventListener('error',updateSound);
$('sound').onclick=toggleSound;
$('sound').addEventListener('contextmenu',e=>{e.preventDefault();openMusic()});
$('hide-ui').onclick=()=>{
 const hidden=root.classList.toggle('immersive');$('hide-ui').setAttribute('aria-pressed',hidden);$('hide-ui').setAttribute('aria-label',hidden?'恢复界面':'隐藏界面');
 $('hide-label').textContent=hidden?'显示':'沉浸';$('hide-ui').querySelector('[data-icon]').innerHTML=icon(hidden?'eye-off':'eye');
};
$('scatter').onclick=()=>setMode(mode==='scatter'?'tree':'scatter');
$('star').onclick=showWish;
function editWish(){
 mount('wish','把愿望交给圣诞星','<p class="dialog-copy">写下一句话。保存后，圣诞星会把它化成星尘。</p><form id="wish-form"><label class="field" for="wish-text">我的圣诞愿望<textarea id="wish-text" rows="4" maxlength="80" placeholder="愿今年的所有温柔……" data-focus></textarea></label><div class="modal-actions">'+button('清空','id="wish-clear"')+'<button type="submit" class="action">保存愿望</button></div></form>');
 $('wish-text').value=model.wish;$('wish-clear').onclick=()=>{$('wish-text').value='';$('wish-text').focus()};
 $('wish-form').onsubmit=e=>{
  e.preventDefault();const text=$('wish-text').value.trim();
  if(!text&&!model.wish){$('wish-text').focus();return}
  prop('wish',text);updateLabels();close();if(text)readWish();else toast('愿望已清空。');
 };
}
function endWish(){
 if(!wishPlayback)return;
 wishPlayback.stop();wishPlayback=null;$('wish-stage').hidden=true;delete root.dataset.wish;scene?.finishWish();
}
function readWish(){
 endWish();if(!model.wish||!scene)return;
 scene.startWish();root.dataset.wish='writing';$('wish-stage').hidden=false;
 $('wish-particles').setAttribute('aria-label','星尘正在刻下愿望');
 wishPlayback=engrave($('wish-particles'),model.wish,{onWrite:()=>{root.dataset.wish='fading';scene.finishWish()},onEnd:endWish});
}
$('wish-edit').onclick=()=>{endWish();editWish()};
$('wish-ff').onclick=()=>wishPlayback?.faster();
$('wish-stop').onclick=endWish;
function wishGuide(){
 mount('wish-guide','圣诞星','<p class="star-guide-emblem" aria-hidden="true">✦</p><p class="dialog-copy star-guide-copy">快点击树上的圣诞星许下你的愿望吧！会有惊喜哦！</p><div class="modal-actions">'+button('回到星空','data-close',true)+'</div>');
}
function resolveGift(i){return model.giftKinds[i]||defaultGift(i,model.giftSeed)}
const giftArt={apple:'🍎',lulu:'🦫',rayanDeer:'🦌',rayanSanta:'🎅',minitree:'🎄',sock:'🧦',teddy:'🧸',deer:'🦌',santa:'🎅',note:'✉'};
function editGift(i,{fromDecor=false}={}){
 let selected=resolveGift(i);
 mount('gift','布置礼盒 '+String(i+1).padStart(2,'0'),'<form id="gift-form"><fieldset class="gift-types"><legend>选择放进礼盒的礼物</legend><div>'+GIFT_KINDS.map(k=>'<button type="button" class="subaction" data-kind-choice="'+k+'"><span aria-hidden="true">'+giftArt[k]+'</span>'+ (k==='note'?'写一张纸条':GIFT_LABELS[k])+'</button>').join('')+'</div></fieldset><div class="gift-editor-info" id="gift-display"></div><label class="field" id="gift-field" for="gift-note">给收到礼物的人<textarea id="gift-note" rows="3" maxlength="60" placeholder="把一句话放进礼盒…"></textarea></label><div class="modal-actions">'+(fromDecor?button('返回布置','id="gift-back"')+button('预览已保存礼物','id="gift-preview"'):'')+'<button type="submit" class="action">保存礼物</button></div></form>');
 const draw=()=>{
  $('gift-display').textContent=selected==='note'?'纸条会在开盖后展开。金色效果开启时，这只礼盒会发光。':'开盖后，'+GIFT_LABELS[selected]+'会从礼盒中浮出。';
  $('gift-field').hidden=selected!=='note';
  all('[data-kind-choice]',dialog).forEach(b=>b.setAttribute('aria-pressed',b.dataset.kindChoice===selected));
 };
 $('gift-note').value=model.notes[i]||'';
 all('[data-kind-choice]',dialog).forEach(b=>b.onclick=()=>{selected=b.dataset.kindChoice;draw();if(selected==='note')$('gift-note').focus()});
 if(fromDecor){$('gift-back').onclick=decor;$('gift-preview').onclick=()=>{close();scene?.focusGift(i)}}
 $('gift-form').onsubmit=e=>{
  e.preventDefault();const note=$('gift-note').value.trim();if(selected==='note'&&!note){$('gift-note').focus();return}
  if(selected==='note')model.notes[i]=note;else delete model.notes[i];
  model.giftKinds[i]=selected;save();scene?.closeGift();refreshGifts();if(fromDecor)decor();else close();
  toast(selected==='note'?'纸条已放进礼盒。':GIFT_LABELS[selected]+'已放进礼盒。');
 };draw();
}
function decor(){
 const label='点击礼盒有惊喜，快来布置你的礼物吧！';
 mount('decor',label,'<label class="option-row" for="gift-count"><span>礼物数量 <output id="gift-number">'+model.giftCount+'</output></span><input id="gift-count" type="range" min="'+MIN_GIFTS+'" max="'+MAX_GIFTS+'" value="'+model.giftCount+'"></label><label class="option-row" for="gift-gold"><span>纸条礼盒发金光</span><input type="checkbox" id="gift-gold" '+(model.gold?'checked':'')+'></label><section class="gift-config" aria-label="布置礼物"><p class="gift-config-title">布置礼物 <span>选择礼盒编号来布置内容</span></p><div id="gift-menu" class="gift-menu"></div></section>');
 const grid=()=>{
  const target=$('gift-menu');target.replaceChildren();
  for(let i=0;i<model.giftCount;i++){
   const b=document.createElement('button');b.className='subaction';b.type='button';b.innerHTML=icon('gift')+' '+String(i+1).padStart(2,'0');
   b.setAttribute('aria-label','布置礼盒 '+(i+1));b.title=GIFT_LABELS[resolveGift(i)]||'';b.classList.toggle('is-note',resolveGift(i)==='note');
   b.onclick=()=>editGift(i,{fromDecor:true});target.append(b);
  }
 };grid();
 $('gift-count').oninput=e=>{$('gift-number').textContent=e.target.value;model.giftCount=+e.target.value;grid()};
 $('gift-count').onchange=()=>{model.customGiftCount=true;save();scene?.closeGift();refreshGifts()};
 $('gift-gold').onchange=e=>{prop('gold',e.target.checked);scene?.closeGift();refreshGifts()};
}
async function persistPhotos(){if(received)return true;try{await media.set('photos',photos.map(({id,name,blob})=>({id,name,blob})));return true}catch{return false}}
function addPhoto(p){photos.push({...p,url:URL.createObjectURL(p.blob)})}
function album(){
 mount('album','旋转的回忆','<p class="dialog-copy">加入你的照片，它们会变成拍立得，围绕圣诞树慢慢转动。最多 12 张。</p><div id="album-grid" class="album-grid"></div><div class="modal-actions">'+button(icon('upload')+' 上传照片','id="upload-photos"',true)+'</div>');
 const grid=$('album-grid');
 if(!photos.length)grid.innerHTML='<p class="album-copy">相册空着，正等着你的第一张照片。</p>';
 for(const p of photos){const item=document.createElement('div');item.className='album-item';const b=document.createElement('button');b.type='button';b.className='preview';b.setAttribute('aria-label','查看 '+p.name);b.onclick=()=>{close();scene?.selectPhoto(p.id)};const im=new Image();im.src=p.url;im.alt='';b.append(im);const remove=document.createElement('button');remove.className='remove';remove.type='button';remove.innerHTML=icon('close');remove.setAttribute('aria-label','移除 '+p.name);remove.onclick=async()=>{photos=photos.filter(x=>x.id!==p.id);URL.revokeObjectURL(p.url);refreshOrbit();await persistPhotos();if(modalKind==='album')album()};item.append(b,remove);grid.append(item)}
 $('upload-photos').onclick=()=>$('photo-files').click();
}
$('photo-files').onchange=e=>{
 const files=[...e.target.files];e.target.value='';
 const task=(pendingPhotos||Promise.resolve()).then(()=>importPhotos(files));
 pendingPhotos=task;
 const clear=()=>{if(pendingPhotos===task)pendingPhotos=null};
 task.then(clear,clear);
};
async function importPhotos(files){
 let count=0,failed=0,extra=0;
 for(let i=0;i<files.length;i+=4){
  if(photos.length>=MAX_PHOTOS){extra+=files.length-i;break}
  const results=await Promise.allSettled(files.slice(i,i+4).map(async f=>({id:crypto.randomUUID(),name:f.name,blob:await compressPhoto(f)})));
  for(const result of results){
   if(result.status!=='fulfilled'){failed++;continue}
   if(photos.length>=MAX_PHOTOS){extra++;continue}
   addPhoto(result.value);count++;
  }
 }
 if(modalKind==='album')album();
 refreshOrbit();const kept=await persistPhotos();
 toast([count?'已加入 '+count+' 张照片':'',failed?failed+' 张未能读取':'',extra?'最多保留 12 张':'',!kept?'仅本次访问可用':''].filter(Boolean).join(' · ')||'没有加入照片');
}
function openMusic(){
 mount('music','冬夜的音乐','<p class="dialog-copy">'+(customMusic?'当前：'+escapeText(customMusic.name):'正在使用默认圣诞曲：Christmas · Ikson')+'</p><div class="modal-actions">'+button(audio.paused?'播放':'暂停','id="music-toggle"')+button('恢复默认','id="music-reset"')+button(icon('upload')+' 更换音乐','id="music-upload"',true)+'</div>');
 $('music-toggle').onclick=()=>{toggleSound();setTimeout(()=>{if(modalKind==='music')$('music-toggle').textContent=audio.paused?'播放':'暂停'},200)};
 $('music-reset').onclick=()=>{const active=!audio.paused;++musicRevision;if(!received)media.del('music').catch(()=>{});setMusic(null,active);openMusic()};
 $('music-upload').onclick=()=>$('music-file').click();
}
$('music-file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 if(file.size>30*1024*1024){toast('请选择小于 30 MB 的音乐。');return}
 const version=++musicRevision;
 let value={blob:file,name:file.name};
 // 大文件先自动压成单声道 MP3，这样既省内存，也能随分享链接一起带走。
 if(file.size>3.4*1024*1024){
  toast('正在自动压缩音乐…');
  try{
   const {blob,kbps}=await compressAudio(file);
   if(version!==musicRevision)return;
   value={blob,name:file.name.replace(/\.[^.]+$/,'')+'.mp3'};
   toast('音乐已压缩到 '+(blob.size/1048576).toFixed(1)+' MB（'+kbps+' kbps 单声道）。');
  }catch(error){if(version!==musicRevision)return;toast('音乐压缩失败，将使用原文件：'+(error.message||'未知原因'))}
 }
 if(version!==musicRevision)return;
 setMusic(value,true);if(modalKind==='music')openMusic();
 try{
  if(!received)await media.set('music',value);
  if(version===musicRevision)toast('音乐已更换。');
 }catch{if(version===musicRevision)toast('这首音乐仅本次访问可用。')}
};
const guideItems=[
 ['许愿星','点树顶的圣诞星写下愿望，星星会闪耀，伴随满屏流星在树旁逐笔刻出星尘文字。保存后再点星星即可重温，箭头可加速。'],
 ['圣诞树与星空','树上的螺旋灯带和星星会一直亮着。点「散开」让灯带、挂饰、礼盒和照片向四周飞散，点「聚拢」收回；拖动旋转，双指或滚轮缩放。'],
 ['拍立得','上传照片后，它们会绕着圣诞树慢慢转动；点一张看大图，点照片外的空白收回。'],
 ['礼物盒','点一次礼盒移到眼前，再点一次开盖。可在「布置礼物」选择平安果、小圣诞树、圣诞袜、泰迪熊、圣诞老人、麋鹿或纸条；纸条礼盒可发金光。「礼物」里可以调整数量和关闭金色。'],
 ['摄像头手势','点底部「手势互动」开启，摄像头画面会出现在右下角，点「收起」可以缩成小条。首次开启会显示手势模型的下载进度（约 13 MB，之后会走缓存）。张开五指让圣诞树散开：粒子散开后保持张开手掌，左右移动会带动整个星云以树为中心旋转，上下移动可调整环绕视角。握拳聚拢（散开状态下只认明显的握拳）；竖起一根食指触发许愿星；张开手时画面里会跟出一个光圈，把光圈移到某张照片或某个礼盒上，再用拇指与食指捏合就能抓起它（礼盒会顺势开盖），松开手指放回原处。'],
 ['音乐','顶部音符播放或暂停；在这里更换音乐或恢复默认曲目。超过 3.4 MB 的自选音乐会先自动压成单声道 MP3，既省内存也方便分享。'],
 ['沉浸与分享','小眼睛可收起工具栏。点底部金色的「分享」→「生成分享链接」，会把愿望、礼盒、照片和自选音乐做成一份 30 天内可打开的礼物，照片自动压成 WebP、音乐自动压成 MP3，链接生成后自动复制。']
];
function guide(){
 mount('guide','玩法说明','<p class="guide-author">原创作者：大卫·戴　dy：wdwdwd502</p><dl class="guide">'+guideItems.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl><div class="modal-actions">'+button(icon('music')+' 音乐设置','id="open-music"')+'</div>');
 $('open-music').onclick=openMusic;
}
window.addEventListener('keydown',e=>{
 if(!dialog.open&&e.key==='Escape'&&wishPlayback){endWish();return}
 if(!dialog.open&&e.key==='Escape'&&(scene?.chosen||scene?.gallery.selected)){scene.closeGift();scene.selectPhoto(null);return}
});
function share(){
 const staticShare=location.hostname.endsWith('.github.io');
 mount('share','把这个冬夜送出去','<p class="dialog-copy">'+(staticShare?'当前是纯静态网站：照片会在浏览器内压成便携 WebP 并写入分享链接，朋友打开即可还原。为控制链接长度，自选音乐不会包含。':'把当前的愿望、礼盒、照片和自选音乐打包成一条链接，谁拿到都能打开同一棵圣诞树。照片与音乐会自动压缩后上传（音乐压成单声道 MP3），链接 30 天后失效。')+'</p><div class="modal-actions">'+button(icon('send')+' 生成分享链接','id="make-link" '+(shareBusy?'disabled':''),true)+'</div><p class="share-status" id="share-status" role="status"></p><div class="share-url" id="share-url-line" hidden><input class="field" id="share-url" readonly aria-label="礼物链接"><div class="modal-actions">'+button('复制链接','id="copy-link"')+'</div></div>');
 $('make-link').onclick=async()=>{
  if(shareBusy)return;shareBusy=true;const token=formToken;
  const progress=s=>{if(formToken===token)$('share-status').textContent=s};
  $('make-link').disabled=true;
  try{
   if(pendingPhotos)await pendingPhotos;
   const custom=customMusic?new File([customMusic.blob],customMusic.name,{type:customMusic.blob.type||'audio/mpeg'}):null;
   const url=await shareGift({...model},[...photos],custom,progress);
   if(formToken!==token)return;
   $('share-url').value=url;$('share-url-line').hidden=false;
   try{await navigator.clipboard.writeText(url);progress('链接已生成，并已复制到剪贴板。')}
   catch{progress('链接已生成，点下面的按钮复制。')}
  }catch(e){progress(e.message)}finally{shareBusy=false;if(modalKind==='share')$('make-link').disabled=false}
 };
 $('copy-link').onclick=async()=>{const field=$('share-url');try{await navigator.clipboard.writeText(field.value);$('share-status').textContent='链接已复制。'}catch{field.select();$('share-status').textContent='链接已选中，可以手动复制。'}};
}
const panels={guide,album,decor,share,wishGuide,music:openMusic};
for(const button of all('[data-open]'))button.onclick=()=>panels[button.dataset.open]();
const musicSettings=document.createElement('button');
musicSettings.className='ghost music-more';musicSettings.type='button';musicSettings.setAttribute('aria-label','更换音乐');musicSettings.title='更换音乐';musicSettings.innerHTML=icon('music')+icon('upload');musicSettings.onclick=openMusic;$('sound').after(musicSettings);

// 摄像头手势：张开手掌散开、握拳聚合、食指向上许愿、捏合抓取礼盒或照片。
let camStatus='off';
const cursorPos={x:.5,y:.5};
function moveCursor(hand){
 cursorPos.x=hand.x;cursorPos.y=hand.y;
 const el=$('gesture-cursor');
 el.hidden=false;
 el.style.left=(hand.x*window.innerWidth).toFixed(1)+'px';
 el.style.top=(hand.y*window.innerHeight).toFixed(1)+'px';
 if(mode==='scatter'&&hand.open)scene?.orbitByGesture(hand.x,hand.y);
 else scene?.endGestureOrbit();
}
const gestureState=new GestureState({
 pose(pose){
  if(dialog.open)return;
  if(pose==='open'){if(mode!=='scatter')setMode('scatter')}
  else if(pose==='fist'){if(mode==='scatter')setMode('tree')}
  else if(pose==='point'){endWish();scene?.grabEnd();setTimeout(showWish,140)}
 },
 move:moveCursor,
 pinch(phase,hand){
  if(dialog.open)return;
  const ring=$('gesture-cursor');
  if(phase==='start'){
   if(hand)moveCursor(hand);
   ring.classList.add('grab');
   // 光圈位置决定抓哪一个：先试礼盒，再试照片。
   scene?.grabAt(cursorPos.x*2-1,1-cursorPos.y*2);
  }else if(phase==='move'){
   if(hand)moveCursor(hand);
   scene?.grabMove(cursorPos.x);
  }else{
   ring.classList.remove('grab');
   scene?.grabEnd();
  }
 },
 label(text){
  if(camStatus!=='on')return;
  $('gesture-state').textContent=mode==='scatter'&&text==='张开手掌'?'张开手掌 · 左右移动环绕圣诞树':text;
 }
});
const gestures=new CameraGestures(gestureVideo,gestureState,(status,message)=>{
 camStatus=status;
 const button=$('gesture');
 button.setAttribute('aria-pressed',status==='on');
 $('gesture-panel').hidden=!(status==='on'||status==='loading');
 $('gesture-state').textContent=status==='on'?'把手放进画面':message;
 if(status!=='on')$('gesture-cursor').hidden=true;
 if(status==='error')toast(message);
});
$('gesture').onclick=()=>{if(camStatus==='on'||camStatus==='loading')gestures.stop();else gestures.start()};
// 鼠标移到按钮上就先预取手势模型，点开时不用再等。
const prewarmGestures=()=>{gestures.prewarm()};
$('gesture').addEventListener('pointerenter',prewarmGestures,{once:true});
$('gesture').addEventListener('focus',prewarmGestures,{once:true});
$('gesture-min').onclick=()=>{
 const panel=$('gesture-panel');
 panel.classList.toggle('mini');
 $('gesture-min').textContent=panel.classList.contains('mini')?'展开':'收起';
};
async function loadInitial(){
 const params=new URL(location.href).searchParams,hashParams=new URLSearchParams(location.hash.replace(/^#/,''));
 const id=params.get('gift'),shared=params.get('share')||hashParams.get('share');
 if(shared){
  try{
   received=true;const data=decodeStaticShare(shared);
   model={palette:giftPalette(data.palette),wish:String(data.wish||'').slice(0,80),initials:String(data.initials||'').slice(0,20),giftCount:Math.max(MIN_GIFTS,Math.min(MAX_GIFTS,Number(data.giftCount)||DEFAULT_GIFTS)),gold:Boolean(data.gold),...normalizeGiftSettings(data.notes,data.giftKinds),giftSeed:data.giftSeed>>>0};
   for(const [i,photo] of (Array.isArray(data.photos)?data.photos:[]).slice(0,MAX_PHOTOS).entries()){
    try{
     const [head,encoded]=String(photo.data).split(','),bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));
     addPhoto({id:'shared-'+i,name:String(photo.name||('photo-'+(i+1)+'.webp')).slice(0,80),blob:new Blob([bytes],{type:head.slice(5,-7)||'image/webp'})});
    }catch{}
   }
   if(model.wish)prepareGlyphs(model.wish);scene?.setPalette(model.palette);refreshOrbit();refreshGifts();updateLabels();
   toast(photos.length?('已打开分享的星夜，并还原 '+photos.length+' 张照片。'):'已打开分享的星夜配置。音乐不会写入纯静态分享链接。');return;
  }catch{received=false;toast('这份静态分享链接不完整，已载入当前设备的收藏。')}
 }
 if(!id){
  save();if(model.wish)prepareGlyphs(model.wish);
  const [p,m]=await Promise.all([media.get('photos').catch(()=>null),media.get('music').catch(()=>null)]);
  if(Array.isArray(p))for(const x of p){if(photos.length<MAX_PHOTOS&&!photos.find(y=>y.id===x.id))addPhoto(x)}
  if(m&&!customMusic&&!musicRevision)setMusic(m);
  refreshOrbit();return;
 }
 received=true;
 try{
  if(!/^[a-f\d]{32}$/.test(id))throw Error('这份礼物的链接不完整。');
  const data=await api('?id='+id);
  model={palette:giftPalette(data.palette),wish:data.wish,initials:data.initials,giftCount:data.giftCount,gold:data.gold,...normalizeGiftSettings(data.notes,data.giftKinds),giftSeed:data.giftSeed>>>0};
  if(model.wish)prepareGlyphs(model.wish);
  for(const [i,p] of data.photos.entries()){const [head,encoded]=p.data.split(',');const bytes=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0));addPhoto({id:String(i),name:p.name,blob:new Blob([bytes],{type:head.slice(5,-7)})})}
  scene?.setPalette(model.palette);refreshOrbit();refreshGifts();updateLabels();toast('你收到了一份冬夜礼物。');
  if(data.hasAudio){try{const blob=await api('?id='+id+'&audio=1',{raw:true});setMusic({blob,name:data.audioName},!audio.paused)}catch{toast('自选音乐暂时不可用，仍可播放默认圣诞歌。')}}
 }catch(e){toast(e.message)}
}
loadInitial();
