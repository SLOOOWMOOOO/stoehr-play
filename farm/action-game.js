import * as T from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {LEVEL,createActionLevel} from './action-level.js';
import {createZombieFactory,ZOMBIE_TYPES} from './action-zombies.js';
import {findAimedZombie} from './action-combat.js';
import {createActionAudio,volumeGain} from './action-audio.js';

export function startAction({hero,enemy,clips=[],heroAnimations=clips,enemyClip=null,onReturn,settings={},onVolumes=null}){
 const abort=new AbortController(),signal=abort.signal,root=document.createElement('section');
 root.id='arcade';root.className='dark-action';root.setAttribute('aria-label','ACTION – Level 1: Sektor 07 · Quarantäne');
 if(!document.getElementById('actionLevelStyle')){const link=document.createElement('link');link.id='actionLevelStyle';link.rel='stylesheet';link.href='./action-level.css';document.head.append(link);}
 root.innerHTML=`<canvas id="actionCanvas" tabindex="0" aria-label="Dunkles Quarantäne-Labyrinth, WASD zum Bewegen und Maus zum Zielen"></canvas>
 <div class="action-vignette"></div><div id="actionDamage"></div>
 <header class="night-hud"><div class="night-title"><small>01 / QUARANTÄNE</small><strong>SEKTOR 07</strong><span id="actionObjective">Strom wiederherstellen · 0 / 3</span></div>
 <div class="night-survival"><span id="actionHealth" aria-label="Gesundheit"></span><button id="actionAmmo" title="R – Nachladen"></button><button id="actionLight" aria-pressed="true" title="F – Taschenlampe">Licht</button><button id="actionPause" aria-label="Pause">Ⅱ</button></div></header>
 <nav id="actionWeapons" aria-label="Waffen"><button id="actionPistol">1 · Pistole</button><button id="actionShotgun" disabled>2 · Schrotflinte 🔒</button></nav><div id="actionInventory"></div><div id="actionStats" class="night-score"></div><div id="actionMessage" role="status"></div>
 <div id="actionPrompt"><button id="actionInteract" hidden></button></div>
 <div class="night-hint">WASD bewegen · Maus zielen · automatisches Feuer · E einsetzen · R nachladen · 1/2 Waffen · F Licht</div>
 <div id="actionStick" class="night-stick" hidden></div><div id="actionAimStick" class="night-stick aim-stick" hidden></div>
 <div class="touch-hints"><span>BEWEGEN</span><span>ZIELEN</span></div>
 <div id="actionPanel" hidden role="dialog" aria-modal="true"><div><span id="actionPanelKicker">SEKTOR 07</span><h2 id="actionPanelTitle">Pause</h2><p id="actionPanelText"></p><div class="action-vol" aria-label="Lautstärke"><label><span>Sounds</span><input type="range" min="0" max="100" data-k="volSfx"><output></output></label><label><span>Musik</span><input type="range" min="0" max="100" data-k="volMusic"><output></output></label><label><span>Schüsse</span><input type="range" min="0" max="100" data-k="volShots"><output></output></label></div><button id="actionResume">Weiter</button><button id="actionRetry">Level neu starten</button><button id="actionHome">Zurück zu den Welten</button></div></div>`;
 document.body.append(root);document.body.dataset.activeGame='action';
 const canvas=root.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();scene.background=new T.Color('#070b13');scene.fog=new T.FogExp2('#080f18',.045);
 scene.add(new T.HemisphereLight('#8b9cb7','#151322',.29));const moon=new T.DirectionalLight('#8d9eb9',.22);moon.position.set(-5,12,-8);scene.add(moon);
 const camera=new T.PerspectiveCamera(49,1,.1,85),level=createActionLevel(scene),owned=new Set();
 const own=x=>(owned.add(x),x);
 const zombies=createZombieFactory();
 const player=new T.Group();scene.add(player);
 function character(source,height){
  const g=SkeletonUtils.clone(source);g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g),size=b.getSize(new T.Vector3());g.scale.multiplyScalar(height/size.y);g.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(g);g.position.y-=bb.min.y;
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
  return g;
 }
 const model=character(hero,1.85);player.add(model);
 const animated=heroAnimations.some(c=>c.name==='Aim'),heroActions={};let heroMixer=null,heroPose='Aim';
 if(animated){
  heroMixer=new T.AnimationMixer(model);
  const upper=/^(Spine[0-9]*|neck|Head|LeftShoulder|RightShoulder|LeftArm|RightArm|LeftForeArm|RightForeArm|LeftHand|RightHand)\./;
  for(const c of heroAnimations){
   let tracks=c.tracks;
   if(c.name==='Shoot')tracks=tracks.filter(t=>upper.test(t.name));
   else if(c.name!=='NVG_On')tracks=tracks.filter(t=>!upper.test(t.name));
   heroActions[c.name]=heroMixer.clipAction(new T.AnimationClip(c.name,c.duration,tracks));
  }
  const aim=heroAnimations.find(c=>c.name==='Aim');
  heroActions.Upper=heroMixer.clipAction(new T.AnimationClip('Combat_Upper',aim.duration,aim.tracks.filter(t=>upper.test(t.name))));
  if(heroActions.Run)heroActions.Run.timeScale=1.4;
  if(heroActions.Shoot)heroActions.Shoot.setLoop(T.LoopOnce,1);
  if(heroActions.NVG_On){heroActions.NVG_On.setLoop(T.LoopOnce,1);heroActions.NVG_On.clampWhenFinished=true;}
 }else if(heroAnimations.length){heroMixer=new T.AnimationMixer(model);heroMixer.clipAction(heroAnimations[0]).play();}
 function resetHero(){if(!animated)return;heroMixer.stopAllAction();heroPose='Aim';heroActions.Aim.reset().setEffectiveWeight(1).play();heroActions.Upper.reset().setEffectiveWeight(1).play();heroActions.NVG_On?.reset().play();}
 function setHeroPose(name){if(!animated||heroPose===name||!heroActions[name])return;heroActions[name].reset().setEffectiveWeight(1).fadeIn(.18).play();heroActions[heroPose]?.fadeOut(.18);heroPose=name;}
 const gun=new T.Group(),gunMat=own(new T.MeshStandardMaterial({color:'#444653',metalness:.7,roughness:.45})),gripMat=own(new T.MeshStandardMaterial({color:'#25222e',roughness:.8}));
 function gunPart(geo,mat,x,y,z){own(geo);const o=new T.Mesh(geo,mat);o.position.set(x,y,z);gun.add(o);return o;}
 gunPart(new T.BoxGeometry(.15,.15,.55),gunMat,0,0,0);gunPart(new T.BoxGeometry(.1,.22,.14),gripMat,0,-.14,-.08);
 const barrel=gunPart(new T.CylinderGeometry(.045,.045,.3,12),gunMat,0,0,.38);barrel.rotation.x=Math.PI/2;
 gun.position.set(.32,1.05,.5);player.add(gun);gun.visible=!animated;
 function glowTexture(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,1,64,64,63);g.addColorStop(0,'#fff8dc');g.addColorStop(.12,'#ffe4a4');g.addColorStop(.4,'rgba(255,190,90,.24)');g.addColorStop(1,'rgba(255,180,70,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return own(new T.CanvasTexture(c));}
 const glow=glowTexture(),flashMat=own(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})),muzzle=new T.Sprite(flashMat);muzzle.position.set(0,0,.61);muzzle.scale.set(.65,.65,1);muzzle.visible=false;if(animated){player.add(muzzle);muzzle.position.set(.3,1.22,1.05);}else gun.add(muzzle);
 const muzzleLight=new T.PointLight('#ffc879',0,5,2);scene.add(muzzleLight);
 const flashlight=new T.SpotLight('#fff1c9',150,19,.5,.68,1.1);flashlight.castShadow=true;flashlight.shadow.mapSize.set(innerWidth<600?512:1024,innerWidth<600?512:1024);flashlight.shadow.camera.near=.15;flashlight.shadow.camera.far=23;flashlight.shadow.bias=-.00025;flashlight.shadow.normalBias=.025;scene.add(flashlight,flashlight.target);
 const fill=new T.PointLight('#a8add9',6,5.5,2);scene.add(fill);
 const bulletGeo=own(new T.SphereGeometry(.055,6,4)),bulletMat=own(new T.MeshBasicMaterial({color:'#ffe6a7'}));
 const particleGeo=own(new T.IcosahedronGeometry(.06,0)),particleMat=own(new T.MeshBasicMaterial({color:'#d0b8d8',transparent:true}));
 const aimDir=new T.Vector3(0,0,-1),mouse=new T.Vector2(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.9),aimPoint=new T.Vector3();
 const keys=new Set(),enemies=[],bullets=[],particles=[],powered=[false,false,false],healthPickups=[];
 let weapon='pistol',magazine=false,laser=false,rangeUpgrade=false,pistolFound=false,shotgunFound=false,fuseInventory=0;
 const magazineSize=()=>weapon==='shotgun'?(magazine?8:5):(magazine?20:12);
 const laserLine=new T.Line(own(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,1)])),own(new T.LineBasicMaterial({color:'#ff6269',transparent:true,opacity:.7})));laserLine.visible=false;scene.add(laserLine);
 let lastShotAt=-9,score=0,wave=0,hp=5,time=0,shot=1.2,hurt=0,pressure=24,ended=false,won=false,paused=false,alive=true,last=performance.now(),best=0,mouseAim=false,leftStick=null,rightStick=null,lightOn=true,ammo=12,reload=0,channel=-1,channelTime=0,messageUntil=0,flowTime=0,muzzleTime=0,shake=0,weaponRange=5,shotsFired=0;
 try{best=+localStorage.getItem('hf:action:best:v1')||0;}catch{}
 const $=s=>root.querySelector(s),stats=$('#actionStats'),panel=$('#actionPanel');
 for(const inp of root.querySelectorAll('.action-vol input')){const k=inp.dataset.k,o=inp.nextElementSibling;inp.value=settings[k]??80;o.textContent=inp.value;inp.addEventListener('input',()=>{settings[k]=+inp.value;o.textContent=inp.value;aud?.setVolumes();onVolumes?.();},{signal});}
 // Dynamic trap score + sampled shots (action-audio.js); tiny synth blips for UI cues.
 let audio=null,drone=null,aud=null;try{audio=new (window.AudioContext||window.webkitAudioContext)();aud=createActionAudio(audio,settings);audio.resume().catch(()=>{});}catch{}
 function zs(kind,pos){if(!aud)return;aud.zombie(kind,pos,player.position,new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0));}
 function sound(frequency=.1){if(!audio||audio.state!=='running')return;const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(frequency===.1?125:frequency,audio.currentTime);o.frequency.exponentialRampToValueAtTime(40,audio.currentTime+.1);g.gain.setValueAtTime(settings.sfx===false?.0001:Math.max(.0001,.045*volumeGain(settings.volSfx)),audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.11);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.12);}
 function notify(text,seconds=3){$('#actionMessage').textContent=text;messageUntil=time+seconds;$('#actionMessage').classList.add('visible');}
 function updateStats(){
  const count=powered.filter(Boolean).length;
  $('#actionObjective').textContent=count===3?'Strom aktiv · Evakuierung im Nordosten':'Sicherungen einsetzen · '+count+' / 3';
  $('#actionHealth').textContent='●'.repeat(Math.max(0,hp))+'○'.repeat(Math.max(0,5-hp));$('#actionHealth').setAttribute('aria-label',hp+' von 5 Gesundheit');
  $('#actionAmmo').textContent=reload>0?'Lädt …':ammo+' / '+magazineSize();stats.textContent=score+' PUNKTE · '+weaponRange+' M';
  $('#actionInventory').textContent='Sicherungen '+fuseInventory+' · '+[magazine?'Magazin +':null,laser?'Laser':null,rangeUpgrade?'Präzisionslauf':null].filter(Boolean).join(' / ');
  $('#actionPistol').disabled=!pistolFound;$('#actionShotgun').disabled=!shotgunFound;$('#actionPistol').classList.toggle('selected',weapon==='pistol');$('#actionShotgun').classList.toggle('selected',weapon==='shotgun');$('#actionShotgun').textContent=shotgunFound?'2 · Schrotflinte':'2 · Schrotflinte 🔒';
 }
 function saveBest(){if(score>best){best=score;try{localStorage.setItem('hf:action:best:v1',String(best));}catch{}}}
 function clearInput(){keys.clear();leftStick=rightStick=null;$('#actionStick').hidden=$('#actionAimStick').hidden=true;}
 function showPanel(finished=false){
  paused=true;clearInput();audio?.suspend().catch(()=>{});panel.hidden=false;$('#actionPanelKicker').textContent=won?'EVAKUIERUNG ERFOLGREICH':ended?'SIGNAL VERLOREN':'SEKTOR 07';
  $('#actionPanelTitle').textContent=won?'Level geschafft':ended?'Überrannt':'Pause';
  $('#actionPanelText').textContent=finished?score+' Punkte · '+powered.filter(Boolean).length+'/3 Sicherungen · Bestleistung '+best:'Sicherungen in den Gängen finden und an drei Schaltkästen einsetzen. Pistole und Schrotflinte mit 1/2 wechseln. E einsetzen · R nachladen · F Licht.';
  $('#actionResume').hidden=finished;(finished?$('#actionRetry'):$('#actionResume')).focus();
 }
 function resume(){if(ended)return;paused=false;panel.hidden=true;last=performance.now();canvas.focus();audio?.resume().catch(()=>{});}
 function disposeCharacter(g){g.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();});}
 function removeEnemies(){for(const e of enemies){e.mixer?.stopAllAction();disposeCharacter(e.body);scene.remove(e.obj);}enemies.length=0;}
 function clear(){removeEnemies();for(const b of bullets)scene.remove(b.obj);bullets.length=0;for(const p of particles)scene.remove(p.obj);particles.length=0;for(const p of healthPickups)scene.remove(p.obj);healthPickups.length=0;}
 function spawn(count=3){
  wave++;
  for(let i=0;i<count&&enemies.length<13;i++){
   const v=LEVEL.vents[(wave+i)%LEVEL.vents.length];if(Math.hypot(v.x-player.position.x,v.z-player.position.z)<7)continue;
   const type=(wave+i-1)%5,def=ZOMBIE_TYPES[type],obj=new T.Group(),body=zombies.make(type);obj.add(body);obj.position.set(v.x,0,v.z);scene.add(obj);
   enemies.push({obj,body,type,mixer:null,hp:def.hp,speed:def.speed+Math.min(.3,wave*.025),stagger:0,attack:0});
  }
 }
 function reset(){
  clear();weapon='pistol';magazine=laser=rangeUpgrade=pistolFound=shotgunFound=false;fuseInventory=0;level.resetPickups();score=0;wave=0;hp=5;time=0;shot=1.2;hurt=0;pressure=24;ended=won=paused=false;mouseAim=false;ammo=12;reload=0;channel=-1;channelTime=0;flowTime=0;shake=0;weaponRange=5;shotsFired=0;level.setWeaponUpgradeAvailable(true);
  powered.fill(false);powered.forEach((p,i)=>level.setFuse(i,p));player.position.set(LEVEL.spawn.x,0,LEVEL.spawn.z);player.rotation.y=Math.PI;aimDir.set(0,0,-1);player.visible=true;panel.hidden=true;clearInput();aud?.newRound();audio?.resume().catch(()=>{});last=performance.now();lightOn=true;$('#actionLight').setAttribute('aria-pressed','true');resetHero();spawn(4);level.rebuildFlow(player.position);updateStats();notify('Finde eine Waffe. Sammle drei Sicherungen. Erreiche die Evakuierung.',6);canvas.focus();
 }
 function beginReload(){if(reload<=0&&ammo<magazineSize()){reload=weapon==='shotgun'?1.75:1.15;if(aud)aud.reload();else sound(380);updateStats();}}
 function particlesAt(pos,color='#dec18d',count=5){
  for(let i=0;i<count;i++){const mat=particleMat;const obj=new T.Mesh(particleGeo,mat);obj.position.copy(pos);obj.position.y=.9;scene.add(obj);particles.push({obj,velocity:new T.Vector3(Math.sin(i*2.4)*2,1+i*.15,Math.cos(i*2.4)*2),life:.35});}
 }
 function switchWeapon(next){
  if(paused||ended||(next==='shotgun'&&!shotgunFound)||(next==='pistol'&&!pistolFound)||weapon===next)return;
  weapon=next;ammo=0;reload=0;beginReload();gun.scale.set(next==='shotgun'?1.3:1,1,next==='shotgun'?1.6:1);updateStats();
 }
 function shoot(){
  if(!pistolFound&&!shotgunFound)return;
  const shotgun=weapon==='shotgun';
  const target=findAimedZombie(player.position,aimDir,enemies.map(e=>({position:e.obj.position,enemy:e})),weaponRange,level.lineBlocked,shotgun?1.05:.45);
  if(!target||reload>0)return;if(ammo<=0){beginReload();return;}
  ammo--;shotsFired++;shot=shotgun?.72:.24;lastShotAt=time;
  for(let i=0;i<(shotgun?7:1);i++){
   const dir=aimDir.clone();if(shotgun)dir.applyAxisAngle(new T.Vector3(0,1,0),(i-3)*.055);
   const obj=new T.Mesh(bulletGeo,bulletMat);obj.position.copy(player.position).addScaledVector(dir,.55);obj.position.y=animated?1.22:1.0;
   scene.add(obj);bullets.push({obj,dir,remaining:weaponRange-.55,damage:1});
  }
  if(animated&&heroActions.Shoot)heroActions.Shoot.reset().setEffectiveWeight(.8).play();muzzleTime=shotgun?.08:.045;shake=shotgun?.05:.025;if(aud)aud.shot();else sound();updateStats();if(!ammo)beginReload();
 }

 function interact(){
  if(paused||ended)return;
  if(powered.every(Boolean)&&Math.hypot(player.position.x-LEVEL.exit.x,player.position.z-LEVEL.exit.z)<2.2){won=ended=true;score+=1500;aud?.endRound();saveBest();showPanel(true);return;}
  const i=LEVEL.fuses.findIndex((f,i)=>!powered[i]&&Math.hypot(player.position.x-f.x,player.position.z-f.z-1)<2.3);
  if(i>=0&&fuseInventory<1){notify('Hier fehlt eine Sicherung. Suche die goldenen Fundstücke.');return;}
  if(i>=0&&channel!==i){channel=i;channelTime=0;sound(480);}
 }
 function flashlightToggle(){lightOn=!lightOn;$('#actionLight').setAttribute('aria-pressed',String(lightOn));}
 function exit(){
  if(!alive)return;saveBest();alive=false;abort.abort();clear();heroMixer?.stopAllAction();disposeCharacter(model);zombies.dispose();level.dispose();for(const o of owned)o.dispose();flashlight.shadow.map?.dispose();renderer.dispose();try{aud?.dispose();drone?.stop();audio?.close();}catch{}root.remove();delete document.body.dataset.activeGame;onReturn();
 }
 $('#actionPistol').onclick=()=>switchWeapon('pistol');$('#actionShotgun').onclick=()=>switchWeapon('shotgun');
 $('#actionPause').onclick=()=>showPanel(false);$('#actionResume').onclick=resume;$('#actionRetry').onclick=reset;$('#actionHome').onclick=exit;$('#actionLight').onclick=flashlightToggle;$('#actionAmmo').onclick=beginReload;$('#actionInteract').onclick=interact;
 addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Digit1','Digit2','KeyW','KeyA','KeyS','KeyD','KeyE','KeyF','KeyR','Space','Escape','KeyP'].includes(e.code))return;
  e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape'||e.code==='KeyP'){if(!ended){if(paused)resume();else showPanel();}return;}
  if(paused)return;if(e.code==='Digit1')switchWeapon('pistol');if(e.code==='Digit2')switchWeapon('shotgun');if(e.code==='KeyE'&&!e.repeat)interact();if(e.code==='KeyF'&&!e.repeat)flashlightToggle();if(e.code==='KeyR')beginReload();keys.add(e.code);
 },{capture:true,signal});
 addEventListener('keyup',e=>keys.delete(e.code),{signal});addEventListener('blur',()=>{if(!paused&&!ended)showPanel();},{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!ended)showPanel();},{signal});
 function showStick(id,p){const el=$(id);el.hidden=false;el.style.left=p.x+'px';el.style.top=p.y+'px';}
 canvas.addEventListener('pointerdown',e=>{
  if(paused)return;audio?.resume().catch(()=>{});if(e.pointerType==='mouse'){mouseAim=true;return;}
  const p={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dz:0};if(e.clientX<innerWidth*.5){leftStick=p;showStick('#actionStick',p);}else{rightStick=p;showStick('#actionAimStick',p);}canvas.setPointerCapture(e.pointerId);
 },{signal});
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){mouse.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);mouseAim=true;return;}
  const p=leftStick?.id===e.pointerId?leftStick:rightStick?.id===e.pointerId?rightStick:null;
  if(p){p.dx=T.MathUtils.clamp((e.clientX-p.x)/55,-1,1);p.dz=T.MathUtils.clamp((e.clientY-p.y)/55,-1,1);}
 },{signal});
 for(const ev of ['pointerup','pointercancel'])canvas.addEventListener(ev,e=>{if(leftStick?.id===e.pointerId){leftStick=null;$('#actionStick').hidden=true;}if(rightStick?.id===e.pointerId){rightStick=null;$('#actionAimStick').hidden=true;}},{signal});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!ended){showPanel();$('#actionPanelTitle').textContent='Darstellung pausiert';$('#actionPanelText').textContent='Der Grafikkontext wird wiederhergestellt.';}},{signal});
 canvas.addEventListener('webglcontextrestored',()=>{if(!ended){$('#actionPanelTitle').textContent='Weiter geht’s';$('#actionPanelText').textContent='Die Darstellung ist wieder bereit.';}},{signal});
 function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}addEventListener('resize',resize,{signal});resize();
 const cameraTarget=new T.Vector3(),desiredCamera=new T.Vector3(),desiredLook=new T.Vector3();
 function updateCamera(dt,immediate=false){
  const portrait=innerWidth<600;
  // Deliberately close, with a small look-ahead instead of a distant whole-arena view.
  desiredLook.copy(player.position).addScaledVector(aimDir,1.15);desiredLook.y=.65;
  desiredCamera.copy(player.position).add(new T.Vector3(0,portrait?12:10.5,portrait?10:9)).addScaledVector(aimDir,.6);
  const k=immediate?1:1-Math.exp(-dt*7);camera.position.lerp(desiredCamera,k);cameraTarget.lerp(desiredLook,k);camera.lookAt(cameraTarget);camera.updateMatrixWorld();
 }
 function updateAim(dt){
  const desired=new T.Vector3();
  if(rightStick&&Math.hypot(rightStick.dx,rightStick.dz)>.15)desired.set(rightStick.dx,0,rightStick.dz);
  else if(mouseAim){ray.setFromCamera(mouse,camera);if(ray.ray.intersectPlane(plane,aimPoint))desired.subVectors(aimPoint,player.position).setY(0);}

  if(desired.lengthSq()>.001){desired.normalize();const current=Math.atan2(aimDir.x,aimDir.z),target=Math.atan2(desired.x,desired.z),delta=Math.atan2(Math.sin(target-current),Math.cos(target-current)),angle=current+delta*(1-Math.exp(-dt*22));aimDir.set(Math.sin(angle),0,Math.cos(angle));}
  player.rotation.y=Math.atan2(aimDir.x,aimDir.z);
 }
 function updateBullets(dt){
  for(let i=bullets.length-1;i>=0;i--){
   const b=bullets[i],from=b.obj.position.clone();const travel=Math.min(31*dt,b.remaining);b.obj.position.addScaledVector(b.dir,travel);b.remaining-=travel;
   if(level.lineBlocked(from,b.obj.position)){particlesAt(b.obj.position,'#dec18d',3);b.remaining=0;}
   else for(let j=enemies.length-1;j>=0;j--){
    const e=enemies[j],a=from,c=b.obj.position,den=(c.x-a.x)**2+(c.z-a.z)**2,t=den?T.MathUtils.clamp(((e.obj.position.x-a.x)*(c.x-a.x)+(e.obj.position.z-a.z)*(c.z-a.z))/den,0,1):0;
    if((e.obj.position.x-a.x-(c.x-a.x)*t)**2+(e.obj.position.z-a.z-(c.z-a.z)*t)**2<.45**2){
     e.hp--;e.stagger=.12;score+=10;if(e.hp<=0)zs('death',e.obj.position);else if(time-(e.hurtAt??-9)>.55){e.hurtAt=time;zs('hurt',e.obj.position);}particlesAt(e.obj.position,'#b8c2ac',3);b.remaining=0;
     if(e.hp<=0){scene.remove(e.obj);e.mixer?.stopAllAction();disposeCharacter(e.body);enemies.splice(j,1);score+=100;}saveBest();updateStats();break;
    }
   }
   if(b.remaining<=0){scene.remove(b.obj);bullets.splice(i,1);}
  }
 }
 function updateEnemies(dt){
  flowTime-=dt;if(flowTime<=0){level.rebuildFlow(player.position);flowTime=.45;}
  for(const e of enemies){e.attack-=dt;e.stagger-=dt;e.groan=(e.groan??(1+Math.random()*4))-dt;if(e.groan<=0){e.groan=3.5+Math.random()*5.5;zs('groan',e.obj.position);}const d=level.direction(e.obj.position,player.position),len=Math.hypot(d.x,d.z);if(len>.05&&e.stagger<=0){
    let dx=d.x/len,dz=d.z/len;for(const other of enemies){if(other===e)continue;const x=e.obj.position.x-other.obj.position.x,z=e.obj.position.z-other.obj.position.z,r=x*x+z*z;if(r>.001&&r<.7){dx+=x*.6;dz+=z*.6;}}
    const norm=Math.hypot(dx,dz)||1;level.move(e.obj.position,dx/norm*e.speed*dt,dz/norm*e.speed*dt,.39);e.obj.rotation.y=Math.atan2(dx,dz);
   }
   e.mixer?.update(dt*.82);e.body.userData.animate?.(time+e.type*.7,e.stagger<=0);
   if(e.obj.position.distanceToSquared(player.position)<1.15&&!level.lineBlocked(e.obj.position,player.position)&&hurt<=0&&e.attack<=0){hp--;hurt=1.15;e.attack=1;shake=.12;channel=-1;aud?.hit();level.move(e.obj.position,-aimDir.x*.65,-aimDir.z*.65,.39);sound(65);zs('attack',e.obj.position);updateStats();if(hp<=0){ended=true;aud?.endRound();saveBest();showPanel(true);break;}}
  }
 }
 // How hot is the fight right now? Drives the music filter (0 = quiet room, 1 = full beat).
 function threat(){
  if(ended)return 0;let near=0;for(const e of enemies){const d=Math.hypot(e.obj.position.x-player.position.x,e.obj.position.z-player.position.z);if(d<10)near+=1-d/10;}
  return Math.min(1,near*.55+(time-lastShotAt<2.2?.3:0)+(hp<=2?.25:0)+(channel>=0?.2:0)+(powered.every(Boolean)?.15:0));
 }
 function updateObjective(dt){
  for(const p of level.pickups)if(!p.taken&&Math.hypot(player.position.x-p.x,player.position.z-p.z)<.9){
   if(p.kind==='medkit'&&hp===5)continue;
   p.taken=true;p.obj.visible=false;score+=75;
   if(p.kind==='pistol'){pistolFound=true;ammo=magazineSize();}
   if(p.kind==='shotgun'){shotgunFound=true;pistolFound=true;switchWeapon('shotgun');}
   if(p.kind==='magazine'){magazine=true;ammo=magazineSize();}
   if(p.kind==='laser')laser=true;
   if(p.kind==='range'){rangeUpgrade=true;weaponRange=10;}
   if(p.kind==='fuse')fuseInventory++;
   if(p.kind==='medkit')hp=Math.min(5,hp+2);
   updateStats();notify(p.name+' gefunden',3);sound(700);
  }
  let text='',near=-1;
  for(let i=0;i<LEVEL.fuses.length;i++){const f=LEVEL.fuses[i];if(!powered[i]&&Math.hypot(player.position.x-f.x,player.position.z-f.z-1)<2.3){near=i;text=channel===i?'Einsetzen · '+Math.round(channelTime/1.8*100)+' %':(fuseInventory?'E · '+f.name+' versorgen':'Sicherung benötigt · '+f.name);break;}}
  if(channel>=0){if(channel!==near){channel=-1;channelTime=0;}else{channelTime+=dt;if(channelTime>=1.8){powered[channel]=true;fuseInventory--;level.setFuse(channel,true);score+=400;hp=Math.min(5,hp+1);channel=-1;channelTime=0;spawn(3);updateStats();notify(powered.every(Boolean)?'Strom aktiv. Evakuierung im Nordosten geöffnet.':'Sicherung aktiv. Die Geräusche locken sie an.');sound(620);}}}
  if(powered.every(Boolean)&&Math.hypot(player.position.x-LEVEL.exit.x,player.position.z-LEVEL.exit.z)<2.2)text='E · Evakuieren';
  const button=$('#actionInteract');button.hidden=!text;button.textContent=text;
 }
 function loop(now){
  if(!alive)return;const dt=Math.min(.04,(now-last)/1000);last=now;
  if(!paused){
   time+=dt;shot-=dt;hurt-=dt;pressure-=dt;muzzleTime-=dt;shake=Math.max(0,shake-dt);
   if(reload>0){reload-=dt;if(reload<=0){ammo=magazineSize();updateStats();}}
   const dx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+(leftStick?.dx||0);
   const dz=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+(leftStick?.dz||0);
   const move=new T.Vector2(dx,dz);if(move.length()>1)move.normalize();level.move(player.position,move.x*5.2*dt,move.y*5.2*dt,.43);
   if(heroMixer){if(animated){setHeroPose(move.length()>.1?'Run':'Aim');heroMixer.update(dt);}else heroMixer.update(move.length()>.1?dt:0);}
   updateAim(dt);if(shot<=0)shoot();updateBullets(dt);updateEnemies(dt);if(!ended)updateObjective(dt);
   if(aud)aud.updateMusic(threat(),dt);
   if(pressure<=0){spawn(2);pressure=22;}
   for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.velocity.y-=7*dt;p.obj.position.addScaledVector(p.velocity,dt);p.obj.scale.setScalar(Math.max(.1,p.life*3));if(p.life<=0){scene.remove(p.obj);particles.splice(i,1);}}
   level.update(time,powered,player.position);if(time>messageUntil)$('#actionMessage').classList.remove('visible');
   root.classList.toggle('help-hidden',time>10);$('#actionDamage').style.opacity=hurt>0?String(Math.min(.55,hurt*.4)):'0';
  }
  updateCamera(dt);flashlight.position.copy(player.position).add(new T.Vector3(aimDir.x*.35,1.45,aimDir.z*.35));flashlight.target.position.copy(player.position).addScaledVector(aimDir,8);flashlight.target.position.y=.05;flashlight.intensity=lightOn?150:0;fill.position.copy(player.position).setY(1.4);
  laserLine.visible=laser&&!ended;
  if(laserLine.visible){let distance=weaponRange;for(let d=.3;d<=weaponRange;d+=.15)if(level.solid(player.position.x+aimDir.x*d,player.position.z+aimDir.z*d,.02)){distance=d;break;}const a=laserLine.geometry.attributes.position;a.setXYZ(0,player.position.x,1,player.position.z);a.setXYZ(1,player.position.x+aimDir.x*distance,1,player.position.z+aimDir.z*distance);a.needsUpdate=true;laserLine.geometry.computeBoundingSphere();}
  muzzle.visible=muzzleTime>0;muzzleLight.position.copy(player.position).addScaledVector(aimDir,1);muzzleLight.position.y=1.1;muzzleLight.intensity=muzzleTime>0?9:0;
  renderer.render(scene,camera);requestAnimationFrame(loop);
 }
 reset();updateCamera(0,true);requestAnimationFrame(loop);
 return {exit,get state(){return {score,wave,hp,paused,ended,won,enemyCount:enemies.length,level:1,fuses:powered.filter(Boolean).length,ammo,lightOn,weaponRange,shotsFired,weapon,magazineSize:magazineSize(),magazine,laser,pistolFound,shotgunFound,fuseInventory,pickups:level.pickups.filter(p=>p.taken).map(p=>p.id),position:{x:player.position.x,z:player.position.z}};},
 // Read-only diagnostics for reproducible lighting/navigation QA.
 diagnostics:{get audio(){return aud;},get threat(){return threat();},scene,camera,renderer,player,flashlight,level,powered,interact,heroAnimationNames:heroAnimations.map(c=>c.name),get heroPose(){return heroPose;},get enemies(){return enemies.map(e=>({position:e.obj.position.clone(),hp:e.hp,type:e.type,name:ZOMBIE_TYPES[e.type].name}));}}};
}
