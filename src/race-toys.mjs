// Shared physical props: players and bots use these same pickup and placement rules.
export const DOOR_ROWS=[43,51,60];
export const STACK_ZONE={front:94,back:102,halfWidth:17,height:4.35};
export const BLOCK_SIZE=2.2,BLOCK_HEIGHT=1.25,GRAB_RANGE=3.1;
export const BUILD_LANES=[-9,-3,3,9];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const supported=(match,p)=>!match.blocks.some(o=>o!==p&&o.heldBy===null&&distance(o,p)<BLOCK_SIZE*.9&&Math.abs(o.y-p.y-BLOCK_HEIGHT)<.12);
export function makeRaceToys(random,ground){
 const doors=[];
 DOOR_ROWS.forEach((z,row)=>{const slots=[0,1,2,3,4];for(let i=4;i>0;i--){const j=Math.floor(random()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}for(let lane=0;lane<5;lane++)doors.push({id:doors.length,row,x:(lane-2)*6,y:ground(z),z,width:5.6,height:3.45,breakable:slots.slice(0,2).includes(lane),broken:false,revealed:false,brokenAt:0,hitAt:-10});});
 // A loose base at each lane; the second block must actually be carried and stacked.
 const places=BUILD_LANES.map(x=>[x,92.8]);
 for(const z of [81,85,88])for(const x of BUILD_LANES)places.push([x+(z===85?1.3:0),z]);
 const blocks=places.map(([x,z],id)=>({id,x,z,y:ground(z),vx:0,vy:0,vz:0,heldBy:null,reservedBy:null,home:{x,z},settled:0}));return {doors,blocks};
}
export function toyFloor(match,x,z,ceiling){
 let best=null;const base=match.groundAt(x,z);
 if(base&&Math.abs(x)<STACK_ZONE.halfWidth&&z>=STACK_ZONE.front&&z<=STACK_ZONE.back&&base.y+STACK_ZONE.height<=ceiling+.12)best={y:base.y+STACK_ZONE.height,kind:'ledge'};
 for(const p of match.blocks){if(p.heldBy!==null)continue;const top=p.y+BLOCK_HEIGHT;if(top<=ceiling+.12&&Math.abs(x-p.x)<=BLOCK_SIZE/2+.04&&Math.abs(z-p.z)<=BLOCK_SIZE/2+.04&&(!best||top>best.y))best={y:top,kind:'block',block:p};}
 return best;
}
export function pickupCandidate(match,b){
 return match.blocks.filter(p=>p.heldBy===null&&supported(match,p)&&distance(p,b)<GRAB_RANGE&&Math.abs(p.y-b.y)<1.8)
  .sort((a,c)=>{const score=p=>distance(p,b)-.35*((p.x-b.x)*Math.sin(b.angle)+(p.z-b.z)*Math.cos(b.angle));return score(a)-score(c);})[0]??null;
}
export function placeHeldBlock(match,b){const p=match.blocks[b.carryId];if(!p||p.heldBy!==b.id)return;p.x=b.x+Math.sin(b.angle)*1.85;p.z=b.z+Math.cos(b.angle)*1.85;p.y=b.y+1.05;p.vx=p.vy=p.vz=0;}
export function placementTarget(match,b){
 const held=match.blocks[b.carryId];if(!held)return null;
 let x=b.x+Math.sin(b.angle)*2,z=b.z+Math.cos(b.angle)*2;
 const support=match.blocks.filter(p=>p!==held&&p.heldBy===null&&supported(match,p)&&distance(p,{x,z})<1.65&&p.y+BLOCK_HEIGHT<=b.y+2.15)
  .sort((a,c)=>distance(a,{x,z})-distance(c,{x,z}))[0];
 if(support)return {x:support.x,z:support.z,y:support.y+BLOCK_HEIGHT,stacked:true,supportId:support.id};
 // Do not bury a released block in the wall or let a placement skip the climb.
 if(Math.abs(x)<STACK_ZONE.halfWidth+BLOCK_SIZE/2&&z>STACK_ZONE.front-BLOCK_SIZE/2&&z<STACK_ZONE.back+BLOCK_SIZE/2&&b.y+2.15<8+STACK_ZONE.height)z=b.z<STACK_ZONE.front?STACK_ZONE.front-BLOCK_SIZE/2-.06:STACK_ZONE.back+BLOCK_SIZE/2+.06;
 const floor=match.floorAt(x,z,b.y+2.15);if(!floor||Math.abs(x)>13.8||distance(b,{x,z})>3.5)return null;
 if(match.blocks.some(p=>p!==held&&p.heldBy===null&&Math.abs(p.x-x)<BLOCK_SIZE&&Math.abs(p.z-z)<BLOCK_SIZE&&Math.abs(p.y-floor.y)<BLOCK_HEIGHT-.05))return null;
 return {x,z,y:floor.y,stacked:false};
}
export function grabBlock(match,b,held){
 if(b.carryId!==null&&b.carryId!==undefined){const p=match.blocks[b.carryId];placeHeldBlock(match,b);if(!held||b.stun>.1||!b.alive){
   const target=b.stun<=.1?placementTarget(match,b):null;
   if(target){Object.assign(p,{x:target.x,z:target.z,y:target.y+.06,vx:0,vz:0});}else{p.vx=b.vx*.15;p.vz=b.vz*.15;}
   p.vy=0;p.heldBy=null;p.reservedBy=null;b.carryId=null;b.grabHeld=false;b.pickupCooldown=.22;match.emit('blockDrop',{id:b.id,blockId:p.id,stacked:!!target?.stacked});
  }return true;
 }
 // Holding grab while approaching works; there is no exact-frame pickup requirement.
 if(held&&b.stun<=0&&!b.mantle&&!(b.pickupCooldown>0)){const near=pickupCandidate(match,b);if(near){near.heldBy=b.id;b.carryId=near.id;placeHeldBlock(match,b);match.emit('blockGrab',{id:b.id,blockId:near.id});b.grabHeld=true;return true;}}
 b.grabHeld=held;return false;
}
export function updateBlocks(match,dt){
 for(const p of [...match.blocks].sort((a,b)=>a.y-b.y)){
  if(p.heldBy!==null){placeHeldBlock(match,match.beans[p.heldBy]);continue;}
  const old=p.y;p.vy-=21*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-dt*9);p.vz*=Math.exp(-dt*9);p.settled=Math.max(0,p.settled-dt);
  const ledgeBottom=match.groundAt(0,STACK_ZONE.front)?.y??8,mid=(STACK_ZONE.front+STACK_ZONE.back)/2;
  if(p.y<ledgeBottom+STACK_ZONE.height-.02&&p.y+BLOCK_HEIGHT>ledgeBottom){const px=STACK_ZONE.halfWidth+BLOCK_SIZE/2-Math.abs(p.x),pz=(STACK_ZONE.back-STACK_ZONE.front)/2+BLOCK_SIZE/2-Math.abs(p.z-mid);if(px>0&&pz>0){if(px<pz){p.x+=(Math.sign(p.x)||1)*(px+.01);p.vx=0;}else{p.z+=(Math.sign(p.z-mid)||-1)*(pz+.01);p.vz=0;}}}
  let floor=match.groundAt(p.x,p.z)?.y??-Infinity;
  if(Math.abs(p.x)<STACK_ZONE.halfWidth&&p.z>=STACK_ZONE.front&&p.z<=STACK_ZONE.back&&old>=floor+STACK_ZONE.height-.12)floor+=STACK_ZONE.height;
  for(const other of match.blocks)if(other!==p&&other.heldBy===null&&old>=other.y+BLOCK_HEIGHT-.1&&Math.abs(p.x-other.x)<BLOCK_SIZE*.88&&Math.abs(p.z-other.z)<BLOCK_SIZE*.88)floor=Math.max(floor,other.y+BLOCK_HEIGHT);
  if(p.y<=floor&&old>=floor-.12){if(p.vy< -1){p.settled=.35;match.emit('blockLand',{blockId:p.id,x:p.x,y:floor,z:p.z});}p.y=floor;p.vy=0;}
  if(p.y< -9){Object.assign(p,{x:p.home.x,z:p.home.z,y:(match.groundAt(p.home.x,p.home.z)?.y??8)+.5,vx:0,vy:0,vz:0,reservedBy:null});}
 }
 for(let i=0;i<match.blocks.length;i++)for(let j=i+1;j<match.blocks.length;j++){const a=match.blocks[i],b=match.blocks[j];if(a.heldBy!==null||b.heldBy!==null||Math.abs(a.y-b.y)>=BLOCK_HEIGHT-.06)continue;const dx=b.x-a.x,dz=b.z-a.z,px=BLOCK_SIZE-Math.abs(dx),pz=BLOCK_SIZE-Math.abs(dz);if(px>0&&pz>0){if(px<pz){const n=Math.sign(dx)||1;a.x-=n*px*.5;b.x+=n*px*.5;}else{const n=Math.sign(dz)||1;a.z-=n*pz*.5;b.z+=n*pz*.5;}}}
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
 for(const p of match.blocks){if(p.heldBy!==null)continue;solidBox(b,old,{x:p.x,z:p.z,hx:BLOCK_SIZE/2,hz:BLOCK_SIZE/2,bottom:p.y,top:p.y+BLOCK_HEIGHT},radius);}
}
const steer=(b,x,z)=>{const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);return {x:dx/Math.max(.65,d),z:dz/Math.max(.65,d)};};
export function toyBotInput(match,b){
 const move=toyBotPlan(match,b);if(!move)return null;
 const length=Math.hypot(move.x,move.z),nx=move.x/(length||1),nz=move.z/(length||1);
 if(b.grounded&&length>.2&&match.blocks.some(p=>{const dx=p.x-b.x,dz=p.z-b.z,along=dx*nx+dz*nz,across=Math.abs(dx*nz-dz*nx);return p.heldBy===null&&p.y+BLOCK_HEIGHT>b.y+.2&&along>0&&along<2.7&&across<1.35;}))match.jump(b);
 return move;
}
function toyBotPlan(match,b){
 if(b.z<77||b.z>108)return null;
 if(b.z>STACK_ZONE.back||b.y>=8+STACK_ZONE.height-.1&&b.z>93.5)return {x:0,z:1};
 const bases=match.blocks.filter(p=>p.heldBy===null&&p.y<8.2&&p.z>90.5&&p.z<93.1&&Math.abs(p.x)<13.3);
 const ready=base=>match.blocks.find(p=>p!==base&&p.heldBy===null&&distance(p,base)<.3&&p.y>9.15&&p.y<9.45);
 const nearest=items=>items.sort((a,c)=>distance(a,b)-distance(c,b))[0];
 let base=match.blocks[b.buildBase];
 if(!base||!bases.includes(base))base=nearest([...bases]);
 if(!base)return {x:0,z:0};
 const free=bases.filter(p=>!ready(p)&&!match.active.some(o=>o!==b&&o.buildBase===p.id&&o.buildBlock!==null&&!o.buildDone&&o.z>77&&o.z<94));
 if(b.buildBlock===null&&!b.buildDone&&free.length){base=nearest(free);b.buildBase=base.id;const loose=nearest(match.blocks.filter(p=>p.id>=BUILD_LANES.length&&p.heldBy===null&&p.y<8.2&&p.z<90&&supported(match,p)&&(p.reservedBy===null||!match.beans[p.reservedBy]?.alive)));if(loose){b.buildBlock=loose.id;loose.reservedBy=b.id;}}
 if(b.buildBlock!==null&&!b.buildDone&&!ready(base)){
  const block=match.blocks[b.buildBlock];
  if(block.heldBy!==null&&block.heldBy!==b.id){b.buildBlock=null;return steer(b,base.x,87);}
  if(b.carryId===null){const move=steer(b,block.x,block.z);if(distance(b,block)<2.6){b.angle=Math.atan2(block.x-b.x,block.z-b.z);grabBlock(match,b,true);}return {...move,grab:true};}
  const goalZ=base.z-2.05;
  // Approach beside loose blocks, then square up to the same preview target as a player.
  const dx=base.x-b.x,dz=goalZ-b.z;
  if(Math.abs(dx)<.45&&Math.abs(dz)<.4){b.angle=0;placeHeldBlock(match,b);grabBlock(match,b,false);b.buildDone=true;b.buildBlock=null;return {x:0,z:0};}
  return {...steer(b,base.x,goalZ),grab:true};
 }
 if(b.carryId!==null){grabBlock(match,b,false);b.buildDone=true;b.buildBlock=null;}
 const options=bases.filter(ready);
 if(!options.length){const waitingX=base.x+(b.id%2?2.5:-2.5);return steer(b,waitingX,87-(b.id%3)*1.2);}
 // Spread across completed stacks, queue briefly, then jump and mantle like a player.
 if(!b.climbBase||!options.some(p=>p.id===b.climbBase)){
  const scored=options.map(p=>({p,score:distance(p,b)+match.active.filter(o=>o!==b&&o.climbBase===p.id&&o.z<94).length*1.1}));scored.sort((a,c)=>a.score-c.score);b.climbBase=scored[0].p.id;
 }
 base=match.blocks[b.climbBase];const top=ready(base);if(!top){b.climbBase=null;return steer(b,base.x,89);}
 if(b.y>=top.y+BLOCK_HEIGHT-.1){if(b.grounded&&b.z>base.z-.8)match.jump(b);return steer(b,base.x,96);}
 // Jump at the front lip of the two-block stack; mantle covers the final short reach.
 const approach=base.z-1.7;
 if(Math.abs(b.x-base.x)>.45&&b.z<base.z-1.2)return steer(b,base.x,Math.min(b.z,approach));
 if(b.grounded&&b.z>base.z-2.8)match.jump(b);
 return steer(b,base.x,base.z+.2);
}
