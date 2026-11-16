import * as THREE from './vendor/three.module.js';
import {POP_BUMPERS,popBumperState} from './round-rules.mjs';

// Decorative motion follows the same pop-up clock as the collision model.
export function buildArenaProps(c,match){
 const {world,box,cylinder,sphere,mesh,material,geometries}=c;
 const bumpers=[],floaters=[];
 const colors=['#ffc05b','#84ded0','#b895ef','#ff91bd'];
 const own=m=>{m.userData.ownedMaterial=true;return m;};
 function ring(color,x,y,z,radius,thickness=.1,parent=world){
  const g=new THREE.TorusGeometry(radius,thickness,10,40),m=mesh(g,color,x,y,z,1,1,1,parent);m.rotation.x=-Math.PI/2;return m;
 }
 function rod(a,b,r,color,parent){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start),mid=start.add(end).multiplyScalar(.5);
  const m=cylinder(color,mid.x,mid.y,mid.z,r,delta.length(),parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;
 }
 if(match.round===1){
  for(const p of POP_BUMPERS){
   const root=new THREE.Group(),g=new THREE.Group();root.position.set(p.x,0,p.z);world.add(root);root.add(g);g.rotation.y=Math.atan2(-p.x,-p.z);
   cylinder('#f5e4ed',0,.035,0,1.24,.07,root);
   const warningMaterial=material(colors[p.id%4]).clone();warningMaterial.emissive.set(colors[p.id%4]);
   const warning=own(ring(warningMaterial,0,.095,0,1.1,.075,root));
   cylinder('#6c6693',0,.065,0,.99,.08,root);
   const body=cylinder(colors[p.id%4],0,.75,0,.95,1.3,g);body.castShadow=true;
   const cap=sphere('#fff7e6',0,1.3,0,.95,.4,.95,g);cap.castShadow=true;
   ring('#fff3dc',0,.28,0,.89,.055,g);
   ring('#ffffff',0,1.14,0,.91,.035,g);
   const eyes=[];
   for(const side of [-1,1])eyes.push(sphere('#51466e',side*.25,1.14,.89,.075,.115,.04,g));
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4;sphere('#ffffff',Math.sin(a)*.917,.44,Math.cos(a)*.917,.028,.065,.028,g);
   }
   // Four broad chevrons on the collar are readable even from the follow camera.
   for(let i=0;i<4;i++){
    const a=i*Math.PI/2,mark=box('#fff7e6',Math.sin(a)*1.14,.092,Math.cos(a)*1.14,.13,.025,.22,root);mark.rotation.y=a;
   }
   bumpers.push({p,root,g,warning,eyes});
  }
  // Small foam pennants float clear of the playable disc and its camera sightlines.
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3+.3,g=new THREE.Group(),radius=24;
   g.position.set(Math.sin(a)*radius,3.6+(i%2)*1.4,Math.cos(a)*radius);g.rotation.y=a;world.add(g);
   const pole=cylinder('#fff3d6',0,0,0,.1,2.8,g);pole.castShadow=true;
   sphere('#ffcf68',0,1.49,0,.23,.24,.23,g);
   box(colors[i%4],.58,.75,0,1.2,.76,.16,g);
   sphere('#fff0c9',.58,.76,.095,.21,.21,.045,g);
   cylinder('#bca1e1',0,-1.45,0,.35,.18,g);
   floaters.push({g,baseY:g.position.y,phase:i*1.8,kind:'pennant'});
  }
 }
 if(match.round===2){
  // Three enormous plush bees act as distant, animated course mascots.
  // They stay beyond the honeycombs and never masquerade as physical obstacles.
  for(let i=0;i<3;i++){
   const a=.55+i*Math.PI*2/3,g=new THREE.Group(),radius=25+i;
   g.position.set(Math.sin(a)*radius,9+i*2.7,Math.cos(a)*radius);g.rotation.y=a+Math.PI;g.scale.setScalar(1.05+i*.16);world.add(g);
   const body=sphere('#ffd576',0,0,0,1.32,.89,.84,g);body.castShadow=true;
   for(const x of [-.45,.27]){
    const stripe=mesh(new THREE.TorusGeometry(.82,.13,10,36),'#9a6b55',x,0,0,1,1,1,g);stripe.rotation.y=Math.PI/2;stripe.scale.set(.96,1.04,1);
   }
   sphere('#ffe3a1',1.03,.08,0,.63,.7,.65,g);
   for(const side of [-1,1]){
    sphere('#65516c',1.46,.27,side*.28,.055,.115,.065,g);
    rod([1.05,.62,side*.26],[1.22,1.09,side*.39],.045,'#9a6b55',g);
    sphere('#ffc158',1.22,1.1,side*.39,.11,.11,.11,g);
   }
   const wings=[];
   for(const side of [-1,1]){
    const pivot=new THREE.Group();pivot.position.set(-.25,.58,side*.28);g.add(pivot);
    const wing=sphere('#e8fff5',-.12,.37,side*.48,.73,.2,.67,pivot);wing.rotation.x=side*.4;
    sphere('#ffffff',-.18,.49,side*.47,.38,.045,.34,pivot);
    wings.push({pivot,side});
   }
   floaters.push({g,baseY:g.position.y,phase:i*2.1,baseAngle:g.rotation.y,wings,kind:'bee'});
  }
 }
 return {update(time,dt){
  for(const {p,root,g,warning,eyes} of bumpers){
   const state=popBumperState(time,p.id),floor=match.floorAt(p.x,p.z,.2);root.visible=!!floor;
   if(!root.visible)continue;
   const rise=Math.max(.0001,state.rise);g.visible=state.rise>.001;g.scale.set(rise,rise,rise);
   warning.material.emissiveIntensity=state.warning?.32+.32*(.5+.5*Math.sin(time*15)):state.active?.13:0;
   // A quick blink and the warning ring provide anticipation without moving the hitbox.
   const blink=Math.sin(time*.8+p.id*2.1)>.995;
   eyes.forEach(eye=>eye.scale.y=blink?.025:.115);
  }
  for(const f of floaters){
   f.g.position.y=f.baseY+Math.sin(time*.9+f.phase)*.28;
   if(f.kind==='bee'){
    f.g.rotation.z=Math.sin(time*1.3+f.phase)*.055;
    f.g.rotation.y=f.baseAngle+Math.sin(time*.35+f.phase)*.1;
    for(const {pivot,side} of f.wings)pivot.rotation.x=side*(.18+Math.sin(time*13+f.phase)*.29);
   }else f.g.rotation.z=Math.sin(time*1.1+f.phase)*.055;
  }
 }};
}
