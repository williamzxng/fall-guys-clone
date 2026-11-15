import * as THREE from './vendor/three.module.js';
import {PROFILE,trackHeight,LAUNCHERS,PENDULUMS,pendulumX} from './simulation.mjs';
export function buildScenery(c,round){
 const {world,mesh,box,sphere,cylinder,material,geometries,makeText}=c;const animated=[];
 function beam(a,b,r,color,parent=world){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av);const m=mesh(geometries.cylinder,color,...av.clone().add(bv).multiplyScalar(.5).toArray(),r,delta.length(),r,parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;}
 function flag(x,y,z,color){beam([x,y,z],[x,y+3.5,z],.06,'#fff9e2');const f=box(color,x+.58,y+3,z,1.2,.7,.04);f.rotation.y=.25;}
 function balloon(x,y,z,color,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);sphere(color,0,0,0,2.2,2.8,2.2,g);for(let i=0;i<6;i++){const a=i*Math.PI/3;const stripe=mesh(geometries.ring,'#fff6df',0,0,0,2.16,2.75,2.16,g);stripe.rotation.y=a;stripe.scale.z=.04;}
   cylinder('#fbc96f',0,-3.4,0,.7,.7,g);for(const x of [-.55,.55])beam([x,-2,0],[x,-3.15,0],.04,'#d3ad78',g);animated.push({kind:'balloon',mesh:g,y});}
 function banner(x,y,z,text,color='#7556cb'){const m=mesh(new THREE.PlaneGeometry(6,1.4),makeText(text,'#fff8e8',color),x,y,z);m.rotation.y=Math.PI;}
 if(round===0){
  const deckColors=['#33c8e2','#37c9e1','#ffbe4d','#fbba4e','#9b70ec','#9b70ec','#f375b7','#f375b7','#43d2bf','#43d2bf','#f7c45b','#f7c45b'];
  PROFILE.forEach(([a,b,ya,yb,w],i)=>{
   const shape=new THREE.Shape();shape.moveTo(a,ya-.85);shape.lineTo(b,yb-.85);shape.lineTo(b,yb);shape.lineTo(a,ya);shape.closePath();
   const geo=new THREE.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false});geo.rotateY(-Math.PI/2);geo.translate(w/2,0,0);
   const m=mesh(geo,deckColors[i],0,0,0);m.castShadow=true;
   // Soft rails emphasize the incline and leave the racing surface unobstructed.
   for(const x of [-w/2,w/2]){beam([x,ya+.1,a],[x,yb+.1,b],.16,'#fff5de');beam([x,ya-.4,a],[x,yb-.4,b],.23,'#d56aaa');}
   for(let z=a+3;z<b-1;z+=5)for(const x of [-w*.3,w*.3]){
    const y=trackHeight(z)+.02;const arrow=new THREE.Shape();arrow.moveTo(-.5,-.3);arrow.lineTo(0,.3);arrow.lineTo(.5,-.3);arrow.lineTo(.3,-.5);arrow.lineTo(0,-.12);arrow.lineTo(-.3,-.5);arrow.closePath();const ag=new THREE.ShapeGeometry(arrow);ag.rotateX(Math.PI/2);const m=mesh(ag,'#fff5ce',x,y,z);m.rotation.x=-Math.atan2(yb-ya,b-a);m.material.side=THREE.DoubleSide;
   }
   if(i%2===0)for(const x of [-w/2+.8,w/2-.8]){const z=(a+b)/2,y=trackHeight(z);cylinder('#f2ddbc',x,y/2-4,z,.4,y+8);cylinder('#b58cde',x,y-1,z,.75,.35);}
  });
  for(const z of [40,79,119]){const y=trackHeight(z);box('#fff5d5',0,y+.025,z,20,.04,.25);flag(-10,y,z,'#fc6ca9');flag(10,y,z,'#9c76e8');}
  for(const p of LAUNCHERS){const y=trackHeight(p.z);cylinder('#6c4bb3',p.x,y+.08,p.z,p.r,.16);cylinder('#ef7eb4',p.x,y+.18,p.z,p.r*.85,.12);const pad=mesh(geometries.ring,'#fff4ac',p.x,y+.3,p.z,1.05,1.05,1.05);pad.rotation.x=Math.PI/2;animated.push({kind:'pad',mesh:pad,y:y+.3});for(let k=0;k<3;k++){const arr=box('#fff4c1',p.x,y+.23,p.z+(k-1)*.45,.45,.05,.15);arr.rotation.y=Math.PI/4;}}
  for(const p of PENDULUMS){const y=trackHeight(p.z);beam([-11,y,p.z],[-11,y+10,p.z],.25,'#8c5dd1');beam([11,y,p.z],[11,y+10,p.z],.25,'#8c5dd1');beam([-11,y+10,p.z],[11,y+10,p.z],.35,'#fff1d2');const g=new THREE.Group();world.add(g);g.position.set(0,y+9,p.z);beam([0,0,0],[0,-7.3,0],.08,'#eee6f4',g);const ball=sphere('#fc63a5',0,-7.3,0,1.45,1.45,1.45,g);const belt=mesh(geometries.ring,'#fff3cb',0,-7.3,0,1.44,1.44,1.44,g);belt.rotation.x=Math.PI/2;animated.push({kind:'pendulum',mesh:g,phase:p.phase});}
  banner(0,trackHeight(29)+5,29,'UP & OVER');banner(0,trackHeight(138)+5,138,'ONE LAST CLIMB');
  for(let i=0;i<11;i++)balloon((i%2?1:-1)*(24+i%3*8),8+(i%4)*5,i*18-10,['#f986bd','#ffc558','#8c83e8','#6edaca'][i%4],.7+i%3*.2);
  // Giant candy landscape stays below the playable floating course.
  for(let i=0;i<18;i++)sphere(['#7dcfd5','#99d9c0','#bfa5e8'][i%3],(i%2?1:-1)*(26+i%4*8),-8,i*12,9,8+i%3*3,10);
 }else{
  for(let i=0;i<12;i++){const a=i*Math.PI/6,r=round===1?21:25;const x=Math.sin(a)*r,z=Math.cos(a)*r;
   cylinder('#f7dfad',x,-2,z,.35,18);sphere(i%2?'#f777b3':'#ffcf61',x,7.5,z,.9,.9,.9);flag(x,7.8,z,i%2?'#8f72e6':'#f27bba');
   const next=(i+1)*Math.PI/6;beam([x,6,z],[Math.sin(next)*r,6,Math.cos(next)*r],.07,'#fff5d5');
  }
  for(let i=0;i<7;i++){const a=i*Math.PI*2/7;balloon(Math.sin(a)*38,11+i%3*4,Math.cos(a)*38,['#f789b6','#ffd26e','#8f84e8'][i%3],1);}
  if(round===1){const slope=mesh(new THREE.CylinderGeometry(3,6,1.8,48),'#ac83ea',0,.9,0);cylinder('#cfadf4',0,1.81,0,3,.08);const rim=mesh(geometries.ring,'#fff0b9',0,1.88,0,2.9,2.9,2.9);rim.rotation.x=Math.PI/2;}
 }
 return {update(time){for(const a of animated){if(a.kind==='balloon'){a.mesh.position.y=a.y+Math.sin(time*.5+a.y)*.5;a.mesh.rotation.z=Math.sin(time*.3+a.y)*.04;}if(a.kind==='pad')a.mesh.position.y=a.y+Math.sin(time*6)*.06;if(a.kind==='pendulum'){// Keep the visual ball aligned with the collision position.
     const x=pendulumX(time,a.phase);a.mesh.position.x=x;a.mesh.rotation.z=0;
   }}}};
}
