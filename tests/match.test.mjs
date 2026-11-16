import test from 'node:test';
import assert from 'node:assert/strict';
import { Match,ROUND_INFO,RACE_FINISH,trackHeight,BEAN_RADIUS,BEAN_SCALE,PROFILE,SPIN,SWEEPERS,BUMPERS,spinSectorState } from '../src/simulation.mjs';
import {collapsePose,tumblePose} from '../src/motion.mjs';
import {cameraRelativeInput,mouseOrbit,orbitPosition,edgeOrbit} from '../src/controls.mjs';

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
  m.update(1/60,{dive:true,z:1});assert.ok(p.vz>8);assert.ok(p.cooldown>1);
  const cooldown=p.cooldown;m.update(1/60,{dive:true,z:1});assert.ok(p.cooldown<cooldown);
  p.y=-10;p.checkpoint=40;m.update(1/60);assert.equal(p.z,40);assert.equal(p.falls,1);
});
test('final tiles disappear only after being stepped on or layer timeout',()=>{
  const m=new Match({seed:1});m.survivors=m.survivors.slice(0,15);m.beginRound(2);m.phase='playing';
  const p=m.player;const tile=m.tiles.find(t=>t.q===0&&t.r===0&&t.layer===0);p.x=tile.x;p.z=tile.z;p.y=tile.y;
  m.update(1/60);assert.ok(Number.isFinite(tile.life));
  for(let i=0;i<65;i++)m.update(1/60);assert.equal(tile.active,false);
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
 b.x=-7;b.z=94;b.y=trackHeight(94);b.vx=b.vy=0;b.stun=0;
 for(let i=0;i<45;i++)m.update(1/60,{z:1});assert.ok(b.y<trackHeight(94));assert.ok(Math.abs(b.y-trackHeight(b.z))<.001);
});
test('launch pads and elevated checkpoints preserve vertical position',()=>{
 const m=new Match({seed:11});m.phase='playing';const b=m.player;b.x=6;b.z=123;b.y=trackHeight(123);m.update(1/60);assert.ok(b.vy>=15);assert.equal(b.grounded,false);
 b.y=-12;b.checkpoint=79;m.update(1/60);assert.equal(b.y,trackHeight(79)+2);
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
 m.time=9.5;assert.equal(spinSectorState(m.time,sector).warning,true);assert.ok(m.floorAt(Math.cos(angle)*8,Math.sin(angle)*8));
 m.time=11.01;assert.equal(spinSectorState(m.time,sector).active,false);assert.equal(m.floorAt(Math.cos(angle)*8,Math.sin(angle)*8),null);
 m.time=50;assert.equal(m.floorAt(Math.cos(angle)*4,Math.sin(angle)*4),null,'dropped slices do not suddenly reappear');
 for(const seed of [12,40,77,123,777]){const show=new Match({seed});show.survivors=show.survivors.slice(0,30);show.beginRound(1);runRound(show);assert.equal(show.qualified.length,15);assert.ok(show.time>12&&show.time<35,'survival creates a quick, playable elimination round');}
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
 m.knock(b,0,1);assert.equal(b.reactionKind,'hit');assert.ok(b.reaction>1);assert.ok(b.vz>0);
 const halfway=tumblePose(.6,1.2,'hit',1),ending=tumblePose(.00001,1.2,'hit',1);assert.ok(Math.abs(halfway.pitch)>Math.PI);assert.ok(Math.abs(Math.sin(ending.pitch))<.001);assert.equal(tumblePose(0,1.2).flail,0);
 for(let i=0;i<100;i++)m.update(1/60,{z:1});assert.equal(b.reaction,0);assert.equal(b.stun,0);assert.ok(b.vz>6);
 m.dive(b,0,1);assert.equal(b.reactionKind,'dive');assert.ok(b.reaction>1);
});
test('the summit drops onto a lower landing deck without checkpoint teleportation',()=>{
 assert.ok(RACE_FINISH>270);assert.equal(trackHeight(211),23);assert.equal(trackHeight(224),10);
 const m=new Match({seed:5});m.survivors=[0];m.phase='playing';const b=m.player;b.x=-11;b.z=216.6;b.y=23;b.vz=6.7;m.update(1/60,{z:1,jump:true});
 for(let i=0;i<135;i++)m.update(1/60,{z:1});assert.ok(b.z>222);assert.equal(b.falls,0);assert.equal(b.y,10);assert.equal(b.grounded,true);assert.equal(b.checkpoint,224);
});
