import test from 'node:test';
import assert from 'node:assert/strict';
import {Match, trackHeight} from '../src/simulation.mjs';
import {WHEEL, SEESAW, advanceRides, newRideState, rideFloor} from '../src/ride-rules.mjs';

function race(x, z, y) {
  const match = new Match({seed:63});
  match.survivors = [0];
  match.phase = 'playing';
  Object.assign(match.player, {x,z,y,grounded:true});
  return match;
}

test('a grounded bean rides the wheel, keeps its radius, and detaches at takeoff', () => {
  const match = race(WHEEL.x + 2, WHEEL.z, WHEEL.y);
  const b = match.player;
  for (let i=0; i<60; i++) match.update(1/60);
  assert.ok(Math.abs(b.x - WHEEL.x - 2 * Math.cos(WHEEL.speed)) < 1e-7);
  assert.ok(Math.abs(b.z - WHEEL.z + 2 * Math.sin(WHEEL.speed)) < 1e-7);
  match.update(1/60, {jump:true});
  const x = b.x, z = b.z;
  for (let i=0; i<10; i++) match.update(1/60);
  assert.ok(b.y > WHEEL.y + .5);
  assert.equal(b.x,x);
  assert.equal(b.z,z);
});

test('seesaw lowers the loaded end, supports both feet, and recenters after unloading', () => {
  const state = newRideState();
  const riders = [-3, 3, 4].map(dx=>({x:SEESAW.x+dx,z:SEESAW.z,y:SEESAW.y,grounded:true}));
  for (let i=0;i<90;i++) advanceRides(state,riders,1/60);
  assert.ok(state.tilt < -.07 && state.tilt >= -SEESAW.maxTilt);
  assert.ok(riders[0].y>SEESAW.y && riders[1].y<SEESAW.y);
  for(const b of riders) assert.ok(Math.abs(rideFloor(state,b.x,b.z,b.y).y-b.y)<1e-8);
  for (let i=0;i<150;i++) advanceRides(state,[],1/60);
  assert.ok(Math.abs(state.tilt)<.001);
});

for (const ride of [WHEEL,SEESAW]) {
  test(`a runner must clear the lip, can land, and can run off the ${ride===WHEEL?'wheel':'seesaw'}`, () => {
    const start = ride.z - (ride.radius ?? ride.halfDepth) - .8;
    const match = race(ride.x, start, trackHeight(start));
    const b = match.player;
    for(let i=0;i<25;i++) match.update(1/60,{z:1});
    assert.ok(b.z < ride.z - (ride.radius ?? ride.halfDepth));
    assert.ok(b.y < ride.y-.5);
    match.update(1/60,{jump:true,z:1});
    let landed = false;
    for(let i=0;i<110;i++) {
      match.update(1/60,{z:1});
      if (b.grounded && Math.abs(b.y-ride.y)<.02 && Math.abs(b.z-ride.z)<2) landed = true;
    }
    assert.ok(landed);
    assert.ok(b.z>ride.z+(ride.radius??ride.halfDepth));
  });
}
