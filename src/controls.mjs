const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// The camera starts behind +Z. Its screen-right direction is world -X.
export function cameraRelativeInput(right,forward,yaw){return {x:-Math.sin(yaw)*forward-Math.cos(yaw)*right,z:Math.cos(yaw)*forward-Math.sin(yaw)*right};}
export function mouseOrbit(yaw,pitch,dx,dy,sensitivity=1){
 return {yaw:yaw+clamp(dx,-250,250)*.0028*sensitivity,pitch:clamp(pitch+clamp(dy,-200,200)*.0026*sensitivity,.08,1.12)};
}
export function orbitPosition(target,yaw,pitch,distance){const radius=Math.cos(pitch)*distance;return {x:target.x+Math.sin(yaw)*radius,y:target.y+.95+Math.sin(pitch)*distance,z:target.z-Math.cos(yaw)*radius};}
export function edgeOrbit(x,width){const edge=width*.06;if(x<edge)return -(1-Math.max(0,x)/edge)*1.6;if(x>width-edge)return (1-Math.max(0,width-x)/edge)*1.6;return 0;}

// Keep the approach to the fork visible when a closed door is between the
// camera and the runner. The camera eases back to the chosen orbit as it clears.
export function clipCameraAtDoors(position, bean, doors) {
  const dz = position.z - bean.z;
  if (Math.abs(dz) < .01) return;
  const dx = position.x - bean.x, eye = bean.y + 1.55, dy = position.y - eye;
  let visible = 1;
  for (const door of doors) {
    const along = (door.z - bean.z) / dz;
    const clearance = along - .55 / Math.abs(dz);
    if (along <= 0 || clearance >= visible) continue;
    if (Math.abs(bean.x + along * dx - door.x) > door.width / 2 + .25) continue;
    const height = eye + along * dy - door.y;
    const lintel = height >= 3.4 && height <= 3.94;
    if (!lintel && (door.broken || height < 0 || height > door.height + .15)) continue;
    visible = Math.min(visible, Math.max(.08, clearance));
  }
  if (visible < 1) {
    position.x = bean.x + dx * visible;
    position.y = eye + dy * visible;
    position.z = bean.z + dz * visible;
  }
}
