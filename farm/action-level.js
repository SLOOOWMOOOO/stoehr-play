import * as T from 'three';
// A deterministic connected maze. Coordinates and navigation share this one grid.
const W=21,H=19,C=2.7,grid=Array.from({length:H},()=>Array(W).fill(0));
let seed=2707;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const stack=[[1,17]];grid[17][1]=1;
while(stack.length){const [x,z]=stack[stack.length-1],next=[[2,0],[-2,0],[0,2],[0,-2]].map(([dx,dz])=>[x+dx,z+dz,dx,dz]).filter(([a,b])=>a>0&&b>0&&a<W-1&&b<H-1&&!grid[b][a]);if(!next.length){stack.pop();continue;}const [a,b,dx,dz]=next[Math.floor(random()*next.length)];grid[z+dz/2][x+dx/2]=grid[b][a]=1;stack.push([a,b]);}
for(const [cx,cz] of [[2,16],[18,2],[10,8],[2,2],[18,16],[10,16]])for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++)grid[z][x]=1;
const at=(x,z)=>({x:(x-(W-1)/2)*C,z:(z-(H-1)/2)*C});
export const LEVEL={name:'Sektor 07 · Quarantäne',spawn:at(2,16),exit:at(18,2),weaponUpgrade:at(5,17),
fuses:[{...at(2,2),name:'Isolation'},{...at(10,8),name:'Klinik'},{...at(18,16),name:'Notstrom'}],
vents:[[3,1],[19,7],[15,17],[9,3],[1,9],[11,13]].map(p=>at(...p)),
pickups:[
{id:'pistol',kind:'pistol',name:'Pistole',...at(3,16)},
{id:'magazine',kind:'magazine',name:'Magazinerweiterung',...at(5,17)},
{id:'laser',kind:'laser',name:'Laserpointer',...at(1,11)},
{id:'range',kind:'range',name:'Präzisionslauf · +5 m',...at(9,17)},
{id:'shotgun',kind:'shotgun',name:'Schrotflinte',...at(10,8)},
{id:'fuse-a',kind:'fuse',name:'Sicherung A',...at(3,3)},
{id:'fuse-b',kind:'fuse',name:'Sicherung B',...at(17,15)},
{id:'fuse-c',kind:'fuse',name:'Sicherung C',...at(17,1)},
{id:'med-a',kind:'medkit',name:'Verbandskasten',...at(7,7)},
{id:'med-b',kind:'medkit',name:'Verbandskasten',...at(15,11)}]};
export function createActionLevel(scene){
 const resources=new Set(),batches=new Map(),colliders=[],terminals=[],pickups=[],fixtures=[],objects=[];
 const own=o=>(resources.add(o),o),add=o=>(scene.add(o),objects.push(o),o);
 const mat=(color,extra={})=>own(new T.MeshStandardMaterial({color,roughness:.88,...extra}));
 const concrete=mat('#3b474b'),trim=mat('#566367',{metalness:.55}),dark=mat('#10191f'),rust=mat('#695048'),stripe=mat('#ad9563'),tile=mat('#59666a',{roughness:.62,metalness:.18}),paper=mat('#b1b7a6'),red=mat('#744649'),cold=mat('#9bd4d0',{emissive:'#65aaa5',emissiveIntensity:1.5}),warm=mat('#e8bd81',{emissive:'#e4a057',emissiveIntensity:2});
 function surfaceTexture(wall=false){
  const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');q.fillStyle=wall?'#7d8581':'#89928e';q.fillRect(0,0,256,256);
  let v=177;const rnd=()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<7000;i++){const a=55+Math.floor(rnd()*120);q.fillStyle='rgba('+a+','+a+','+a+',.16)';q.fillRect(rnd()*256,rnd()*256,1+rnd()*3,1+rnd()*3);}
  for(let i=0;i<15;i++){const x=rnd()*256,y=rnd()*256;q.strokeStyle='rgba(20,31,31,.18)';q.lineWidth=.6;q.beginPath();q.moveTo(x,y);q.lineTo(x+20-rnd()*40,y+25);q.lineTo(x+20-rnd()*40,y+45);q.stroke();}
  if(wall){const g=q.createLinearGradient(0,0,0,256);g.addColorStop(0,'#14202166');g.addColorStop(.6,'#14202100');g.addColorStop(1,'#142021bb');q.fillStyle=g;q.fillRect(0,0,256,256);for(let i=0;i<10;i++){q.fillStyle='rgba(35,44,38,.12)';q.fillRect(rnd()*256,0,3+rnd()*12,80+rnd()*170);}}
  const t=own(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;return t;
 }
 concrete.map=surfaceTexture(true);tile.map=surfaceTexture(false);
 const geo=own(new T.BoxGeometry(1,1,1)),dummy=new T.Object3D();
 function box(x,y,z,w,h,d,m=concrete,ry=0){if(!batches.has(m))batches.set(m,[]);dummy.position.set(x,y,z);dummy.rotation.set(0,ry,0);dummy.scale.set(w,h,d);dummy.updateMatrix();batches.get(m).push(dummy.matrix.clone());}
 function label(text,x,z,color='#aebeb9',size=2.2){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle=color;g.textAlign='center';g.font='bold 46px sans-serif';g.fillText(text,256,80);const tex=own(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;const m=own(new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.7,depthWrite:false})),o=new T.Mesh(own(new T.PlaneGeometry(size,size/4)),m);o.rotation.x=-Math.PI/2;o.position.set(x,.025,z);add(o);}
 for(let z=0;z<H;z++)for(let x=0;x<W;x++){
  const p=at(x,z);
  if(!grid[z][x]){box(p.x,.72,p.z,C,1.44,C,dark);continue;}
  box(p.x,-.12,p.z,C-.025,.22,C-.025,tile);
  box(p.x,.005,p.z,C-.16,.012,.025,trim);box(p.x,.005,p.z,.025,.012,C-.16,trim);
  if((x*13+z*7)%11===0){box(p.x+.3,.015,p.z,.9,.015,.5,dark,.3);for(let i=0;i<6;i++)box(p.x-.08+i*.14,.026,p.z,.035,.012,.5,trim);}
  if((x*7+z)%17===0)for(let j=0;j<3;j++)box(p.x-.3+j*.2,.018,p.z+.3,.16,.014,.26,paper,j*.6);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!grid[z+dz]?.[x+dx]){
   const a=p.x+dx*C/2,b=p.z+dz*C/2;
   box(a,.86,b,dx?.25:C,1.72,dz?.25:C,concrete);
   box(a,1.75,b,dx?.29:C,.08,dz?.29:C,trim);
   box(a,.16,b,dx?.3:C,.22,dz?.3:C,dark);
   box(a,1.23,b,dx?.29:C,.035,dz?.29:C,trim);
   if((x+z)%4===0){box(a-dx*.16,1.39,b-dz*.16,dx?.08:C-.3,.055,dz?.08:C-.3,rust);}
  }
  if(x%2===1&&z%4===1){
   const color=(x+z)%3?'#80c2c3':'#e5ac6b';fixtures.push({x:p.x,z:p.z,color,intensity:19});
   box(p.x,2.5,p.z,1.12,.08,.22,dark);box(p.x,2.45,p.z,.88,.035,.12,color==='#80c2c3'?cold:warm);
   // Broken overhead frames imply a ceiling without hiding the playable corridor.
   box(p.x-C/2+.15,1.12,p.z,.13,2.24,.15,trim);box(p.x+C/2-.15,1.12,p.z,.13,2.24,.15,trim);box(p.x,2.25,p.z,C,.13,.15,trim);
  }
 }
 for(const [cx,cz,name] of [[2,16,'SEKTOR 07 / EINGANG'],[2,2,'A / ISOLATION'],[10,8,'B / KLINIK'],[18,16,'C / NOTSTROM'],[18,2,'EVAKUIERUNG']]){
  const p=at(cx,cz);label(name,p.x,p.z+1,'#c4cabf',5);
  for(let i=0;i<5;i++)box(p.x-1+i*.45,.012,p.z-2,.22,.015,.55,stripe,.5);
  // Shelving, medical trolley and cabinets stay against the room edges.
  box(p.x-2.8,.8,p.z-1, .55,1.6,1.5,rust);for(let j=0;j<3;j++)box(p.x-2.45,.3+j*.52,p.z-1,.16,.05,1.5,trim);
  box(p.x+2.6,.55,p.z-1,.7,.12,1.6,paper);for(const dz of [-.6,.6])box(p.x+2.6,.27,p.z-1+dz,.55,.5,.08,trim);
 }
 for(const f of LEVEL.fuses){box(f.x,1,f.z,1.05,1.85,.3,dark);box(f.x,1.2,f.z+.17,.75,.5,.04,trim);const m=mat('#df9b62',{emissive:'#df9b62',emissiveIntensity:1.5}),led=add(new T.Mesh(own(new T.BoxGeometry(.65,.08,.04)),m));led.position.set(f.x,1.55,f.z+.2);terminals.push(led);}
 for(const [m,transforms] of batches){const mesh=add(new T.InstancedMesh(geo,m,transforms.length));transforms.forEach((a,i)=>mesh.setMatrixAt(i,a));mesh.castShadow=true;mesh.receiveShadow=true;}
 const pickupColors={fuse:'#e6ad60',pistol:'#bcbdf5',shotgun:'#e6a376',magazine:'#a0c7e5',laser:'#e88484',range:'#c5a4e7',medkit:'#85c5a7'};
 for(const def of LEVEL.pickups){
  const group=add(new T.Group());group.position.set(def.x,0,def.z);
  const color=pickupColors[def.kind],m=mat(color,{emissive:color,emissiveIntensity:.55,metalness:.4});
  const crate=new T.Mesh(own(new T.BoxGeometry(.65,.24,.45)),dark);crate.position.y=.16;group.add(crate);
  const icon=new T.Group();icon.position.y=.65;group.add(icon);
  function piece(w,h,d,x=0,y=0,z=0){const o=new T.Mesh(own(new T.BoxGeometry(w,h,d)),m);o.position.set(x,y,z);icon.add(o);}
  if(def.kind==='pistol'||def.kind==='shotgun'){piece(.12,.13,def.kind==='shotgun'?.8:.4);piece(.11,.23,.12,0,-.12,-.1);if(def.kind==='shotgun')piece(.25,.12,.25,0,0,-.3);}
  else if(def.kind==='medkit'){piece(.5,.12,.32);piece(.1,.025,.25,0,.08);piece(.32,.025,.09,0,.08);}
  else if(def.kind==='laser'||def.kind==='range'){const o=new T.Mesh(own(new T.CylinderGeometry(.08,.08,.5,10)),m);o.rotation.x=Math.PI/2;icon.add(o);}
  else piece(def.kind==='fuse'?.14:.25,.36,.15);
  const ring=new T.Mesh(own(new T.RingGeometry(.6,.64,24)),own(new T.MeshBasicMaterial({color,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false})));ring.rotation.x=-Math.PI/2;ring.position.y=.025;group.add(ring);pickups.push({...def,obj:group,icon,taken:false});
 }
 const exitGroup=add(new T.Group());exitGroup.position.set(LEVEL.exit.x,0,LEVEL.exit.z);
 const exitMat=mat('#716594',{emissive:'#716594',emissiveIntensity:1});for(const x of [-1.2,1.2]){const o=new T.Mesh(own(new T.BoxGeometry(.15,2.6,.2)),exitMat);o.position.set(x,1.3,-1);exitGroup.add(o);}
 const pool=Array.from({length:6},()=>add(new T.PointLight('#7cbfc2',0,8,2)));
 const cellOf=p=>({x:Math.round(p.x/C+(W-1)/2),z:Math.round(p.z/C+(H-1)/2)});
 function solid(x,z,r=.4){for(const dx of [-r,r])for(const dz of [-r,r]){const p=cellOf({x:x+dx,z:z+dz});if(!grid[p.z]?.[p.x])return true;}return false;}
 function move(p,dx,dz,r=.4){const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.2));for(let i=0;i<n;i++){if(!solid(p.x+dx/n,p.z,r))p.x+=dx/n;if(!solid(p.x,p.z+dz/n,r))p.z+=dz/n;}}
 function lineBlocked(a,b,r=.04){const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.18));for(let i=0;i<=n;i++)if(solid(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,r))return true;return false;}
 const dist=new Int16Array(W*H);
 function rebuildFlow(target){dist.fill(-1);const p=cellOf(target);if(!grid[p.z]?.[p.x])return;const q=[[p.x,p.z]];dist[p.z*W+p.x]=0;for(let i=0;i<q.length;i++){const [x,z]=q[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz;if(grid[b]?.[a]&&dist[b*W+a]===-1){dist[b*W+a]=dist[z*W+x]+1;q.push([a,b]);}}}}
 function direction(pos,target){if(!lineBlocked(pos,target,.42))return {x:target.x-pos.x,z:target.z-pos.z};const p=cellOf(pos);let best=null,d=dist[p.z*W+p.x];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,z=p.z+dz,v=dist[z*W+x];if(grid[z]?.[x]&&v>=0&&(d<0||v<d)){const a=at(x,z);if(!lineBlocked(pos,a,.42)){best=a;d=v;}}}if(!best)best=at(p.x,p.z);return {x:best.x-pos.x,z:best.z-pos.z};}
 function setFuse(i,active){terminals[i].material.color.set(active?'#79ccab':'#df9b62');terminals[i].material.emissive.copy(terminals[i].material.color);}
 function resetPickups(){for(const p of pickups){p.taken=false;p.obj.visible=true;}}
 function update(t,powered,player=LEVEL.spawn){for(const p of pickups)if(!p.taken){p.icon.position.y=.65+Math.sin(t*2+p.x)*.07;p.icon.rotation.y=t*.6;}
  const nearest=fixtures.map(f=>({...f,d:Math.hypot(f.x-player.x,f.z-player.z)})).sort((a,b)=>a.d-b.d);pool.forEach((l,i)=>{const f=nearest[i];l.position.set(f.x,2.2,f.z);l.color.set(f.color);l.intensity=f.intensity*(i===0&&Math.sin(t*11)>.98?.35:1);});exitMat.color.set(powered.every(Boolean)?'#88dfb2':'#716594');exitMat.emissive.copy(exitMat.color);}
 return {pickups,resetPickups,setWeaponUpgradeAvailable(){},colliders,solid,move,lineBlocked,rebuildFlow,direction,setFuse,update,
 diagnostics:{grid,cell:C,at,reachable(p){const a=cellOf(p);return dist[a.z*W+a.x]>=0;}},
 dispose(){for(const o of objects)scene.remove(o);for(const r of resources)r.dispose();}};
}
