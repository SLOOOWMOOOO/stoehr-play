import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { ALL_HEROES } from './mode-catalog.js';
export const HEROES = ALL_HEROES;
export const visualPack = new Map();
const names=[...HEROES.map(h=>h.id),'Customer_Hiker','Customer_Artist','Customer_Baker','Zombie_Tank','Weapon_Sword','Weapon_Pitchfork','Weapon_Bow','Weapon_Arrow','Harvest_Pumpkin','Pumpkin_Chute'];
export async function loadVisualPack(loader){
 const results=await Promise.allSettled(names.map(n=>loader.loadAsync(`./assets/visuals/${n}.glb?v=${n==="Hero_Farmwoman_Alma"?"alma-lite-3":"detail-3"}`)));
 results.forEach((r,i)=>{if(r.status==='fulfilled'){
  r.value.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.isSkinnedMesh)o.frustumCulled=false;}});
  // NVG flip is its own layer: only the NVG bone in NVG_On, never in body clips
  if(r.value.animations.some(c=>c.name==='NVG_On'))for(const c of r.value.animations){c.tracks=c.tracks.filter(t=>(c.name==='NVG_On')===t.name.startsWith('NVG.'));}
  visualPack.set(names[i],r.value);
 }else console.warn('Optional visual model unavailable:',names[i],r.reason);});
}
export function cloneVisual(name){return (visualPack.has(name)?SkeletonUtils.clone(visualPack.get(name).scene):null)||null;}
export function heroHeight(id){return id==='Hero_Farmwoman_Alma'?1.72*1.1:1.72;}
export function animateVisual(model,name=null){
 if(!name)model.traverse(o=>{if(visualPack.has(o.name))name=o.name;});
 const clips=visualPack.get(name)?.animations;
 if(!clips?.length)return {mixer:null,action:null};
 const mixer=new THREE.AnimationMixer(model);
 if(name==='Hero_Farmwoman_Alma'&&clips.some(c=>c.name==='Alma_Idle')){
  const actions=Object.fromEntries(clips.map(c=>[c.name.split('_').pop().toLowerCase(),mixer.clipAction(c)]));
  for(const [key,a] of Object.entries(actions)){a.play();a.setEffectiveWeight(key==='idle'?1:0);if(key!=='idle')a.timeScale=0;}
  mixer.almaMotion={...actions,phase:0,speed:0,previous:null,weights:{idle:1,walk:0,run:0}};
  mixer.update(0);return {mixer,action:actions.walk};
 }
 const action=mixer.clipAction(clips.find(c=>c.name==='Walk')||clips[0]);action.play();return {mixer,action};
}
export function updateAlmaMotion(ch,moving,dt){
 const c=ch.mixer?.almaMotion;if(!c)return false;
 const p=ch.obj.position;
 const distance=c.previous?Math.hypot(p.x-c.previous.x,p.z-c.previous.z):0;
 c.previous={x:p.x,z:p.z};
 // Teleports and blocked input must not drive a running-in-place animation.
 const speed=moving&&dt>0&&distance<Math.max(1,dt*20)?distance/dt:0;
 const k=1-Math.exp(-dt*14);c.speed+=(speed-c.speed)*k;
 const smooth=(a,b,v)=>{const x=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return x*x*(3-2*x);};
 const active=smooth(.04,.55,c.speed),run=smooth(2.0,3.4,c.speed);
 const targets={idle:1-active,walk:active*(1-run),run:active*run};
 for(const key of ['idle','walk','run']){c.weights[key]+=(targets[key]-c.weights[key])*k;c[key].setEffectiveWeight(c.weights[key]);}
 const stride=THREE.MathUtils.lerp(1.1,2.6,run)*heroHeight('Hero_Farmwoman_Alma')/1.85;
 if(speed>0)c.phase=(c.phase+distance/stride)%1;
 c.walk.time=c.phase*c.walk.getClip().duration;
 c.run.time=c.phase*c.run.getClip().duration;
 ch.mixer.update(dt);return true;
}
export function createPortraits(){
 const images=new Map();let rr;
 try{
  rr=new THREE.WebGLRenderer({alpha:true,antialias:true});rr.setSize(240,270);rr.setPixelRatio(1);
  rr.outputColorSpace=THREE.SRGBColorSpace;rr.toneMapping=THREE.ACESFilmicToneMapping;rr.toneMappingExposure=1.3;
  const s=new THREE.Scene();s.add(new THREE.HemisphereLight('#fff5df','#7c936a',2.2));
  const light=new THREE.DirectionalLight('#fff0d0',3);light.position.set(2,4,4);s.add(light);
  const cam=new THREE.PerspectiveCamera(32,240/270,.1,20);cam.position.set(2,1.6,4);cam.lookAt(0,.88,0);
  for(const hero of HEROES){const model=cloneVisual(hero.id);if(!model)continue;if(hero.id==='Hero_Farmwoman_Alma')model.scale.multiplyScalar(1.1);s.add(model);rr.render(s,cam);images.set(hero.id,rr.domElement.toDataURL('image/png'));s.remove(model);}
 }catch(e){console.warn('Portrait preview unavailable',e);}finally{rr?.forceContextLoss();rr?.dispose();}
 return images;
}
const bursts=[];let flareTexture=null;
function texture(){if(flareTexture)return flareTexture;
 const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const g=x.createRadialGradient(64,64,0,64,64,64);
 g.addColorStop(0,'rgba(255,255,238,1)');g.addColorStop(.15,'rgba(255,222,135,.9)');g.addColorStop(.5,'rgba(255,174,66,.3)');g.addColorStop(1,'rgba(255,150,30,0)');x.fillStyle=g;x.fillRect(0,0,128,128);flareTexture=new THREE.CanvasTexture(c);return flareTexture;
}
const ringGeo=new THREE.RingGeometry(.22,.29,24);const sparkGeo=new THREE.SphereGeometry(.032,5,4);
export function combatBurst(scene,pos,{effects=true,lighting=true,sword=false}={}){
 if((!effects&&!lighting)||bursts.length>=10)return;
 const root=new THREE.Group();root.position.copy(pos);root.position.y=1.0;scene.add(root);
 const materials=[];const sparks=[];let glow=null;let lamp=null;
 if(effects){
  const color=sword?'#abdfff':'#ffe0a4';const sm=new THREE.SpriteMaterial({map:texture(),color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});glow=new THREE.Sprite(sm);glow.scale.setScalar(.65);root.add(glow);materials.push(sm);
  const rm=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,depthWrite:false});const ring=new THREE.Mesh(ringGeo,rm);ring.rotation.x=-Math.PI/2;ring.position.y=-.85;root.add(ring);materials.push(rm);
  for(let i=0;i<7;i++){const m=new THREE.MeshBasicMaterial({color:i%2?'#fff3b0':color,transparent:true,depthWrite:false});const o=new THREE.Mesh(sparkGeo,m);const a=i*Math.PI*2/7;root.add(o);sparks.push({o,v:new THREE.Vector3(Math.cos(a)*2,1+Math.random(),Math.sin(a)*2)});materials.push(m);}
 }
 if(lighting){lamp=new THREE.PointLight(sword?'#9ad7ff':'#ffbc61',5,4,2);root.add(lamp);}
 bursts.push({root,materials,sparks,glow,lamp,t:0});
}
export function updateCombatBursts(scene,dt,settings,ultra){
 for(let i=bursts.length-1;i>=0;i--){const b=bursts[i];b.t+=dt;const life=Math.max(0,1-b.t/.30);
  for(const m of b.materials)m.opacity=settings.effects!==false&&ultra?life:0;
  for(const s of b.sparks){s.v.y-=8*dt;s.o.position.addScaledVector(s.v,dt);}
  if(b.glow)b.glow.scale.setScalar(.65+b.t*3);
  if(b.lamp)b.lamp.intensity=ultra&&settings.lighting!==false?5*life:0;
  if(b.t>=.30){scene.remove(b.root);b.materials.forEach(m=>m.dispose());bursts.splice(i,1);}
 }
}
const pathLights=[],pathLightAnchors=[];
export function addPathLight(scene,x,z){
 pathLightAnchors.push(new THREE.Vector3(x,1.55,z));
 if(!pathLights.length)for(let i=0;i<4;i++){
  const l=new THREE.PointLight('#ffce80',0,5.2,2);l.castShadow=false;scene.add(l);pathLights.push(l);
 }
}
export function updatePathLights(n,focus,enabled,max=4){
 const closest=enabled?pathLightAnchors.map(p=>({p,d:p.distanceToSquared(focus)})).filter(a=>a.d<225).sort((a,b)=>a.d-b.d).slice(0,max):[];
 pathLights.forEach((l,i)=>{l.visible=enabled&&i<max;if(closest[i])l.position.copy(closest[i].p);l.intensity=closest[i]?n*5:0;}); // hidden lights cost nothing on Low/Medium
}
