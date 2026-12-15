// A trigger checks the actual viewing ray; it never steers the player's aim.
export function findAimedZombie(origin,direction,targets,range,isBlocked,radius=.45){
 const length=Math.hypot(direction.x,direction.z);if(!length||range<=0)return null;
 const dx=direction.x/length,dz=direction.z/length;let nearest=null,nearestHit=Infinity;
 for(const target of targets){
  const p=target.position,x=p.x-origin.x,z=p.z-origin.z,distanceSquared=x*x+z*z;
  if(distanceSquared>range*range)continue;
  const along=x*dx+z*dz;if(along<=0)continue;
  const perpendicularSquared=Math.max(0,distanceSquared-along*along);
  if(perpendicularSquared>radius*radius||isBlocked(origin,p))continue;
  const hit=along-Math.sqrt(radius*radius-perpendicularSquared);
  if(hit<nearestHit){nearest=target;nearestHit=hit;}
 }
 return nearest;
}
