import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/simulation.mjs';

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
test('a complete 60-bean show produces 40, 20, then one winner',()=>{
  const m=new Match({seed:123});assert.equal(m.beans.length,60);assert.equal(m.participants.length,60);
  runRound(m,true);assert.equal(m.qualified.length,40);assert.equal(new Set(m.qualified).size,40);
  assert.ok(m.beans.filter(b=>b.z>=164).length>=30,'bots physically cross the finish line instead of relying on timeout qualification');
  m.next();assert.equal(m.participants.length,40);runRound(m,true);assert.equal(m.qualified.length,20);
  m.next();assert.equal(m.participants.length,20);runRound(m,true);assert.equal(m.qualified.length,1);assert.equal(m.qualified[0],m.winner);
});
test('an idle player can be eliminated and the show still continues',()=>{
  const m=new Match({seed:77});runRound(m);assert.equal(m.player.qualified,false);assert.equal(m.player.alive,false);
  m.next();assert.equal(m.survivors.includes(0),false);runRound(m);assert.equal(m.qualified.length,20);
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
  const m=new Match({seed:1});m.survivors=m.survivors.slice(0,20);m.beginRound(2);m.phase='playing';
  const p=m.player;const tile=m.tiles.find(t=>t.q===0&&t.r===0&&t.layer===0);p.x=tile.x;p.z=tile.z;p.y=tile.y;
  m.update(1/60);assert.ok(Number.isFinite(tile.life));
  for(let i=0;i<65;i++)m.update(1/60);assert.equal(tile.active,false);
  assert.ok(m.tiles.some(t=>t.active&&t.life===Infinity));
});
test('jumping clears a race gap with shared gravity and speed',()=>{
  const m=new Match({seed:5});m.phase='playing';const p=m.player;p.x=8;p.z=32.8;p.vz=6.7;
  m.update(1/60,{jump:true,z:1});for(let i=0;i<55;i++)m.update(1/60,{z:1});
  assert.ok(p.z>37.5);assert.equal(p.grounded,true);assert.equal(p.falls,0);
});
