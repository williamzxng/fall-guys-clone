// A short, predictable ledge pull, with the same reach limits for every contestant.
export const MANTLE_REACH=1.12,MANTLE_DURATION=.34;
export function tryMantle(match,b,move){
 if(b.grounded||b.mantle||b.stun>0||b.dive>0||b.carryId!==null||b.vy>3||b.vy< -7||b.mantleCooldown>0)return false;
 const len=Math.hypot(move.x,move.z);if(len<.15)return false;
 const nx=move.x/len,nz=move.z/len,x=b.x+nx*.95,z=b.z+nz*.95;
 const surface=match.floorAt(x,z,b.y+MANTLE_REACH);if(!surface||surface.y-b.y<.12||surface.y-b.y>MANTLE_REACH)return false;
 // Doors are never mantle surfaces; don't pull through a closed door to terrain behind it.
 if(match.round===0&&match.doors.some(d=>!d.broken&&Math.abs(x-d.x)<d.width/2+.4&&(b.z-d.z)*(z-d.z)<=0))return false;
 b.mantle={age:0,from:{x:b.x,y:b.y,z:b.z},to:{x,y:surface.y,z},blockId:surface.block?.id};
 b.angle=Math.atan2(nx,nz);b.vx=b.vy=b.vz=0;b.reaction=0;match.emit('mantle',{id:b.id});return true;
}
export function updateMantle(match,b,dt){
 const m=b.mantle;if(!m)return false;
 const support=m.blockId!==undefined?match.blocks.find(p=>p.id===m.blockId):null;
 if(support){m.to.z+=support.dz;m.from.z+=support.dz;}
 const floor=match.floorAt(m.to.x,m.to.z,m.to.y+.05);
 if(!floor||Math.abs(floor.y-m.to.y)>.15){b.mantle=null;b.mantleCooldown=.2;return false;}
 m.age+=dt;const t=Math.min(1,m.age/MANTLE_DURATION),smooth=t*t*(3-2*t);
 const horizontal=Math.max(0,(t-.22)/.78),u=horizontal*horizontal*(3-2*horizontal);
 b.x=m.from.x+(m.to.x-m.from.x)*u;b.z=m.from.z+(m.to.z-m.from.z)*u;b.y=m.from.y+(m.to.y-m.from.y)*smooth+Math.sin(t*Math.PI)*.18;
 b.vx=b.vy=b.vz=0;b.grounded=false;
 if(t===1){b.y=m.to.y;b.grounded=true;b.mantle=null;b.mantleCooldown=.2;match.emit('land',{id:b.id,force:2});}
 return true;
}
