import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,trackHeight} from '../src/simulation.mjs';

test('independent runners spread onto distinct routes from the same clear-track position',()=>{
 const positions=[];
 for(let id=1;id<=24;id++){
  const m=new Match({seed:2026});m.survivors=[id];m.phase='playing';const b=m.beans[id];
  Object.assign(b,{x:0,z:145,y:trackHeight(145),startDelay:0});
  for(let i=0;i<90;i++)m.update(1/60);
  positions.push(b.x);assert.ok(b.z>150,'route variation still makes forward progress');assert.ok(Math.abs(b.x)<12,'passing stays within the course');
 }
 assert.ok(new Set(positions.map(x=>Math.round(x))).size>=6,'runners do not converge onto one fixed lane');
 assert.ok(Math.min(...positions)<-2&&Math.max(...positions)>2,'both sides of the track are used');
});

test('a runner anticipates a stopped bean and starts passing before contact',()=>{
 const m=new Match({seed:203});m.survivors=[1,2];m.phase='playing';const b=m.beans[1],leader=m.beans[2];
 Object.assign(b,{x:0,z:145,y:trackHeight(145),startDelay:0,think:10,target:{x:0,z:220}});
 Object.assign(leader,{x:0,z:148,y:trackHeight(148),startDelay:10,stun:10});
 for(let i=0;i<24;i++)m.update(1/60);
 assert.ok(Math.abs(b.x)>.15,'bean steers out of the queue before overlap');
 assert.ok(leader.z-b.z>.8,'the pass begins before a collision');
 assert.equal(b.bodyCooldown,0,'anticipation does not require collision knockback');
});

test('varied decisions remain reproducible for a seed and input sequence',()=>{
 const first=new Match({seed:508}),second=new Match({seed:508});first.phase=second.phase='playing';
 for(let frame=0;frame<600;frame++){
  const input={z:frame%120<90?1:0,x:frame%240<120?.15:-.15,jump:frame%83===0};
  first.update(1/60,input);second.update(1/60,input);first.events=[];second.events=[];
 }
 const positions=m=>m.beans.map(b=>[b.x,b.y,b.z,b.vx,b.vy,b.vz,b.falls,b.qualified]);
 assert.deepEqual(positions(first),positions(second));
});
