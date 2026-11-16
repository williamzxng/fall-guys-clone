// Arcade foam props. Positions use the bottom of each block, just like bean feet.
export const DOOR_ROWS=[43,51];
export const STACK_ZONE={front:94,back:105,halfWidth:8,height:3.2};
export const BLOCK_SIZE=2.2,BLOCK_HEIGHT=1.25;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function makeRaceToys(random,ground){
 const doors=[];DOOR_ROWS.forEach((z,row)=>{const slots=[0,1,2,3,4];for(let i=4;i>0;i--){const j=Math.floor(random()*(i+1));[slots[i],slots[j]]=[slots[j],slots[i]];}for(let lane=0;lane<5;lane++)doors.push({id:doors.length,row,x:(lane-2)*6,y:ground(z),z,width:5.6,height:3.45,breakable:slots.slice(0,2).includes(lane),broken:false,revealed:false,brokenAt:0,hitAt:-10});});
 const places=[[-4,88.5],[4,88.5],[-4,92],[4,92],[-7,81],[7,81],[-4,83],[4,83],[-10,85],[10,85]];
 const blocks=places.map(([x,z],id)=>({id,x,z,y:ground(z),vx:0,vy:0,vz:0,heldBy:null,reservedBy:null,home:{x,z},settled:0}));return {doors,blocks};
}
export function toyFloor(match,x,z,ceiling){
 let best=null;const base=match.groundAt(x,z);
 if(base&&Math.abs(x)<STACK_ZONE.halfWidth&&z>=STACK_ZONE.front&&z<=STACK_ZONE.back&&base.y+STACK_ZONE.height<=ceiling+.12)best={y:base.y+STACK_ZONE.height,kind:'ledge'};
 for(const p of match.blocks){if(p.heldBy!==null)continue;const top=p.y+BLOCK_HEIGHT;if(top<=ceiling+.12&&Math.abs(x-p.x)<=BLOCK_SIZE/2+.04&&Math.abs(z-p.z)<=BLOCK_SIZE/2+.04&&(!best||top>best.y))best={y:top,kind:'block',block:p};}
 return best;
}
export function placeHeldBlock(match,b){const p=match.blocks[b.carryId];if(!p||p.heldBy!==b.id)return;p.x=b.x+Math.sin(b.angle)*1.55;p.z=b.z+Math.cos(b.angle)*1.55;p.y=b.y+.95;p.vx=p.vy=p.vz=0;}
export function grabBlock(match,b,held){
 if(b.carryId!==null&&b.carryId!==undefined){const p=match.blocks[b.carryId];placeHeldBlock(match,b);if(!held||b.stun>.1||!b.alive){
   const support=match.blocks.filter(o=>o!==p&&o.heldBy===null&&Math.hypot(o.x-p.x,o.z-p.z)<1.1&&p.y>=o.y+BLOCK_HEIGHT-.36).sort((a,c)=>c.y-a.y)[0];
   if(support){p.x=support.x;p.z=support.z;p.y=support.y+BLOCK_HEIGHT+.025;p.vx=p.vz=0;}else {p.vx=b.vx*.4;p.vz=b.vz*.4;}p.vy=0;p.heldBy=null;p.reservedBy=null;b.carryId=null;b.grabHeld=true;match.emit('blockDrop',{id:b.id,blockId:p.id,stacked:!!support});
  }return true;
 }
 if(held&&!b.grabHeld&&b.stun<=0){const near=match.blocks.filter(p=>p.heldBy===null&&Math.hypot(p.x-b.x,p.z-b.z)<2.25&&Math.abs(p.y-b.y)<1.6).sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z))[0];if(near){near.heldBy=b.id;b.carryId=near.id;placeHeldBlock(match,b);match.emit('blockGrab',{id:b.id,blockId:near.id});b.grabHeld=true;return true;}}
 b.grabHeld=held;return false;
}
export function updateBlocks(match,dt){
 for(const p of [...match.blocks].sort((a,b)=>a.y-b.y)){
  if(p.heldBy!==null){placeHeldBlock(match,match.beans[p.heldBy]);continue;}
  const old=p.y;p.vy-=21*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vx*=Math.exp(-dt*7);p.vz*=Math.exp(-dt*7);p.settled=Math.max(0,p.settled-dt);
  const ledgeBottom=match.groundAt(0,STACK_ZONE.front)?.y??8,mid=(STACK_ZONE.front+STACK_ZONE.back)/2;
  if(p.y<ledgeBottom+STACK_ZONE.height-.02&&p.y+BLOCK_HEIGHT>ledgeBottom){const px=STACK_ZONE.halfWidth+BLOCK_SIZE/2-Math.abs(p.x),pz=(STACK_ZONE.back-STACK_ZONE.front)/2+BLOCK_SIZE/2-Math.abs(p.z-mid);if(px>0&&pz>0){if(px<pz){p.x+=(Math.sign(p.x)||1)*(px+.01);p.vx=0;}else{p.z+=(Math.sign(p.z-mid)||-1)*(pz+.01);p.vz=0;}}}
  let floor=match.groundAt(p.x,p.z)?.y??-Infinity;
  if(Math.abs(p.x)<STACK_ZONE.halfWidth&&p.z>=STACK_ZONE.front&&p.z<=STACK_ZONE.back&&old>=floor+STACK_ZONE.height-.12)floor+=STACK_ZONE.height;
  for(const other of match.blocks)if(other!==p&&other.heldBy===null&&old>=other.y+BLOCK_HEIGHT-.1&&Math.abs(p.x-other.x)<BLOCK_SIZE*.88&&Math.abs(p.z-other.z)<BLOCK_SIZE*.88)floor=Math.max(floor,other.y+BLOCK_HEIGHT);
  if(p.y<=floor&&old>=floor-.12){if(p.vy< -3){p.settled=.35;match.emit('blockLand',{blockId:p.id,x:p.x,y:floor,z:p.z});}p.y=floor;p.vy=0;}
  if(p.y< -9){Object.assign(p,{x:p.home.x,z:p.home.z,y:(match.groundAt(p.home.x,p.home.z)?.y??8)+.5,vx:0,vy:0,vz:0});}
 }
 // Side contacts do not disturb blocks that have already stacked vertically.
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
 solidBox(b,old,{x:0,z:(STACK_ZONE.front+STACK_ZONE.back)/2,hx:STACK_ZONE.halfWidth,hz:(STACK_ZONE.back-STACK_ZONE.front)/2,bottom:ground,top:ground+STACK_ZONE.height},radius);
 for(const p of match.blocks){if(p.heldBy!==null)continue;const vx=b.vx,vz=b.vz;if(solidBox(b,old,{x:p.x,z:p.z,hx:BLOCK_SIZE/2,hz:BLOCK_SIZE/2,bottom:p.y,top:p.y+BLOCK_HEIGHT},radius)){p.vx=clamp(p.vx+vx*.025,-.5,.5);p.vz=clamp(p.vz+vz*.025,-.5,.5);}}
}
export function toyBotInput(match,b){
 if(b.z<77||b.z>108)return null;
 const lane=b.lane<0?-4:4,base=match.blocks.find(p=>p.id===(lane<0?2:3));
 const built=match.blocks.some(p=>p!==base&&p.heldBy===null&&Math.hypot(p.x-base.x,p.z-base.z)<1.15&&p.y>8.8);
 if(!b.buildDone&&b.id%10===1&&!built&&(b.z<90||b.carryId!==null)){
  let block=match.blocks[b.buildBlock];if(!block||block.heldBy!==null&&block.heldBy!==b.id){block=match.blocks.find(p=>p.id>=4&&p.heldBy===null&&(p.reservedBy===null||p.reservedBy===b.id));b.buildBlock=block?.id;}
  if(block){block.reservedBy=b.id;if(b.carryId===null){const dx=block.x-b.x,dz=block.z-b.z,d=Math.hypot(dx,dz);if(d<1.9){b.grabHeld=false;grabBlock(match,b,true);}return {x:dx/Math.max(1,d),z:dz/Math.max(1,d)};}
   const goalZ=base.z-1.55,staging=base.x+Math.sign(lane)*3.2,targetX=b.z<goalZ-.13?staging:base.x,dx=targetX-b.x,dz=goalZ-b.z,d=Math.hypot(dx,dz);if(d<.25&&targetX===base.x){b.angle=0;placeHeldBlock(match,b);grabBlock(match,b,false);b.buildDone=true;}return {x:dx/Math.max(1,d),z:b.z<goalZ-.13&&Math.abs(staging-b.x)>.6?0:dz/Math.max(1,d)};
  }
 }
 if(b.carryId!==null){grabBlock(match,b,false);b.buildDone=true;}
 const useSteps=built&&b.bravery>.35,targetX=useSteps?lane:(b.lane<0?-11:11);
 if(useSteps&&b.grounded&&b.z>87&&b.z<95)match.jump(b);
 return {x:clamp((targetX-b.x)*.9,-.95,.95),z:Math.abs(targetX-b.x)>2?.65:1};
}
