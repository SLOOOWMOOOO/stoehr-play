import * as T from 'three';
export const ZOMBIE_TYPES=[
{name:'Der Patient',hp:3,speed:1.35,height:1.85},
{name:'Der Verseuchte',hp:6,speed:.9,height:2.05},
{name:'Die Pflegerin',hp:3,speed:1.65,height:1.8},
{name:'Der Wächter',hp:8,speed:1.05,height:2.15},
{name:'Der Kriecher',hp:2,speed:2.15,height:1.25}
];
export function createZombieFactory(){
 const resources=new Set(),own=o=>(resources.add(o),o);
 const skin=own(new T.MeshStandardMaterial({color:'#a8aaa0',roughness:.93,flatShading:true}));
 const bruise=own(new T.MeshStandardMaterial({color:'#686779',roughness:1,flatShading:true}));
 const teeth=own(new T.MeshStandardMaterial({color:'#c8c2a4',roughness:1}));
 const black=own(new T.MeshStandardMaterial({color:'#13191b',roughness:.8}));
 const blood=own(new T.MeshStandardMaterial({color:'#603b40',roughness:.85}));
 const eye=own(new T.MeshStandardMaterial({color:'#d2ad74',emissive:'#b37741',emissiveIntensity:.65}));
 const cloth=['#777d7c','#8c8056','#607b75','#343f49','#555469'].map(color=>own(new T.MeshStandardMaterial({color,roughness:.95,flatShading:true})));
 const sphere=own(new T.IcosahedronGeometry(1,1)),cube=own(new T.BoxGeometry(1,1,1)),cylinder=own(new T.CylinderGeometry(1,1,1,7));
 function mesh(parent,g,m,x,y,z,sx,sy,sz){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function make(index){
  const def=ZOMBIE_TYPES[index],root=new T.Group(),body=new T.Group();root.name='Zombie_'+index;root.add(body);
  const bulky=index===1||index===3,crawl=index===4,wide=bulky?.39:.24,hip=crawl?.56:.86;
  const coat=cloth[index],torso=mesh(body,sphere,coat,0,hip+.35,0,wide,.43,bulky?.25:.18);torso.rotation.x=crawl?-.6:.12;
  mesh(body,sphere,blood,.1,hip+.35,.17,.1,.17,.025);
  mesh(body,sphere,skin,0,hip+.78,.06,.17,.23,.17).rotation.z=index===0?.22:-.1;
  mesh(body,sphere,black,0,hip+.75,.205,.13,.11,.03);
  // Deep eye sockets, separate teeth and an open jaw read even at game distance.
  for(const x of [-.065,.065]){mesh(body,sphere,black,x,hip+.83,.207,.055,.042,.022);mesh(body,sphere,eye,x,hip+.825,.228,.018,.012,.012);}
  mesh(body,sphere,skin,.015,hip+.65,.15,.14,.055,.1);
  for(let i=0;i<5;i++)mesh(body,cube,teeth,-.08+i*.04,hip+.705,.245,.022,.04,.025);
  const limbs=[];
  for(const side of [-1,1]){
   const arm=new T.Group();arm.position.set(side*(wide+.02),hip+.57,0);body.add(arm);limbs.push(arm);
   arm.rotation.z=side*.16;arm.rotation.x=-.7;
   mesh(arm,cylinder,coat,0,-.19,0,.085,.39,.085);
   const fore=new T.Group();fore.position.y=-.4;arm.add(fore);fore.rotation.x=-.35;
   mesh(fore,cylinder,skin,0,-.18,0,.065,index===4?.48:.36,.065);mesh(fore,sphere,bruise,0,-.4,0,.085,.12,.055);
   for(let j=0;j<3;j++)mesh(fore,cylinder,skin,-.05+j*.045,-.54,.018,.013,.18,.013);
   const leg=new T.Group();leg.position.set(side*.13,hip,0);body.add(leg);limbs.push(leg);
   mesh(leg,cylinder,index===0?skin:coat,0,-.22,0,.09,.44,.09);mesh(leg,cylinder,skin,0,-.6,.025,.065,.34,.065);mesh(leg,cube,black,0,-.8,.075,.17,.11,.28);
  }
  if(index===0){mesh(body,cube,coat,0,hip+.02,0,.5,.42,.33);for(let i=0;i<3;i++)mesh(body,cube,blood,-.17+i*.12,hip-.16,.18,.05,.12,.02);}
  if(index===1){ // Bulky quarantine suit, respirator and oxygen cylinders.
   mesh(body,sphere,coat,0,hip+.79,.02,.26,.28,.24);mesh(body,sphere,black,0,hip+.79,.22,.2,.15,.08);
   for(const x of [-.09,.09])mesh(body,cylinder,black,x,hip+.66,.28,.065,.12,.065).rotation.x=Math.PI/2;
   for(const x of [-.16,.16])mesh(body,cylinder,coat,x,hip+.32,-.31,.12,.64,.12);
  }
  if(index===2){mesh(body,cube,teeth,0,hip+.99,.04,.34,.1,.27);mesh(body,cube,blood,0,hip+1.045,.1,.09,.015,.12);mesh(body,cube,coat,0,hip+.04,0,.56,.4,.33);}
  if(index===3){mesh(body,sphere,black,0,hip+.92,0,.23,.17,.22);mesh(body,cube,black,0,hip+.39,.18,.62,.55,.13);for(const x of [-.42,.42])mesh(body,sphere,black,x,hip+.61,0,.2,.15,.2);mesh(body,cube,trimMat(),.37,hip+.12,.06,.28,.42,.24);}
  if(index===4){body.rotation.x=.38;for(let i=0;i<5;i++){const o=mesh(body,cylinder,bruise,0,hip+.3+i*.09,-.2,.045,.22,.045);o.rotation.x=-.8;}root.scale.set(1.04,.83,1.04);}
  function trimMat(){return cloth[3];}
  root.userData={type:index,name:def.name};
  root.userData.animate=(t,moving=true)=>{const a=t*(crawl?9:bulky?4:6),amp=moving?.32:.05;limbs[0].rotation.x=-.75+Math.sin(a)*amp;limbs[1].rotation.x=Math.sin(a)*amp;limbs[2].rotation.x=-.75-Math.sin(a)*amp;limbs[3].rotation.x=-Math.sin(a)*amp;body.position.y=Math.abs(Math.sin(a))*.035;body.rotation.z=Math.sin(a*.5)*.035;};
  return root;
 }
 return {make,dispose(){for(const r of resources)r.dispose();}};
}
