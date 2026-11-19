import {CROSSING,newRideState,rideFloor,advanceRides,crossingInput,collideRideEdge,hitSpinner} from './ride-rules.mjs';
import {POP_BUMPERS,popBumperState,hexKind,HEX_LIFE,hexDeadline,carouselAngle} from './round-rules.mjs';
import {makeRaceToys,toyFloor,grabBlock,updateBlocks,collideRaceToys,toyBotInput} from './race-toys.mjs';
import {tryMantle,updateMantle} from './mantle.mjs';
import {botStyle} from './bot-style.mjs';
// Deterministic, renderer-independent game rules. All contestants use the same physics.
export const PRESETS = [
  {name:'Bubblegum', color:'#f85ca8', accent:'#ffd657'},
  {name:'Ocean', color:'#36cddd', accent:'#2969ed'},
  {name:'Citrus', color:'#ffc648', accent:'#ff7655'},
  {name:'Galaxy', color:'#9b78f9', accent:'#ffb5e7'},
  {name:'Mint chip', color:'#72dcb1', accent:'#287a79'},
  {name:'Hot coral', color:'#ff795f', accent:'#fee6ab'},
  {name:'Lemon pop',color:'#e9f54f',accent:'#6d57ed'},
  {name:'Blueberry',color:'#5265f3',accent:'#a3f5ec'},
  {name:'Cherry soda',color:'#ef3964',accent:'#ffb7d9'},
  {name:'Moonlight',color:'#2c335e',accent:'#f5d35d'},
  {name:'Marshmallow',color:'#fff2df',accent:'#bd89ed'},
  {name:'Tangerine',color:'#ff9236',accent:'#40d6b7'},
  {name:'Soda pop',color:'#36a9f5',accent:'#ff7dbb'},
  {name:'Pistachio',color:'#a8d86c',accent:'#fff0ac'},
  {name:'Lavender jam',color:'#b995ec',accent:'#f9cd67'},
  {name:'Cocoa swirl',color:'#9e695b',accent:'#ffe1bb'},
];
export const PATTERNS=['solid','stripes','spots','split','chevron','checker','stars','confetti','gradient','hearts','lightning','sprinkles','belly'];
export const HATS=['none','cap','beanie','crown','propeller','party','headphones','bucket','bow','bunny','aviator'];
export const BEAN_SCALE=.68,BEAN_RADIUS=.39,BEAN_HEIGHT=1.4;
export const ROUND_INFO = [
  {name:'Jellybean Junction', type:'RACE', subtitle:'A candy-carnival dash through three sweet zones.', instruction:'Race to the finish! The first 30 beans qualify. Falls send you to a checkpoint.', goal:'FIRST 30 QUALIFY', count:60, target:30, limit:120},
  {name:'Lollipop Loop', type:'SURVIVAL', subtitle:'A turbo carousel with a disappearing dance floor.', instruction:'Jump the pink beam, stay below the mint beam. Flashing slices drop for good as the sweepers speed up. Last 15 qualify.', goal:'LAST 15 QUALIFY', count:30, target:15, limit:65},
  {name:'Honeycomb Heights', type:'FINAL', subtitle:'Three honeycomb terraces. One golden crown.', instruction:'Keep moving! Tiles crumble beneath your feet. Fall through three layers. The last bean standing wins.', goal:'LAST BEAN WINS', count:15, target:1, limit:150},
];
export const RACE_FINISH=212;
export const RACE_CHECKPOINTS=[40,62.5,92,116,165,186,208];
export const GAPS=[[34,37.5],[CROSSING.takeoff,CROSSING.landing],[180,184]];
export const TRACKS=[[-15,34],[37.5,CROSSING.takeoff],[CROSSING.landing,180],[184,224]];
// Collision and visible ramp geometry share this profile.
export const PROFILE=[[-15,8,0,0,30],[8,23,0,4,30],[23,34,4,4,30],[37.5,52,4,4,30],[52,63,4,8,28],[63,CROSSING.takeoff,8,8,28],[CROSSING.landing,137,8,8,30],[137,163,8,20,28],[163,180,20,20,30],[184,197,7,7,30],[197,207,7,11,28],[207,224,11,11,30]];
export function trackHeight(z){const s=PROFILE.find(p=>z>=p[0]&&z<=p[1]);if(s)return s[2]+(s[3]-s[2])*(z-s[0])/(s[1]-s[0]);return PROFILE.findLast(p=>z>p[1])?.[3]??0;}
export const LAUNCHERS=[{x:-8,z:121,r:1.65},{x:8,z:121,r:1.65}];
export const PENDULUMS=[{z:130,phase:0}];
export function pendulumX(time,phase){return Math.sin(time*1.65+phase)*8;}
export const SWEEPERS=[{x:-6,z:3,length:7,speed:1.9},{x:6,z:3,length:7,speed:-1.9},{x:-7,z:28,length:9.6,speed:1.7},{x:7,z:28,length:9.6,speed:-1.7},{x:0,z:171,length:12,speed:-1.5}];
export const BUMPERS=[{x:-7,z:134,r:1.45},{x:7,z:134,r:1.45},{x:-7,z:190,r:1.5},{x:7,z:190,r:1.5}];
export const SPIN={low:.65,high:2.35,hubRadius:1.1,spawnRadius:9.6};
export const SPIN_DROP_ORDER=[2,8,5,11,0,6,3,9,1,7,4,10];
export function spinSectorState(time,sector){const dropAt=14+SPIN_DROP_ORDER.indexOf(sector)*4.5;return {dropAt,life:time<dropAt-1.8?Infinity:dropAt-time,active:time<dropAt,warning:time>=dropAt-1.8&&time<dropAt};}
export const spinAngle=carouselAngle;
export function rng(seed=42){return ()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const NAMES=['Wobbles','Peachy','Noodle','Bloop','Jelly','Pickle','Mochi','Sprout','Pudding','Bubbles','Dumpling','Wiggles','Goober','Tater','Biscuit','Zippy','Pebble','Mango','Pip','Boba','Nugget','Pogo','Doodle','Squish','Miso','Waffles','Tofu','Poppy','Gizmo','Kiwi'];

export class Match {
  constructor({seed=Date.now(),look={...PRESETS[0],pattern:'solid'},name='You'}={}){
    this.random=rng(seed); this.seed=seed; this.round=0; this.phase='intro'; this.events=[];
    this.beans=Array.from({length:60},(_,i)=>({
      id:i,name:i===0?name:`${NAMES[i%NAMES.length]} ${Math.floor(i/30)+1}`,
      look:i===0?{hat:'none',...look}:{...PRESETS[Math.floor(this.random()*PRESETS.length)],pattern:PATTERNS[Math.floor(this.random()*PATTERNS.length)],hat:HATS[Math.floor(this.random()*HATS.length)]},
      skill:0.74+this.random()*0.24,speed:6.05+this.random()*.65,bravery:this.random(),lane:(this.random()-.5)*18,orbitDirection:this.random()<.5?-1:1,alive:true,qualified:false,
      x:0,y:0,z:0,vx:0,vy:0,vz:0,angle:0,grounded:true,checkpoint:0,cooldown:0,dive:0,stun:0,grabbed:0,
      style:botStyle(rng((seed^Math.imul(i+1,0x9e3779b1))>>>0)),target:null,think:0,step:0,progress:0,falls:0,eliminatedAt:0,
    }));
    this.survivors=this.beans.map(b=>b.id); this.beginRound(0);
  }
  get player(){return this.beans[0];}
  get participants(){return this.survivors.map(i=>this.beans[i]);}
  get active(){return this.participants.filter(b=>b.alive&&!b.qualified);}
  emit(type,data={}){this.events.push({type,...data});}
  beginRound(index){
    this.rides=newRideState();
    this.round=index;this.time=0;this.countdown=3.5;this.phase='intro';this.qualified=[];this.eliminated=[];this.winner=null;this.tiles=[];this.startPads=[];this.blocks=[];this.doors=[];this.events=[];
    const ids=this.survivors;
    ids.forEach((id,i)=>{
      const b=this.beans[id]; const angle=i/ids.length*Math.PI*2;const radius=index===1?SPIN.spawnRadius:3+(i%3)*3.2;
      const slot=i===0?54:i===54?0:i;
      Object.assign(b,{x:index===0?((slot%10)-4.5)*2.35:Math.sin(angle)*radius,z:index===0?-(Math.floor(slot/10))*2.1:Math.cos(angle)*radius,y:index===2?8:0,vx:0,vy:0,vz:0,angle:index===1?angle+Math.PI:0,grounded:true,alive:true,qualified:false,checkpoint:0,cooldown:0,dive:0,stun:0,grabbed:0,grabCooldown:0,bounceCooldown:0,target:null,think:0,hesitate:0,voiceStep:0,progress:0,falls:0,eliminatedAt:0});
    });
    if(index===2){
      const radius=1.32;
      for(let layer=0;layer<3;layer++)for(let q=-8;q<=8;q++)for(let r=-8;r<=8;r++){
        if(Math.abs(q+r)>8)continue;
        this.tiles.push({id:this.tiles.length,q,r,x:Math.sqrt(3)*radius*(q+r/2),z:1.5*radius*r,y:8-layer*4,layer,kind:hexKind(q,r,layer),life:Infinity,active:true});
      }
      // Each finalist gets a separate floating pad directly above a fresh top tile.
      const available=this.tiles.filter(t=>t.layer===0&&Math.hypot(t.x,t.z)>8&&Math.hypot(t.x,t.z)<15);
      ids.forEach((id,i)=>{const angle=i/ids.length*Math.PI*2,x=Math.sin(angle)*12,z=Math.cos(angle)*12;available.sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));const choice=available.findIndex(t=>this.startPads.every(p=>Math.hypot(p.x-t.x,p.z-t.z)>3.2));const tile=available.splice(choice<0?0:choice,1)[0];this.startPads.push({id,x:tile.x,z:tile.z,y:13,active:true});Object.assign(this.beans[id],{x:tile.x,z:tile.z,y:13,angle:angle+Math.PI});});
    }
    for(const b of this.participants)Object.assign(b,{pushLane:null,pushing:0,reaction:0,reactionDuration:0,reactionKind:'',rollSign:1,carryId:null,grabHeld:false,heldBean:null,pickupCooldown:0,buildDone:false,buildBlock:null,buildBase:null,climbBase:null,mantle:null,mantleCooldown:0,bodyCooldown:0,impactCooldown:0,bump:0});
    for(const b of this.participants)Object.assign(b,{startDelay:b.style.startDelay,steerX:0,chosenDoor:null,crossingRoute:null,roamUntil:0,holdUntil:0,orbitRadius:5+b.bravery*4});
    if(index===0)Object.assign(this,makeRaceToys(this.random,trackHeight));
  }
  start(){if(this.phase==='intro')this.phase='countdown';}
  next(){if(this.phase!=='results'||this.round===2)return;this.survivors=[...this.qualified];this.beginRound(this.round+1);}
  groundAt(x,z){
    for(const [start,end,low,high,width] of PROFILE)if(z>=start&&z<=end&&Math.abs(x)<=width/2)return {y:low+(high-low)*(z-start)/(end-start)};
    return null;
  }
  floorAt(x,z,oldY=100){
    if(this.round===0){const ground=this.groundAt(x,z),toy=toyFloor(this,x,z,oldY);const ride=rideFloor(this.rides,x,z,oldY);if(ride&&(!ground||ride.y>ground.y))return ride;return toy&&(!ground||toy.y>ground.y)?toy:ground;}
    if(this.round===1){
      const radius=this.spinRadius();
      if(Math.hypot(x,z)>radius)return null;
      const sector=Math.floor(((Math.atan2(z,x)+Math.PI*2)%(Math.PI*2))/(Math.PI/6));
      if(!spinSectorState(this.time,sector).active&&Math.hypot(x,z)>3)return null;
      return {y:0};
    }
    for(const pad of this.startPads)if(pad.active&&pad.y<=oldY+.15&&Math.hypot(x-pad.x,z-pad.z)<1.05)return pad;
    // A planted foot can overlap a live tile even when its center crosses the rim.
    const radius=1.32,halfWidth=Math.sqrt(3)*radius/2,footInset=.12;
    let best=null;
    for(const t of this.tiles){
      if(!t.active||t.y>oldY+0.15)continue;
      const dx=Math.abs(x-t.x),dz=Math.abs(z-t.z);
      if(dx<=halfWidth+footInset&&dz<=radius+footInset&&Math.sqrt(3)*dz+dx<=2*(halfWidth+footInset)&&(!best||t.y>best.y))best=t;
    }
    return best;
  }
  spinRadius(){return Math.max(6,14-Math.max(0,this.time-14)*.14);}
  spinMissingSector(){return this.time<14?-1:SPIN_DROP_ORDER[Math.min(11,Math.floor((this.time-14)/4.5))];}
  jump(b){if(b.grounded&&b.stun<=0){b.vy=8.1;b.grounded=false;this.emit('jump',{id:b.id});}}
  dive(b,dx,dz){
    if(b.cooldown>0||b.stun>0)return;
    const len=Math.hypot(dx,dz)||1;b.vx=dx/len*11;b.vz=dz/len*11;b.vy=Math.max(b.vy,b.grounded?4:1.5);b.grounded=false;b.dive=0.34;b.cooldown=1.0;this.react(b,'dive',.72);this.emit('dive',{id:b.id});
  }
  react(b,kind,duration,sign=1){if(kind==='hit'&&b.reaction>.35)return;b.reaction=duration;b.reactionDuration=duration;b.reactionKind=kind;b.rollSign=sign;}
  knock(b,x,z,strength=9){if(b.impactCooldown>0)return;b.impactCooldown=.52;b.vx=x*strength;b.vz=z*strength;b.vy=4.6;b.grounded=false;b.stun=0.3;this.react(b,'hit',.76,Math.sin(b.angle)*x+Math.cos(b.angle)*z>=0?1:-1);this.emit('bonk',{id:b.id});}
  eliminate(b){if(!b.alive||b.qualified)return;b.alive=false;b.eliminatedAt=this.time;this.eliminated.push(b.id);this.emit('eliminated',{id:b.id});}
  qualify(b){if(b.qualified||!b.alive)return;b.qualified=true;this.qualified.push(b.id);this.emit('qualified',{id:b.id,place:this.qualified.length});}
  endRound(){
    if(this.phase!=='playing')return;
    if(this.round===0){for(const b of this.active)this.eliminate(b);}
    else if(this.round===1){for(const b of this.active)this.qualify(b);}
    else {this.winner=this.active[0]?.id??this.eliminated.at(-1);if(this.winner!==undefined){const b=this.beans[this.winner];b.alive=true;this.qualify(b);}}
    this.phase='results';this.emit('roundEnd',{round:this.round});
  }
  botInput(b,dt,crowd=this.active){
    b.think-=dt;b.hesitate=Math.max(0,(b.hesitate||0)-dt);
    const style=b.style,lookAhead=.18+style.reaction*.35;
    if(b.startDelay>0){b.startDelay-=dt;return {x:0,z:0};}
    const beamDistance=(s,time,x,z)=>{const a=time*s.speed;return {across:Math.abs((x-s.x)*-Math.sin(a)+(z-s.z)*Math.cos(a)),along:Math.abs((x-s.x)*Math.cos(a)+(z-s.z)*Math.sin(a))};};
    if(this.round===0){
      const crossingMove=crossingInput(this,b,crowd);if(crossingMove)return crossingMove;
      const toyMove=toyBotInput(this,b,crowd);if(toyMove)return toyMove;
      if(b.think<=0){
        b.think=style.reaction*(.85+this.random()*.3);
        let best=b.x,bestScore=-Infinity;
        const preferred=clamp(b.lane+Math.sin(this.time*style.drift+style.phase)*1.6,-11,11);
        const options=[preferred,preferred-3,preferred+3,b.x,b.x-style.spacing*1.5,b.x+style.spacing*1.5,b.target?.x??preferred];
        for(const option of options){const lane=clamp(option,-11.5,11.5);
          let score=-Math.abs(lane-b.x)*.045-Math.abs(lane-preferred)*.24-Math.abs(lane-(b.target?.x??b.x))*.035+this.random()*.22;
          for(const o of BUMPERS)if(o.z>b.z-1&&o.z-b.z<10)score-=Math.max(0,3.1-Math.abs(o.x-lane))*3;
          for(const p of PENDULUMS)if(p.z>b.z&&p.z-b.z<9)score-=Math.max(0,2.6-Math.abs(pendulumX(this.time+(p.z-b.z)/b.speed,p.phase)-lane))*2;
          for(const o of crowd)if(o!==b&&o.z>b.z-.4&&o.z-b.z<6)score-=Math.max(0,style.spacing-Math.abs(o.x+o.vx*.25-lane))*(1.7-b.bravery*.5);
          if(score>bestScore){bestScore=score;best=lane;}
        }
        const nextDoor=this.doors.find(d=>d.z>b.z-.5&&d.z-b.z<14);
        if(nextDoor){
          const choices=this.doors.filter(d=>d.row===nextDoor.row&&(d.broken||!d.revealed));
          const scoreDoor=d=>Math.abs(d.x-b.x)*.2+Math.abs(d.x-b.lane)*.065+(d.broken?-1.8:0)+(d.id===b.chosenDoor?-.65:0)+crowd.filter(o=>o!==b&&o.z<d.z+1&&o.z>b.z-2&&Math.abs(o.x-d.x)<2.6).length*(.3+style.patience*.2);
          choices.sort((a,c)=>scoreDoor(a)-scoreDoor(c));if(choices[0]){b.chosenDoor=choices[0].id;best=clamp(choices[0].x+style.doorOffset,-12.3,12.3);}
        }else b.chosenDoor=null;
        b.target={x:best,z:RACE_FINISH+10};
        if(!nextDoor&&GAPS.every(([a,end])=>b.z>end+1||a-b.z>8)&&this.random()<.025*style.patience)b.hesitate=.15+this.random()*.22;
      }
      let steering=clamp((b.target.x-b.x)*.55,-.8,.8),pace=style.pace;
      // Anticipate a slower runner and pass on a consistent side before contact.
      const passingRoom=!this.doors.some(d=>Math.abs(d.z-b.z)<5)&&GAPS.every(([a,end])=>b.z>end+1||a-b.z>6);
      if(passingRoom)for(const o of crowd){const dz=o.z-b.z,dx=o.x-b.x;if(o===b||dz<.3||dz>4.5||Math.abs(dx)>style.spacing||Math.abs(o.y-b.y)>1.5||o.vz>b.speed-.1)continue;
        const side=Math.abs(b.x)>10?-Math.sign(b.x):Math.abs(dx)>.3?-Math.sign(dx):style.side;
        steering+=side*.48*(1-dz/5)*(1-Math.abs(dx)/style.spacing);if(dz<1.6)pace=Math.min(pace,.82);
      }
      b.steerX+=(clamp(steering,-.9,.9)-b.steerX)*(1-Math.exp(-dt*7));
      const move={x:b.steerX,z:b.hesitate>0?.4:pace};
      const gap=GAPS.find(([start])=>start>b.z&&start-b.z<1.45);
      const hazard=SWEEPERS.some(s=>{const d=beamDistance(s,this.time+lookAhead,b.x+b.vx*lookAhead,b.z+b.vz*lookAhead);return d.across<.9&&d.along<s.length/2&&Math.abs(trackHeight(s.z)-b.y)<.2;});
      if(b.grounded&&b.stun<=0&&(gap||hazard)&&this.random()<b.skill)this.jump(b);
      if(GAPS.some(([a,end])=>b.z>a-.1&&b.z<end)&&!b.grounded&&b.y>trackHeight(b.z)+.65&&b.cooldown<=0)this.dive(b,move.x*.2,1);
      const clear=SWEEPERS.every(s=>Math.abs(s.z-b.z)>7)&&BUMPERS.every(o=>dist(o,b)>6)&&GAPS.every(([a,end])=>b.z>end+1||a-b.z>10);
      if(b.grounded&&clear&&b.cooldown<=0&&b.bravery>.6&&this.random()<.004)this.dive(b,move.x*.2,1);
      return move;
    }
    if(this.round===1){
      const angle=Math.atan2(b.x,b.z);
      if(this.time>=b.roamUntil){b.roamUntil=this.time+2.5+this.random()*3;const choice=this.random();if(choice<.22)b.orbitDirection*=-1;b.orbitRadius=clamp(4+b.bravery*4+(this.random()-.5)*3,3.2,10);if(choice>.68)b.holdUntil=this.time+.25+style.patience*.5;}
      const safeRadius=Math.min(this.spinRadius()-1.8,b.orbitRadius);
      if(b.think<=0||!b.target||!this.floorAt(b.target.x,b.target.z)){
        b.think=style.reaction;let best=null,score=-Infinity;
        for(const turn of [.25,.65,-.35,-.8,1.1]){const a=angle+turn*b.orbitDirection*(.85+style.patience*.3),r=Math.max(2.5,safeRadius+Math.sin(style.phase+turn)*.6),x=Math.sin(a)*r,z=Math.cos(a)*r;if(!this.floorAt(x,z))continue;
          const nextSector=Math.floor(((Math.atan2(z,x)+Math.PI*2)%(Math.PI*2))/(Math.PI/6));const dangerous=!spinSectorState(this.time+1.7,nextSector).active;
          const occupied=crowd.filter(o=>o!==b&&Math.hypot(o.x-x,o.z-z)<2).length;
          const popRisk=POP_BUMPERS.some(p=>Math.hypot(x-p.x,z-p.z)<2.4&&(popBumperState(this.time+lookAhead,p.id).active||popBumperState(this.time,p.id).warning));
          const value=-(popRisk?4:0)-Math.abs(turn)*.4-occupied*style.spacing*.5-(dangerous?10:0)+this.random()*.5;if(value>score){score=value;best={x,z};}}
        b.target=best??{x:Math.sin(angle+Math.PI/2)*3,z:Math.cos(angle+Math.PI/2)*3};
      }
      const future=spinAngle(this.time+lookAhead),px=b.x+b.vx*lookAhead,pz=b.z+b.vz*lookAhead;
      const low=Math.min(...[0,.12,lookAhead].map(ahead=>{const a=spinAngle(this.time+ahead);return Math.abs(-Math.sin(a)*(b.x+b.vx*ahead)+Math.cos(a)*(b.z+b.vz*ahead));})),high=Math.abs(-Math.sin(-future*.72+1)*px+Math.cos(-future*.72+1)*pz);
      if(b.grounded&&low<1.15&&high>1.7&&this.random()<b.skill)this.jump(b);
      if(Math.hypot(b.x,b.z)>this.spinRadius()-1)b.target={x:b.x*.75,z:b.z*.75};
      const sector=Math.floor(((Math.atan2(b.z,b.x)+Math.PI*2)%(Math.PI*2))/(Math.PI/6));
      if(this.time<b.holdUntil&&low>1.8&&this.floorAt(b.x,b.z)&&spinSectorState(this.time+1,sector).active&&Math.hypot(b.x,b.z)<this.spinRadius()-2)return {x:0,z:0};
    }else if(b.think<=0||!b.target?.active||dist(b,b.target)<.5){
      const floor=this.floorAt(b.x,b.z,b.y+.2),layer=floor?.layer??clamp(Math.round((8-b.y)/4),0,2);
      const neighbors=this.tiles.filter(t=>t.active&&t.layer===layer),candidates=neighbors.filter(t=>dist(b,t)<3.8&&dist(b,t)>.6);
      let best=null,score=-Infinity;
      for(const t of candidates){const occupied=crowd.filter(o=>o!==b&&dist(o,t)<1.4).length,exits=neighbors.filter(n=>n!==t&&n.life===Infinity&&dist(n,t)<2.6).length;
        const forward=(t.x-b.x)*Math.sin(b.angle)+(t.z-b.z)*Math.cos(b.angle);
        const side=(t.x-b.x)*Math.cos(b.angle)-(t.z-b.z)*Math.sin(b.angle);
        const value=(t.life===Infinity?5:t.life)+exits*(.45+style.patience*.4)-occupied*style.spacing*1.3-dist(b,t)*.28+forward*(.1+b.bravery*.2)+side*style.side*.12+this.random()*.65;
        if(value>score){score=value;best=t;}}
      b.target=best??{x:b.x*.8,z:b.z*.8};b.think=style.reaction*.7;
      if(b.grounded&&floor?.life<.35&&best&&dist(b,best)>1.7&&this.random()<b.skill)this.jump(b);
    }
    const dx=(b.target?.x??b.x)+(this.round===2?style.tileX:0)-b.x,dz=(b.target?.z??b.z)+(this.round===2?style.tileZ:0)-b.z,len=Math.hypot(dx,dz);
    return len>.35?{x:dx/len,z:dz/len}:{x:0,z:0};
  }
  resolveBeanContacts(participants){
    for(let pass=0;pass<2;pass++)for(let i=0;i<participants.length;i++)for(let j=i+1;j<participants.length;j++){
      const a=participants[i],b=participants[j];if(!a.alive||!b.alive||a.qualified||b.qualified||a.mantle||b.mantle||Math.abs(a.y-b.y)>BEAN_HEIGHT*.8)continue;
      let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>=BEAN_RADIUS*2)continue;if(d<.0001){dx=1;dz=0;d=1e-4;}
      const nx=dx/(d<.001?1:d),nz=dz/(d<.001?1:d),separate=Math.max(0,BEAN_RADIUS*2-d-.003)*.5;a.x-=nx*separate;a.z-=nz*separate;b.x+=nx*separate;b.z+=nz*separate;
      const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(closing<=0||pass>0)continue;
      const impulse=Math.min(5,closing*.65);a.vx-=nx*impulse;a.vz-=nz*impulse;b.vx+=nx*impulse;b.vz+=nz*impulse;
      if(closing>.7){a.bump=b.bump=.2;}
      if(closing>3.2&&a.bodyCooldown<=0&&b.bodyCooldown<=0){const tumble=closing>7||a.dive>0||b.dive>0;for(const bean of [a,b]){bean.bodyCooldown=.65;bean.stun=Math.max(bean.stun,tumble?.18:.09);if(bean.grounded){bean.vy=tumble?2.2:1.3;bean.grounded=false;}this.react(bean,tumble?'hit':'bump',tumble?.62:.38,bean===a?-1:1);this.emit('bodyBump',{id:bean.id,force:closing});}}
    }
  }
  update(dt,input={}){
    dt=Math.min(dt,1/30);
    if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='playing';if(this.round===2){for(const pad of this.startPads)pad.active=false;for(const b of this.participants){b.vy=3.2;b.grounded=false;this.emit('jump',{id:b.id});}}this.emit('go');}return;}
    if(this.phase!=='playing')return;
    this.time+=dt;
    if(this.round===2)for(const tile of this.tiles){if(Number.isFinite(tile.life)){tile.life-=dt;if(tile.life<=0)tile.active=false;}if(this.time>hexDeadline(tile)&&tile.life===Infinity){tile.warningDuration=2.4;tile.life=tile.warningDuration;}}
    if(this.round===0)updateBlocks(this,dt);
    const participants=this.active;
    if(this.round===0)advanceRides(this.rides,participants,dt);
    for(const b of participants){
      b.mantleCooldown=Math.max(0,b.mantleCooldown-dt);b.pickupCooldown=Math.max(0,b.pickupCooldown-dt);
      if(updateMantle(this,b,dt))continue;
      b.pushing=Math.max(0,b.pushing-dt);b.reaction=Math.max(0,(b.reaction||0)-dt);b.bodyCooldown=Math.max(0,b.bodyCooldown-dt);b.impactCooldown=Math.max(0,b.impactCooldown-dt);b.bump=Math.max(0,b.bump-dt);
      b.cooldown=Math.max(0,b.cooldown-dt);b.dive=Math.max(0,b.dive-dt);b.stun=Math.max(0,b.stun-dt);b.grabbed=Math.max(0,b.grabbed-dt);b.grabCooldown=Math.max(0,b.grabCooldown-dt);b.bounceCooldown=Math.max(0,(b.bounceCooldown||0)-dt);
      const move=b.id===0?{x:input.x||0,z:input.z||0}:this.botInput(b,dt,participants);
      if(b.id===0){if(Number.isFinite(input.heading)&&b.stun<=0&&b.dive<=0)b.angle=input.heading;if(!Number.isFinite(input.heading)&&Math.hypot(move.x,move.z)>.1)b.angle=Math.atan2(move.x,move.z);if(input.jump)this.jump(b);if(input.dive){if(Math.hypot(move.x,move.z)<.1&&Number.isFinite(input.cameraHeading))b.angle=input.cameraHeading;this.dive(b,Math.sin(b.angle),Math.cos(b.angle));}
        const usingBlock=this.round===0&&grabBlock(this,b,!!input.grab);
        let held=b.heldBean===null?null:this.beans[b.heldBean];
        if(!input.grab||usingBlock||b.stun>0||b.dive>0||!held?.alive||held.qualified||dist(b,held)>1.5||Math.abs(b.y-held.y)>=BEAN_HEIGHT)held=null;
        if(!held&&input.grab&&!usingBlock&&b.stun<=0&&b.dive<=0&&b.grabCooldown<=0){
          held=participants.find(o=>o!==b&&o.alive&&!o.qualified&&dist(b,o)<1.25&&Math.abs(b.y-o.y)<BEAN_HEIGHT);
        }
        b.heldBean=held?.id??null;
        if(held){b.grabbed=held.grabbed=.06;b.grabCooldown=.22;}
      }
      let len=Math.hypot(move.x,move.z);if(len>1){move.x/=len;move.z/=len;len=1;}
      const speed=(b.id===0?6.7:b.speed)*(this.round===2?0.65:1)*(b.grabbed>0?0.32:1);
      if(b.stun<=0&&b.dive<=0){const blend=Math.min(1,dt*(b.grounded?12:6));b.vx+=(move.x*speed-b.vx)*blend;b.vz+=(move.z*speed-b.vz)*blend;}
      if(len>0.1&&!(b.id===0&&Number.isFinite(input.heading)))b.angle=Math.atan2(move.x,move.z);
      b.pushIntent=move.z;
      const old={x:b.x,y:b.y,z:b.z},oldY=b.y,wasGrounded=b.grounded,impactSpeed=b.vy,previousFloor=this.floorAt(b.x,b.z,oldY);
      b.vy-=21*dt;
      if(this.round===2)b.vy=Math.max(b.vy,-9);
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.grounded=false;
      if(this.round===0){collideRaceToys(this,b,old,BEAN_RADIUS);collideRideEdge(this.rides,b,old,BEAN_RADIUS);}
      const floor=this.floorAt(b.x,b.z,Math.max(oldY,b.y));
      const travel=Math.hypot(b.x-old.x,b.z-old.z),rise=floor&&previousFloor?floor.y-previousFloor.y:Infinity;
      const connected=previousFloor&&Math.abs(rise)<=travel*.65+.06;
      // A rising ramp can meet an upward-moving dive. Test relative surface crossing,
      // rather than requiring downward world velocity or comparing with the old height.
      const slopeCross=connected&&oldY>=previousFloor.y-.08&&b.y<=floor.y&&b.vy<=rise/dt;
      const landing=floor&&((b.y<=floor.y&&b.vy<=0&&oldY>=floor.y-.15)||slopeCross||(wasGrounded&&connected&&b.vy<=0));
      if(landing){b.y=floor.y;b.vy=0;b.grounded=true;if(!wasGrounded&&impactSpeed< -2)this.emit('land',{id:b.id,force:-impactSpeed});if(this.round===2&&floor.life===Infinity){floor.warningDuration=HEX_LIFE[floor.kind]??1.05;floor.life=floor.warningDuration;this.emit('crumble',{id:b.id});}if(!wasGrounded&&impactSpeed< -11&&b.bounceCooldown<=0){b.vy=Math.min(2.5,-impactSpeed*.16);b.grounded=false;b.bounceCooldown=.45;this.emit('bounce',{id:b.id,force:-impactSpeed});}}
      if(this.round===2&&b.grounded&&floor?.kind==='spring'&&b.bounceCooldown<=0){b.vy=8.6;b.grounded=false;b.bounceCooldown=.85;this.emit('launch',{id:b.id});}
      if(tryMantle(this,b,move))continue;
      b.step+=Math.hypot(b.vx,b.vz)*dt;
      if(b.grounded&&b.step-(b.voiceStep||0)>3.8){b.voiceStep=b.step;this.emit('chatter',{id:b.id});}
      if(this.round===0){
        hitSpinner(this,b,BEAN_RADIUS);
        b.progress=Math.max(b.progress,b.z);
        const previousCheckpoint=b.checkpoint;
        if(b.grounded){const checkpoint=RACE_CHECKPOINTS.findLast(z=>b.z>z-.5);if(checkpoint)b.checkpoint=checkpoint;}
        if(b.checkpoint!==previousCheckpoint)this.emit('checkpoint',{id:b.id});
        if(b.y< -8){b.falls++;b.x=clamp(b.x,-7.5,7.5);b.z=b.checkpoint;b.y=trackHeight(b.z)+2;b.vx=b.vz=b.vy=0;b.stun=0.3;b.reaction=0;this.emit('respawn',{id:b.id});}
        for(const o of BUMPERS){const d=dist(b,o),base=trackHeight(o.z);if(d<o.r+BEAN_RADIUS&&b.y<base+2.2&&b.y>base-1){const nx=(b.x-o.x)/(d||1),nz=(b.z-o.z)/(d||1);b.x=o.x+nx*(o.r+BEAN_RADIUS+.02);b.z=o.z+nz*(o.r+BEAN_RADIUS+.02);this.knock(b,nx,nz,9);}}
        for(const s of SWEEPERS){const a=this.time*s.speed;const lx=Math.cos(a),lz=Math.sin(a);const dx=b.x-s.x,dz=b.z-s.z;const along=dx*lx+dz*lz;const perpendicular=dx*(-lz)+dz*lx;const base=trackHeight(s.z),radius=Math.hypot(dx,dz),clearance=.85+BEAN_RADIUS;if(radius<clearance&&b.y<base+1.25&&b.y+BEAN_HEIGHT>base){b.x=s.x+(radius>.001?dx/radius:1)*clearance;b.z=s.z+(radius>.001?dz/radius:0)*clearance;}if(Math.abs(along)<s.length/2&&Math.abs(perpendicular)<0.72&&b.y<base+0.85&&b.y>base-0.2)this.knock(b,-lz*Math.sign(along)*Math.sign(s.speed),lx*Math.sign(along)*Math.sign(s.speed),10);}
        for(const p of PENDULUMS){const dx=b.x-pendulumX(this.time,p.phase),dz=b.z-p.z,d=Math.hypot(dx,dz),base=trackHeight(p.z);if(d<1.9&&b.y>base-1&&b.y<base+2.8)this.knock(b,dx/(d||1),dz/(d||1),10);}
        if(b.grounded&&LAUNCHERS.some(p=>dist(p,b)<p.r)){b.vy=15;b.vz=Math.max(8,b.vz);b.grounded=false;b.dive=.25;this.emit('launch',{id:b.id});}
        if(b.z>=RACE_FINISH&&b.y>=trackHeight(RACE_FINISH)-.2&&this.qualified.length<ROUND_INFO[0].target)this.qualify(b);
      }else{
        if(this.round===1){
          const radius=Math.hypot(b.x,b.z);if(radius<SPIN.hubRadius+BEAN_RADIUS){const nx=radius>.01?b.x/radius:1,nz=radius>.01?b.z/radius:0;b.x=nx*(SPIN.hubRadius+BEAN_RADIUS);b.z=nz*(SPIN.hubRadius+BEAN_RADIUS);}
          for(const p of POP_BUMPERS){const state=popBumperState(this.time,p.id);if(!state.active||!this.floorAt(p.x,p.z))continue;const d=dist(b,p),r=.95*state.rise+BEAN_RADIUS;if(d<r&&b.y<1.7*state.rise&&b.y+BEAN_HEIGHT>0){const nx=(b.x-p.x)/(d||1),nz=(b.z-p.z)/(d||1);b.x=p.x+nx*r;b.z=p.z+nz*r;this.knock(b,nx,nz,7.5);}}
          const a=spinAngle(this.time);
          for(const [angle,direction,height] of [[a,1,SPIN.low],[-a*0.72+1,-1,SPIN.high]]){const lx=Math.cos(angle),lz=Math.sin(angle);const along=b.x*lx+b.z*lz,d=b.x*(-lz)+b.z*lx;if(Math.abs(along)<14&&Math.abs(d)<0.72&&b.y<height+.22&&b.y+BEAN_HEIGHT>height)this.knock(b,-lz*Math.sign(along)*direction,lx*Math.sign(along)*direction,Math.min(11,8+this.time*.065));}
        }
        if(b.y< -8){this.eliminate(b);if(this.active.length<=ROUND_INFO[this.round].target)break;}
      }
    }
    const contactOrigins=this.round===0?new Map(participants.map(b=>[b.id,{x:b.x,y:b.y,z:b.z}])):null;
    this.resolveBeanContacts(participants);
    if(contactOrigins)for(const b of participants)if(!b.mantle){const old=contactOrigins.get(b.id);collideRaceToys(this,b,old,BEAN_RADIUS);collideRideEdge(this.rides,b,old,BEAN_RADIUS);}
    // Contact correction must not push grounded feet below an uphill surface.
    for(const b of participants)if(b.grounded){const floor=this.floorAt(b.x,b.z,b.y+.08);if(floor&&Math.abs(floor.y-b.y)<.35)b.y=floor.y;else b.grounded=false;}
    if(this.round===0&&(this.qualified.length>=ROUND_INFO[0].target||this.time>=ROUND_INFO[0].limit)){
      if(this.qualified.length<ROUND_INFO[0].target){for(const b of this.active.sort((a,b)=>b.progress-a.progress)){if(this.qualified.length>=ROUND_INFO[0].target)break;this.qualify(b);}this.emit('timeout');}
      this.endRound();
    }else if(this.round>0&&this.active.length<=ROUND_INFO[this.round].target)this.endRound();
    else if(this.round===1&&this.time>=ROUND_INFO[1].limit){
      // Emergency tiebreak: longest survival, then proximity to the arena center.
      const sorted=this.active.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
      for(const b of sorted.slice(ROUND_INFO[1].target))this.eliminate(b);this.emit('timeout');this.endRound();
    }else if(this.round===2&&this.time>=ROUND_INFO[2].limit){
      const sorted=this.active.sort((a,b)=>b.y-a.y||Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
      for(const b of sorted.slice(1))this.eliminate(b);this.emit('timeout');this.endRound();
    }
  }
}
