// Positions identify the center of the upper riding surface.
export const CROSSING = Object.freeze({takeoff:66, landing:79, deckHeight:8});
export const WHEEL = Object.freeze({x:-7, z:72.5, y:8.28, radius:4.65, thickness:.58, speed:.68});
export const SEESAW = Object.freeze({x:6.5, z:72.5, y:8.32, halfWidth:5.2, halfDepth:4.4, thickness:.48, maxTilt:.145});

export function newRideState() {
  return {wheelAngle:0, tilt:0, tiltVelocity:0};
}

function seesawHeight(x, tilt) {
  return SEESAW.y + (x - SEESAW.x) * Math.tan(tilt);
}

export function rideFloor(state, x, z, ceiling) {
  if (Math.abs(z - WHEEL.z) > WHEEL.radius + .05) return null;
  if ((x - WHEEL.x) ** 2 + (z - WHEEL.z) ** 2 <= WHEEL.radius ** 2 && WHEEL.y <= ceiling + .05) {
    return {kind:'wheel', y:WHEEL.y};
  }
  if (Math.abs(z - SEESAW.z) <= SEESAW.halfDepth &&
      Math.abs(x - SEESAW.x) <= SEESAW.halfWidth * Math.cos(state.tilt)) {
    const y = seesawHeight(x, state.tilt);
    if (y <= ceiling + .05) return {kind:'seesaw', y};
  }
  return null;
}

export function advanceRides(state, beans, dt) {
  const spin = WHEEL.speed * dt, cos = Math.cos(spin), sin = Math.sin(spin);
  state.wheelAngle = (state.wheelAngle + spin) % (2 * Math.PI);
  const riders = [];
  let torque = 0;
  for (const b of beans) {
    if (!b.grounded || b.mantle || Math.abs(b.z - WHEEL.z) > WHEEL.radius) continue;
    const floor = rideFloor(state, b.x, b.z, b.y);
    if (!floor || Math.abs(b.y - floor.y) > .05) continue;
    if (floor.kind === 'wheel') {
      const dx = b.x - WHEEL.x, dz = b.z - WHEEL.z;
      b.x = WHEEL.x + dx * cos + dz * sin;
      b.z = WHEEL.z + dz * cos - dx * sin;
    } else {
      const localX = (b.x - SEESAW.x) / Math.cos(state.tilt);
      riders.push({bean:b, localX});
      torque -= localX / SEESAW.halfWidth;
    }
  }
  const target = SEESAW.maxTilt * Math.tanh(1.6 * torque);
  const acceleration = 28 * (target - state.tilt) - 8 * state.tiltVelocity;
  state.tiltVelocity += acceleration * dt;
  state.tilt = Math.max(-SEESAW.maxTilt, Math.min(SEESAW.maxTilt, state.tilt + state.tiltVelocity * dt));
  for (const {bean, localX} of riders) {
    bean.x = SEESAW.x + localX * Math.cos(state.tilt);
    bean.y = SEESAW.y + localX * Math.sin(state.tilt);
  }
}

// Reject side entry until the feet clear the lip. Descending riders already
// above the deck are left to the normal landing and bounce solver.
export function collideRideEdge(state, bean, old, radius) {
  if (Math.abs(bean.z - WHEEL.z) > WHEEL.radius + radius) return;
  const dx = bean.x - WHEEL.x, dz = bean.z - WHEEL.z, distance = Math.hypot(dx, dz);
  if (distance < WHEEL.radius + radius && Math.max(old.y,bean.y) < WHEEL.y - .045) {
    const factor = (WHEEL.radius + radius + .002) / (distance || 1);
    bean.x = WHEEL.x + dx * factor;
    bean.z = WHEEL.z + (distance ? dz * factor : -WHEEL.radius - radius);
  }
  const localX = bean.x - SEESAW.x, localZ = bean.z - SEESAW.z;
  const width = SEESAW.halfWidth * Math.cos(state.tilt);
  const overlapX = width + radius - Math.abs(localX);
  const overlapZ = SEESAW.halfDepth + radius - Math.abs(localZ);
  if (overlapX <= 0 || overlapZ <= 0) return;
  const contactX = SEESAW.x + Math.min(width, Math.max(-width, localX));
  if (Math.max(bean.y, old.y) >= seesawHeight(contactX, state.tilt) - .045) return;
  if (overlapX < overlapZ) bean.x += (Math.sign(localX) || 1) * (overlapX + .002);
  else bean.z += (Math.sign(localZ) || -1) * (overlapZ + .002);
}

// Commit past the last doors. A busier crossing costs a little extra travel,
// while a runner's own preferred side and approach angle still matter.
export function crossingInput(match, bean, crowd) {
  if (bean.z < 61.2 || bean.z > CROSSING.landing + .65) return null;
  if (!bean.crossingRoute) {
    let wheelCost = Math.abs(bean.x - WHEEL.x) * .35 - (bean.style.side < 0 ? 1.9 : 0);
    let seesawCost = Math.abs(bean.x - SEESAW.x) * .35 - (bean.style.side > 0 ? 1.9 : 0);
    for (const rival of crowd) {
      if (rival === bean || rival.z < 61.2 || rival.z >= CROSSING.landing) continue;
      if (rival.crossingRoute === 'wheel') wheelCost += .8;
      if (rival.crossingRoute === 'seesaw') seesawCost += .8;
    }
    bean.crossingRoute = wheelCost < seesawCost ? 'wheel' : 'seesaw';
  }
  const wheel = bean.crossingRoute === 'wheel', ride = wheel ? WHEEL : SEESAW;
  const laneX = ride.x + bean.style.pushOffset * (wheel ? 2.15 : 3.6);
  const steer = Math.max(-1, Math.min(1, (laneX - bean.x) * .88));
  // Someone emerging from a far-side door can line up on the apron before jumping.
  const aligned = Math.abs(laneX - bean.x) < 1.6;
  if (bean.z < CROSSING.takeoff && !aligned) {
    return {x:steer, z:Math.max(0, Math.min(.9, (CROSSING.takeoff - 1.25 - bean.z) * .66))};
  }
  if (bean.grounded) {
    const rideEnd = ride.z + (wheel
      ? Math.sqrt(Math.max(0, WHEEL.radius ** 2 - (bean.x - WHEEL.x) ** 2))
      : SEESAW.halfDepth);
    if (bean.z >= CROSSING.takeoff - .82 && bean.z <= CROSSING.takeoff ||
        bean.z >= rideEnd - 1.05 && bean.z < CROSSING.landing) match.jump(bean);
  }
  return {x:steer, z:bean.style.pace};
}
