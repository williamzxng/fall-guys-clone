// Four grounded push blocks. All contestants use the same contact and climbing rules.
export const DOOR_ROWS=[43,51,60];
export const STACK_ZONE={front:105,back:113,halfWidth:17,height:4.35};
export const BLOCK_SIZE=3.8,BLOCK_HEIGHT=2.25,GRAB_RANGE=3.7;
export const BUILD_LANES=[-9,-3,3,9];
export const BLOCK_HOME=95;
export const BLOCK_DOCK=STACK_ZONE.front-BLOCK_SIZE/2;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function makeRaceToys(random,ground){
 const doors=[];
 DOOR_ROWS.forEach((z,row)=>{const slots=[0,1,2,3,4];for(let i=4;i>0;i--){const j=Math.floor(random()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}for(let lane=0;lane<5;lane++)doors.push({id:doors.length,row,x:(lane-2)*6,y:ground(z),z,width:5.6,height:3.45,breakable:slots.slice(0,2).includes(lane),broken:false,revealed:false,brokenAt:0,hitAt:-10});});

 const blocks=BUILD_LANES.map((x,id)=>({id,x,z:BLOCK_HOME,y:ground(BLOCK_HOME),vx:0,vy:0,vz:0,heldBy:null,home:{x,z:BLOCK_HOME},push:0,settled:0,docked:false,dx:0,dz:0}));return {doors,blocks};
}
export function toyFloor(match,x,z,ceiling){
 let best=null;
 if(Math.abs(x)<STACK_ZONE.halfWidth&&z>=STACK_ZONE.front&&z<=STACK_ZONE.back){
  const base=match.groundAt(x,z);
  if(base&&base.y+STACK_ZONE.height<=ceiling+.12)best={y:base.y+STACK_ZONE.height,kind:'ledge'};
 }
 for(const p of match.blocks){const top=p.y+BLOCK_HEIGHT;if(top<=ceiling+.12&&Math.abs(x-p.x)<=BLOCK_SIZE/2+.04&&Math.abs(z-p.z)<=BLOCK_SIZE/2+.04&&(!best||top>best.y))best={y:top,kind:'block',block:p};}return best;
}
export function pushCandidate(match,b){return match.blocks.filter(p=>distance(p,b)<GRAB_RANGE&&Math.abs(p.y-b.y)<.6).sort((a,c)=>distance(a,b)-distance(c,b))[0]??null;}
// Grab braces the hands; blocks can also be pushed simply by walking into them.
export function grabBlock(match,b,held){b.grabHeld=held;const p=held&&pushCandidate(match,b);if(p&&!p.docked)b.pushing=.15;return !!p;}
export function updateBlocks(match,dt){
 for(const p of match.blocks){
  p.pushTTL=Math.max(0,(p.pushTTL||0)-dt);const oldZ=p.z,target=p.docked?0:p.pushTTL>0?p.push:0;p.vz+=(target-p.vz)*(1-Math.exp(-dt*(target?12:18)));
  p.z=Math.max(p.home.z,Math.min(BLOCK_DOCK,p.z+p.vz*dt));p.x=p.home.x;p.y=match.groundAt(p.x,p.z)?.y??8;p.vy=p.vx=0;
  if(p.z>=BLOCK_DOCK-.015&&!p.docked){p.z=BLOCK_DOCK;p.docked=true;p.vz=0;p.settled=.4;match.emit('blockDock',{blockId:p.id,x:p.x,y:p.y,z:p.z});}
  p.dz=p.z-oldZ;p.dx=0;p.settled=Math.max(0,p.settled-dt);
  // Carry a standing rider with the surface, before their own motion and contact solve.
  for(const b of match.active)if(b.grounded&&!b.mantle&&Math.abs(b.y-(p.y+BLOCK_HEIGHT))<.08&&Math.abs(b.x-p.x)<BLOCK_SIZE/2+.05&&Math.abs(b.z-oldZ)<BLOCK_SIZE/2+.05)b.z+=p.dz;
 }
}
function solidBox(b,old,box,radius){
 const px=box.hx+radius-Math.abs(b.x-box.x),pz=box.hz+radius-Math.abs(b.z-box.z);if(px<=0||pz<=0||b.y>=box.top-.025||b.y+1.4<=box.bottom+.05||old.y>=box.top-.06)return false;
 const fromX=Math.abs(old.x-box.x)>box.hx+radius-.02,fromZ=Math.abs(old.z-box.z)>box.hz+radius-.02;
 if((fromX&&!fromZ)||(!fromZ&&px<pz)){const n=Math.sign(old.x-box.x)||1;b.x=box.x+n*(box.hx+radius+.005);b.vx*=.3;}else{const n=Math.sign(old.z-box.z)||-1;b.z=box.z+n*(box.hz+radius+.005);b.vz*=.3;}return true;
}
export function collideRaceToys(match,b,old,radius){
 for(const door of match.doors){if(door.broken||Math.abs(b.x-door.x)>door.width/2+radius||b.y>=door.y+door.height||b.y+1.4<=door.y)continue;
  const margin=.28+radius,side=old.z<door.z?-1:1,crossed=(old.z-door.z)*side>=margin-.03&&(b.z-door.z)*side<margin,inside=Math.abs(b.z-door.z)<margin;
  if(!crossed&&!inside)continue;
  if(door.breakable&&Math.abs(b.vz)>1.15){door.broken=true;door.revealed=true;door.brokenAt=match.time;b.vz*=.86;match.emit('doorBreak',{id:b.id,doorId:door.id});}
  else{b.z=door.z+side*margin;b.vz=side*Math.min(2.4,Math.abs(b.vz)*.3);b.think=0;door.revealed=true;if(match.time-door.hitAt>.25){door.hitAt=match.time;b.stun=Math.max(b.stun,.12);match.react(b,'bump',.38,side);match.emit('doorThud',{id:b.id,doorId:door.id});}}
 }
 const ground=match.groundAt(0,STACK_ZONE.front)?.y??8;
 solidBox(b,old,{x:0,z:(STACK_ZONE.front+STACK_ZONE.back)/2,hx:STACK_ZONE.halfWidth,hz:(STACK_ZONE.back-STACK_ZONE.front)/2,bottom:ground-8,top:ground+STACK_ZONE.height},radius);
 for(const p of match.blocks){
  const velocity=b.vz;
  if(solidBox(b,old,{x:p.x,z:p.z,hx:BLOCK_SIZE/2,hz:BLOCK_SIZE/2,bottom:p.y,top:p.y+BLOCK_HEIGHT},radius)){
   const aligned=Math.abs(b.x-p.x)<BLOCK_SIZE/2-.1,behind=old.z<p.z-BLOCK_SIZE/2;
   if(!p.docked&&aligned&&b.y<p.y+.45&&b.stun<=0&&behind&&velocity>.3&&b.pushIntent>.15){p.push=3.1;p.pushTTL=.12;b.pushing=.15;b.vz=p.vz;}
  }
 }
}

const steer=(b,x,z)=>{const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);return {x:dx/Math.max(.65,d),z:dz/Math.max(.65,d)};};
export function toyBotInput(match,b,crowd=match.active){
 if(b.z<BLOCK_HOME-7||b.z>STACK_ZONE.back+6)return null;
 if(b.z>STACK_ZONE.back||b.y>=8+STACK_ZONE.height-.1&&b.z>STACK_ZONE.front-.5)return {x:0,z:1};
 let p=match.blocks[b.pushLane];
 if(!p){const scores=match.blocks.map(p=>({p,score:distance(p,b)+crowd.filter(o=>o!==b&&o.pushLane===p.id&&o.z<STACK_ZONE.front).length*.65-(p.docked?2:0)}));scores.sort((a,c)=>a.score-c.score);p=scores[0].p;b.pushLane=p.id;}
 const front=p.z-BLOCK_SIZE/2;
 if(!p.docked){
  // Queue behind the block, spread hands across its broad face, then walk it to the wall.
  const offset=b.style?.pushOffset??((b.id%3)-1)*.72,targetX=p.x+offset;
  if(Math.abs(b.x-targetX)>.45&&b.z>front-.8)return steer(b,targetX,front-1.2);
  return {...steer(b,targetX,p.z),grab:true};
 }
 const climbX=p.x+(b.style?.pushOffset??0)*.65;
 if(b.y>=p.y+BLOCK_HEIGHT-.1){if(b.grounded&&b.z>p.z-.55)match.jump(b);return steer(b,climbX,STACK_ZONE.front+2);}
 if(Math.abs(b.x-climbX)>.65&&b.z<front-.3)return steer(b,climbX,Math.min(b.z,front-.9));
 if(b.grounded&&b.z>front-1.25)match.jump(b);
 return steer(b,climbX,p.z+.35);
}
