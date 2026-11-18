import test from 'node:test';
import assert from 'node:assert/strict';
import { Match,ROUND_INFO,RACE_FINISH,trackHeight,BEAN_RADIUS,BEAN_SCALE,PROFILE,SPIN,SWEEPERS,BUMPERS,LAUNCHERS,spinSectorState } from '../src/simulation.mjs';
import {grabBlock,updateBlocks,BLOCK_HEIGHT,DOOR_ROWS,collideRaceToys,pushCandidate,STACK_ZONE,BLOCK_SIZE,BLOCK_DOCK} from '../src/race-toys.mjs';
import {popBumperState,POP_BUMPERS,HEX_LIFE,hexDeadline,carouselAngle} from '../src/round-rules.mjs';
import {collapsePose,tumblePose} from '../src/motion.mjs';
import {cameraRelativeInput,mouseOrbit,orbitPosition,edgeOrbit} from '../src/controls.mjs';
import {tryMantle,updateMantle,MANTLE_DURATION} from '../src/mantle.mjs';
import {courseShot} from '../src/course-shots.mjs';
import {CROSSING} from '../src/ride-rules.mjs';

function runRound(m,autoplay=false){
  m.start();
  for(let frame=0;frame<60*155&&m.phase!=='results';frame++){
    const movement=autoplay&&m.player.alive?m.botInput(m.player,1/60):{};
    m.update(1/60,movement);
    for(const b of m.participants)assert.ok(Number.isFinite(b.x+b.y+b.z),`bean ${b.id} has finite physics`);
    m.events=[];
  }
  assert.equal(m.phase,'results','round finishes within its time limit');
}
test('a complete 60-bean show produces 30, 15, then one winner',()=>{
  const m=new Match({seed:123});assert.equal(m.beans.length,60);assert.equal(m.participants.length,60);
  runRound(m,true);assert.equal(m.qualified.length,30);assert.equal(new Set(m.qualified).size,30);
  assert.ok(m.beans.filter(b=>b.z>=RACE_FINISH).length>=30,'bots physically cross the finish line instead of relying on timeout qualification');
  m.next();assert.equal(m.participants.length,30);runRound(m,true);assert.equal(m.qualified.length,15);
  m.next();assert.equal(m.participants.length,15);runRound(m,true);assert.equal(m.qualified.length,1);assert.equal(m.qualified[0],m.winner);
});
test('an idle player can be eliminated and the show still continues',()=>{
  const m=new Match({seed:77});runRound(m);assert.equal(m.player.qualified,false);assert.equal(m.player.alive,false);
  m.next();assert.equal(m.survivors.includes(0),false);runRound(m);assert.equal(m.qualified.length,15);
  m.next();runRound(m);assert.ok(Number.isInteger(m.winner));assert.notEqual(m.winner,0);
});
test('jump and dive have physics, cooldowns, and checkpoint recovery',()=>{
  const m=new Match({seed:9});m.phase='playing';const p=m.player;p.x=9;p.z=5;
  m.update(1/60,{jump:true});assert.ok(p.vy>0);assert.equal(p.grounded,false);
  m.update(1/60,{dive:true,z:1});assert.ok(p.vz>8);assert.ok(p.cooldown>=.9);
  const cooldown=p.cooldown;m.update(1/60,{dive:true,z:1});assert.ok(p.cooldown<cooldown);
  p.y=-10;p.checkpoint=40;m.update(1/60);assert.equal(p.z,40);assert.equal(p.falls,1);
});
test('final tiles disappear only after being stepped on or layer timeout',()=>{
  const m=new Match({seed:1});m.survivors=m.survivors.slice(0,15);m.beginRound(2);m.phase='playing';
  const p=m.player;const tile=m.tiles.find(t=>t.q===0&&t.r===0&&t.layer===0);p.x=tile.x;p.z=tile.z;p.y=tile.y;
  m.update(1/60);assert.ok(Number.isFinite(tile.life));
  for(let i=0;i<Math.ceil(HEX_LIFE[tile.kind]*60)+2;i++)m.update(1/60);assert.equal(tile.active,false);
  assert.ok(m.tiles.some(t=>t.active&&t.life===Infinity));
});
test('jumping clears a race gap with shared gravity and speed',()=>{
  const m=new Match({seed:5});m.phase='playing';const p=m.player;p.x=8;p.z=32.8;p.y=trackHeight(p.z);p.vz=6.7;
  m.update(1/60,{jump:true,z:1});for(let i=0;i<55;i++)m.update(1/60,{z:1});
  assert.ok(p.z>37.5);assert.equal(p.grounded,true);assert.equal(p.falls,0);
});
test('a grounded bean climbs and descends ramps without sinking or jumping',()=>{
 const m=new Match({seed:10});m.survivors=[0];m.phase='playing';const b=m.player;b.x=7;b.z=9;b.y=trackHeight(9);
 for(let i=0;i<90;i++)m.update(1/60,{z:1});assert.ok(b.y>2);assert.ok(Math.abs(b.y-trackHeight(b.z))<.001);assert.equal(b.grounded,true);
 b.x=-11;b.z=61;b.y=trackHeight(61);b.vx=b.vy=b.vz=0;b.stun=0;
 for(let i=0;i<45;i++)m.update(1/60,{z:-1});assert.ok(b.y<trackHeight(61));assert.ok(Math.abs(b.y-trackHeight(b.z))<.001);
});
test('launch pads and elevated checkpoints preserve vertical position',()=>{
 const m=new Match({seed:11});m.phase='playing';const b=m.player;b.x=LAUNCHERS[0].x;b.z=LAUNCHERS[0].z;b.y=trackHeight(b.z);m.update(1/60);assert.ok(b.vy>=15);assert.equal(b.grounded,false);
 b.y=-12;b.checkpoint=92;m.update(1/60);assert.equal(b.y,trackHeight(92)+2);
});
test('camera orbit supports full rotations and camera-relative directions',()=>{
 for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*4]){const target={x:0,y:0,z:0};const camera=orbitPosition(target,yaw,.4,10),forward=cameraRelativeInput(0,1,yaw),right=cameraRelativeInput(1,0,yaw);assert.ok(camera.x*forward.x+camera.z*forward.z<0);assert.ok(Math.abs(right.x*forward.x+right.z*forward.z)<1e-10);}
 assert.ok(orbitPosition({x:0,y:0,z:0},0,1,10).y>orbitPosition({x:0,y:0,z:0},0,0,10).y+5);
 assert.equal(edgeOrbit(500,1000),0);assert.ok(edgeOrbit(1000,1000)*4>Math.PI*2);assert.ok(edgeOrbit(0,1000)<0);
});
test('mouse right turns the view right, while mouse down looks downward',()=>{
 const moved=mouseOrbit(0,.3,100,100);assert.ok(moved.yaw>0);assert.ok(moved.pitch>.3);
 const view=cameraRelativeInput(0,1,moved.yaw),right=cameraRelativeInput(1,0,0);
 assert.ok(view.x*right.x+view.z*right.z>0,'new view turns toward previous screen-right');
 assert.ok(orbitPosition({x:0,y:0,z:0},0,moved.pitch,10).y>orbitPosition({x:0,y:0,z:0},0,.3,10).y);
});
test('forward movement and idle dives follow the camera at every heading',()=>{
 for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const m=new Match({seed:33});m.survivors=[0];m.phase='playing';const b=m.player;b.x=0;b.z=0;
  const move=cameraRelativeInput(0,1,yaw);
  for(let i=0;i<30;i++)m.update(1/60,move);
  assert.ok(b.x*move.x+b.z*move.z>1,'W moves in the camera-forward direction');
  assert.ok(Math.sin(b.angle)*move.x+Math.cos(b.angle)*move.z>.99,'bean faces movement automatically');
  const newYaw=yaw+Math.PI/2;const newView=cameraRelativeInput(0,1,newYaw);
  m.update(1/60,{dive:true,cameraHeading:-newYaw});
  assert.ok(b.vx*newView.x+b.vz*newView.z>9,'idle click dives into the current view');
 }
});
test('qualification caps also apply when all three rounds reach their time limits',()=>{
 assert.deepEqual(ROUND_INFO.map(r=>[r.count,r.target]),[[60,30],[30,15],[15,1]]);
 const m=new Match({seed:48});m.phase='playing';m.time=119.999;
 m.beans.forEach((b,i)=>b.progress=i);m.update(1/60);assert.equal(m.qualified.length,30);assert.equal(m.phase,'results');
 m.next();assert.equal(m.participants.length,30);m.phase='playing';m.time=99.999;m.update(1/60);assert.equal(m.qualified.length,15);
 m.next();assert.equal(m.participants.length,15);m.phase='playing';m.time=149.999;m.update(1/60);assert.equal(m.qualified.length,1);assert.equal(m.winner,m.qualified[0]);
});
test('smaller beans have matching physical spacing on wider platforms',()=>{
 assert.ok(PROFILE.every(p=>p[4]>=26));assert.equal(BEAN_SCALE,.68);
 const m=new Match({seed:33});m.survivors=[0,1];m.phase='playing';const a=m.player,b=m.beans[1];a.x=0;a.z=0;b.x=.8;b.z=0;b.think=10;b.target={x:.8,z:0};b.stun=10;
 m.update(1/60);assert.equal(a.x,0,'beans with more than two collision radii do not push one another');assert.ok(BEAN_RADIUS*2<.8);
});
test('survival starts on an evenly spaced safe ring with no intersecting center hill',()=>{
 const m=new Match({seed:12});m.survivors=m.survivors.slice(0,30);m.beginRound(1);
 for(const b of m.participants){assert.ok(Math.abs(Math.hypot(b.x,b.z)-SPIN.spawnRadius)<1e-8);assert.equal(m.floorAt(b.x,b.z).y,b.y);for(const other of m.participants)if(other.id!==b.id)assert.ok(Math.hypot(b.x-other.x,b.z-other.z)>1.5);}
 for(const radius of [0,2,5,9,13])assert.equal(m.floorAt(radius,0).y,0);
 m.start();for(let i=0;i<210;i++)m.update(1/60);assert.equal(m.active.length,30,'countdown does not drop any spawns through the map');
});
test('rotating race obstacles stay on flat platforms and clear other obstacles',()=>{
 for(const s of SWEEPERS){const p=PROFILE.find(p=>s.z>=p[0]&&s.z<=p[1]),r=s.length/2;assert.equal(p[2],p[3]);assert.ok(s.z-r>=p[0]&&s.z+r<=p[1]);assert.ok(Math.abs(s.x)+r<p[4]/2);for(const b of BUMPERS)assert.ok(Math.hypot(b.x-s.x,b.z-s.z)>r+b.r);}
 for(let i=0;i<SWEEPERS.length;i++)for(let j=i+1;j<SWEEPERS.length;j++)assert.ok(Math.hypot(SWEEPERS[i].x-SWEEPERS[j].x,SWEEPERS[i].z-SWEEPERS[j].z)>(SWEEPERS[i].length+SWEEPERS[j].length)/2);
});
test('competitive bots finish naturally across multiple seeds without faster running than the player',()=>{
 for(const seed of [14,203,2026]){const m=new Match({seed});assert.ok(m.beans.every(b=>b.speed<=6.7));runRound(m);assert.equal(m.qualified.length,30);assert.ok(m.beans.filter(b=>b.z>=RACE_FINISH).length>=30);assert.ok(m.time<110,'the qualifying field races rather than waiting for a timeout');}
});
test('solid sweeper hubs keep beans outside the visible post',()=>{
 const m=new Match({seed:19});m.survivors=[0];m.phase='playing';const s=SWEEPERS[0],b=m.player;b.x=s.x;b.z=s.z;b.y=trackHeight(s.z);m.update(1/60);assert.ok(Math.hypot(b.x-s.x,b.z-s.z)>=.85+BEAN_RADIUS-.001);
});
test('survival warns before permanent floor drops and resolves without a timeout',()=>{
 const sector=2,angle=(sector+.5)*Math.PI/6,m=new Match({seed:40});m.survivors=m.survivors.slice(0,30);m.beginRound(1);
 m.time=12.5;assert.equal(spinSectorState(m.time,sector).warning,true);assert.ok(m.floorAt(Math.cos(angle)*8,Math.sin(angle)*8));
 m.time=14.01;assert.equal(spinSectorState(m.time,sector).active,false);assert.equal(m.floorAt(Math.cos(angle)*8,Math.sin(angle)*8),null);
 m.time=50;assert.equal(m.floorAt(Math.cos(angle)*4,Math.sin(angle)*4),null,'dropped slices do not suddenly reappear');
 for(const seed of [12,40,77,123,777]){const show=new Match({seed});show.survivors=show.survivors.slice(0,30);show.beginRound(1);runRound(show);assert.equal(show.qualified.length,15);assert.ok(show.time>12&&show.time<50,'survival creates a quick, playable elimination round');}
});
test('collapse warnings preserve the platform, then debris falls continuously and fades',()=>{
 const resting=collapsePose(Infinity),warning=collapsePose(.3),release=collapsePose(0),falling=collapsePose(-.2),gone=collapsePose(-1.2);
 assert.equal(resting.y,0);assert.equal(warning.opacity,1);assert.equal(warning.visible,true);assert.ok(Math.abs(warning.y)<.08);assert.ok(Math.abs(release.y-collapsePose(.0001).y)<.02);assert.ok(falling.y<release.y);assert.equal(falling.visible,true);assert.equal(gone.visible,false);
});
test('hard landings produce a small physical rebound with an audible bounce event',()=>{
 const m=new Match({seed:5});m.survivors=[0];m.phase='playing';const b=m.player;b.x=0;b.z=5;b.y=.06;b.vy=-13;b.grounded=false;m.update(1/60);assert.ok(b.vy>0&&b.vy<=2.5);assert.equal(b.grounded,false);assert.ok(m.events.some(e=>e.type==='bounce'&&e.id===0));
});

test('finalists launch from individual pads above untouched upper honeycombs',()=>{
 const m=new Match({seed:28});m.survivors=m.survivors.slice(0,15);m.beginRound(2);
 assert.equal(m.startPads.length,15);assert.equal(new Set(m.startPads.map(p=>`${p.x},${p.z}`)).size,15);
 for(const b of m.participants){assert.equal(b.y,13);assert.equal(m.floorAt(b.x,b.z,b.y).y,13);assert.equal(m.floorAt(b.x,b.z,8).y,8);for(const o of m.participants)if(o.id!==b.id)assert.ok(Math.hypot(o.x-b.x,o.z-b.z)>2.8);}
 assert.ok(m.tiles.every(t=>t.life===Infinity));m.start();for(let i=0;i<215;i++)m.update(1/60);
 assert.equal(m.phase,'playing');assert.ok(m.startPads.every(p=>!p.active));assert.ok(m.participants.every(b=>b.y>12&&!b.grounded));assert.ok(m.tiles.every(t=>t.life===Infinity));
});
test('hit and dive reactions roll fully, recover upright, and release movement',()=>{
 const m=new Match({seed:44});m.survivors=[0];m.phase='playing';const b=m.player;b.x=9;b.z=2;
 m.knock(b,0,1);assert.equal(b.reactionKind,'hit');assert.ok(b.reaction>.5&&b.reaction<.85);assert.ok(b.vz>0);
 const halfway=tumblePose(.6,1.2,'hit',1),ending=tumblePose(.00001,1.2,'hit',1);assert.ok(Math.abs(halfway.pitch)>Math.PI);assert.ok(Math.abs(Math.sin(ending.pitch))<.001);assert.equal(tumblePose(0,1.2).flail,0);
 for(let i=0;i<100;i++)m.update(1/60,{z:1});assert.equal(b.reaction,0);assert.equal(b.stun,0);assert.ok(b.vz>6);
 m.dive(b,0,1);assert.equal(b.reactionKind,'dive');assert.ok(b.reaction>.5&&b.reaction<.85);
});
test('the summit drops onto a lower landing deck without checkpoint teleportation',()=>{
 assert.ok(RACE_FINISH>=205&&RACE_FINISH<=215);assert.equal(trackHeight(171),20);assert.equal(trackHeight(186),7);
 const m=new Match({seed:5});m.survivors=[0];m.phase='playing';const b=m.player;b.x=-11;b.z=178.6;b.y=20;b.vz=6.7;m.update(1/60,{z:1,jump:true});
 for(let i=0;i<135;i++)m.update(1/60,{z:1});assert.ok(b.z>184);assert.equal(b.falls,0);assert.equal(b.y,7);assert.equal(b.grounded,true);assert.equal(b.checkpoint,186);
});


test('dives cannot tunnel into rising ramps at their start, middle, or joints',()=>{
 for(const dt of [1/30,1/60,1/120])for(const ramp of PROFILE.filter(p=>p[3]>p[2]))for(const offset of [-.04,.15,(ramp[1]-ramp[0])*.5]){
  const m=new Match({seed:6});m.survivors=[0];m.phase='playing';const b=m.player;b.x=11;b.z=ramp[0]+offset;b.y=trackHeight(b.z);b.vx=b.vy=0;m.dive(b,0,1);
  for(let i=0;i<Math.ceil(.9/dt);i++){m.update(dt,{z:1});const floor=m.groundAt(b.x,b.z);if(floor)assert.ok(b.y>=floor.y-.001,`dive sank on ramp ${ramp[0]} at dt ${dt}: ${b.y} < ${floor.y}`);}
  assert.equal(b.falls,0);
 }
});

test('bean contacts exchange momentum symmetrically and recover quickly',()=>{
 const m=new Match({seed:8});m.survivors=[0,1];const [a,b]=m.participants;Object.assign(a,{x:-.3,z:0,y:0,vx:6,vz:0});Object.assign(b,{x:.3,z:0,y:0,vx:-6,vz:0});
 m.resolveBeanContacts([a,b]);assert.ok(a.vx<6&&b.vx> -6);assert.ok(Math.abs(a.vx+b.vx)<1e-8);assert.ok(a.stun<=.18&&b.stun<=.18);assert.ok(a.reaction<=.65&&b.reaction<=.65);assert.ok(a.vy>0&&b.vy>0);assert.ok(Math.abs(a.x-b.x)>BEAN_RADIUS*2-.01);
 const reaction=a.reaction;m.resolveBeanContacts([a,b]);assert.equal(a.reaction,reaction,'resting contacts do not restart tumbles');
 m.survivors=[0];m.phase='playing';a.x=10;a.z=2;for(let i=0;i<45;i++)m.update(1/60,{z:1});assert.equal(a.stun,0);assert.equal(a.reaction,0);assert.ok(a.vz>4,'steering returns before the visual reaction ends');
});

test('door rows always provide breakable routes and solid doors stay solid',()=>{
 const m=new Match({seed:12});m.survivors=[0];m.phase='playing';const b=m.player;
 for(const z of DOOR_ROWS)assert.equal(m.doors.filter(d=>d.z===z&&d.breakable).length,2);
 for(const breakable of [false,true]){const d=m.doors.find(d=>d.breakable===breakable);Object.assign(b,{x:d.x,z:d.z-.2,y:d.y,vz:7,vx:0});collideRaceToys(m,b,{x:d.x,z:d.z-1,y:d.y},BEAN_RADIUS);assert.equal(d.revealed,true);assert.equal(d.broken,breakable);if(!breakable)assert.ok(b.z<=d.z-.6);}
});








test('the player starts at the back with fifty rivals in front',()=>{
 const m=new Match({seed:9});assert.equal(m.player.z,Math.min(...m.participants.map(b=>b.z)));assert.equal(m.participants.filter(b=>b.z>m.player.z).length,50);
 assert.equal(new Set(m.participants.map(b=>`${b.x}:${b.z}`)).size,60);
});









test('all course fly-throughs end exactly at the starting follow camera',()=>{
 const finish=[1,5,-20,1,1,-10];for(let round=0;round<3;round++){for(let i=0;i<=100;i++)assert.ok(courseShot(round,i/100,finish).every(Number.isFinite));assert.deepEqual(courseShot(round,1,finish),finish);}
});


test('four large blocks stay grounded, push by contact, and dock stably at the wall',()=>{
 for(const dt of [1/30,1/60,1/120]){
  const m=new Match({seed:20});m.survivors=[0];m.phase='playing';assert.equal(m.blocks.length,4);const b=m.player,p=m.blocks[1];Object.assign(b,{x:p.x,z:p.z-BLOCK_SIZE/2-.4,y:8,angle:0});
  assert.equal(pushCandidate(m,b),p);grabBlock(m,b,true);assert.equal(b.carryId,null);assert.equal(p.heldBy,null);
  for(let i=0;i<7/dt;i++){m.update(dt,{z:1,grab:true});assert.equal(p.y,8);assert.ok(b.y>=8);assert.ok(p.z<=BLOCK_DOCK);}
  assert.ok(p.docked);assert.equal(p.z,BLOCK_DOCK);const z=p.z;for(let i=0;i<60;i++)m.update(dt,{z:1});assert.equal(p.z,z);assert.equal(p.heldBy,null);
 }
});

test('a standing bean rides a moving block without clipping through its top',()=>{
 const m=new Match({seed:4});m.survivors=[0];m.phase='playing';const p=m.blocks[0],b=m.player;Object.assign(b,{x:p.x,z:p.z,y:p.y+BLOCK_HEIGHT,grounded:true});const start=b.z;
 for(let i=0;i<90;i++){p.push=3;p.pushTTL=.12;m.update(1/60);assert.equal(b.y,p.y+BLOCK_HEIGHT);assert.equal(b.grounded,true);assert.ok(Math.abs(b.z-p.z)<.001);}
 assert.ok(b.z>start+3);
});

test('crowd correction cannot shove a bean inside a block or through the wall',()=>{
 const m=new Match({seed:4});m.survivors=[0,1];m.phase='playing';const [a,b]=m.participants,p=m.blocks[0];
 Object.assign(a,{x:p.x,z:p.z-BLOCK_SIZE/2-BEAN_RADIUS,y:8,vx:0,vz:0});Object.assign(b,{x:a.x,z:a.z-.15,y:8,vx:0,vz:0});m.botInput=()=>({x:0,z:1});m.update(1/60);assert.ok(a.z<=p.z-BLOCK_SIZE/2-BEAN_RADIUS+.01);assert.ok(a.y>=8);
});

test('bots use both rides, push real blocks to the wall and climb them to finish',()=>{
 for(const seed of [12,40,777]){
  const m=new Match({seed}),discs=[new Set(),new Set()],seesaw=new Set();
  let docks=0;
  m.start();
  for(let i=0;i<60*80&&m.phase!=='results';i++){
   m.update(1/60);
   for(const b of m.beans){
    if(!b.grounded || b.z<=CROSSING.takeoff || b.z>=CROSSING.landing)continue;
    const floor=m.floorAt(b.x,b.z,b.y);
    if(floor?.kind==='spinner')discs[floor.lane].add(b.id);
    if(floor?.kind==='seesaw')seesaw.add(b.id);
   }
   docks+=m.events.filter(e=>e.type==='blockDock').length;m.events=[];
  }
  assert.ok(discs.every(lane=>lane.size>=8));
  assert.ok(docks>=1);assert.equal(m.qualified.length,30);assert.ok(m.time<80);
  assert.ok(m.qualified.every(id=>m.beans[id].z>=RACE_FINISH && seesaw.has(id) && discs.some(lane=>lane.has(id))));
 }
});

test('the wall blocks every lane until a push block provides a climbing step',()=>{
 for(const x of [-14.3,-11,0,11,14.3]){const m=new Match({seed:1});m.survivors=[0];m.phase='playing';m.blocks=[];const b=m.player;Object.assign(b,{x,z:STACK_ZONE.front-2,y:8,angle:0});
  for(let i=0;i<180;i++)m.update(1/60,{z:1,jump:i%50===0,dive:i%50===20});assert.ok(b.z<STACK_ZONE.front);assert.equal(b.falls,0);
 }
 const m=new Match({seed:1});m.survivors=[0];m.phase='playing';const b=m.player,p=m.blocks[1];p.z=BLOCK_DOCK;p.docked=true;Object.assign(b,{x:p.x,z:p.z-BLOCK_SIZE/2-.5,y:8,angle:0});let mantles=0,reached=false;
 for(let i=0;i<230;i++){m.update(1/60,{z:1,jump:b.grounded});mantles+=m.events.filter(e=>e.type==='mantle').length;reached ||= b.z>STACK_ZONE.front&&b.y>=12.35;m.events=[];}
 assert.ok(mantles>=1);assert.ok(reached);assert.ok(b.z>STACK_ZONE.back);assert.equal(b.falls,0);
});

test('mantling follows moving support and finishes promptly',()=>{
 const m=new Match({seed:1}),b=m.player,p=m.blocks[0];m.survivors=[0];Object.assign(b,{x:p.x,z:p.z-BLOCK_SIZE/2-.35,y:p.y+BLOCK_HEIGHT-.7,vy:0,grounded:false});assert.ok(tryMantle(m,b,{x:0,z:1}));
 for(let i=0;i<Math.ceil(MANTLE_DURATION*60)+1;i++){p.push=3;p.pushTTL=.12;updateBlocks(m,1/60);updateMantle(m,b,1/60);}assert.equal(b.mantle,null);assert.equal(b.grounded,true);assert.equal(b.y,8+BLOCK_HEIGHT);assert.ok(b.z>p.home.z-BLOCK_SIZE/2);
});

test('pop-up bumpers warn before rising and use the same physical collision shape',()=>{
 for(const p of POP_BUMPERS){const start=6+p.id*1.7;assert.equal(popBumperState(start+.5,p.id).warning,true);assert.equal(popBumperState(start+.5,p.id).rise,0);assert.equal(popBumperState(start+5,p.id).active,false);
  let peak=0;for(let t=0;t<25;t+=.05){const state=popBumperState(t,p.id),a=carouselAngle(t);peak=Math.max(peak,state.rise);if(Math.abs(-Math.sin(a)*p.x+Math.cos(a)*p.z)<1.25)assert.equal(state.rise,0,'marshmallows retract beneath the sweeper');}assert.ok(peak>.95);
 }
 const m=new Match({seed:12});m.survivors=m.survivors.slice(0,30);m.beginRound(1);m.phase='playing';m.time=8;const b=m.player;Object.assign(b,{x:-4.1,z:-5,y:0,grounded:true});m.update(1/60);assert.ok(b.impactCooldown>0);assert.ok(b.vy>0);
});

test('honeycomb variants change footing and outer rings expire before the center',()=>{
 const m=new Match({seed:12});m.survivors=[0,1];m.beginRound(2);m.startPads.forEach(p=>p.active=false);m.phase='playing';
 assert.equal(new Set(m.tiles.map(t=>t.kind)).size,4);
 for(const kind of ['brittle','cushion','spring']){const t=m.tiles.find(t=>t.kind===kind&&t.layer===0),b=m.player;Object.assign(b,{x:t.x,z:t.z,y:t.y+.03,vy:-2,vx:0,vz:0,grounded:false,bounceCooldown:0});m.update(1/60);assert.equal(t.life,HEX_LIFE[kind]);if(kind==='spring')assert.ok(b.vy>8);}
 const outer=m.tiles.find(t=>t.layer===0&&t.q===8),center=m.tiles.find(t=>t.layer===0&&t.q===0&&t.r===0);assert.ok(hexDeadline(outer)<hexDeadline(center));
});
