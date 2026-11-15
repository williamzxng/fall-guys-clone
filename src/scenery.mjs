import * as THREE from './vendor/three.module.js';
import {PROFILE,trackHeight,LAUNCHERS,PENDULUMS,pendulumX} from './simulation.mjs';
let sky;
export function skyTexture(){
 if(sky)return sky;const canvas=document.createElement('canvas');canvas.width=16;canvas.height=512;const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);g.addColorStop(0,'#368fe7');g.addColorStop(.45,'#58cff0');g.addColorStop(1,'#ddf9ee');ctx.fillStyle=g;ctx.fillRect(0,0,16,512);sky=new THREE.CanvasTexture(canvas);sky.colorSpace=THREE.SRGBColorSpace;return sky;
}
export function buildScenery(c,round){
 const {world,mesh,box,sphere,cylinder,material,geometries,makeText}=c;const animated=[];
 function beam(a,b,r,color,parent=world){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av);const m=mesh(geometries.cylinder,color,...av.clone().add(bv).multiplyScalar(.5).toArray(),r,delta.length(),r,parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;}
 function flag(x,y,z,color){beam([x,y,z],[x,y+3.5,z],.06,'#fff9e2');const f=box(color,x+.58,y+3,z,1.2,.7,.04);f.rotation.y=.25;}
 function balloon(x,y,z,color,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);sphere(color,0,0,0,2.2,2.8,2.2,g);for(let i=0;i<6;i++){const a=i*Math.PI/3;const stripe=mesh(geometries.ring,'#fff6df',0,0,0,2.16,2.75,2.16,g);stripe.rotation.y=a;stripe.scale.z=.04;}
   cylinder('#fbc96f',0,-3.4,0,.7,.7,g);for(const x of [-.55,.55])beam([x,-2,0],[x,-3.15,0],.04,'#d3ad78',g);animated.push({kind:'balloon',mesh:g,y});}
 function banner(x,y,z,text,color='#7556cb'){const m=mesh(new THREE.PlaneGeometry(6,1.4),makeText(text,'#fff8e8',color),x,y,z);m.rotation.y=Math.PI;}
 function surfaceMaterial(color){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,512);
   const g=ctx.createLinearGradient(0,0,512,0);g.addColorStop(0,'rgba(29,41,95,.12)');g.addColorStop(.2,'rgba(255,255,255,.08)');g.addColorStop(.8,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(29,41,95,.12)');ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
   ctx.strokeStyle='rgba(255,255,255,.1)';ctx.lineWidth=1.5;for(let y=64;y<512;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}
   for(let i=0;i<85;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.11)':'rgba(30,65,110,.04)';ctx.beginPath();ctx.arc((i*137)%512,(i*73)%512,1.5,0,Math.PI*2);ctx.fill();}
   const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map,roughness:1});
 }
 if(round===0){
  const deckColors=['#33c8e2','#37c9e1','#ffbe4d','#fbba4e','#9b70ec','#9b70ec','#f375b7','#f375b7','#43d2bf','#43d2bf','#f7c45b','#f7c45b'];
  PROFILE.forEach(([a,b,ya,yb,w],i)=>{
   const shape=new THREE.Shape();shape.moveTo(a,ya-.85);shape.lineTo(b,yb-.85);shape.lineTo(b,yb);shape.lineTo(a,ya);shape.closePath();
   const geo=new THREE.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false});geo.rotateY(-Math.PI/2);geo.translate(w/2,0,0);
   const m=mesh(geo,deckColors[i],0,0,0);m.castShadow=true;
   const distance=Math.hypot(b-a,yb-ya),slope=Math.atan2(yb-ya,b-a);
   const surface=mesh(new THREE.PlaneGeometry(w,distance),surfaceMaterial(deckColors[i]),0,(ya+yb)/2+.012,(a+b)/2);surface.rotation.x=-Math.PI/2-slope;surface.userData.ownedMaterial=true;
   // Darker side trim and pale top piping give the inflatable deck a readable edge.
   for(const x of [-w/2,w/2]){beam([x,ya-.62,a],[x,yb-.62,b],.2,'#8056ad');beam([x,ya+.025,a],[x,yb+.025,b],.1,'#e9fff1');}
   // Chunky yellow guard rails frame the broad racing lanes.
   for(const x of [-w/2,w/2]){beam([x,ya+.65,a],[x,yb+.65,b],.2,'#ffd338');beam([x,ya+.18,a],[x,yb+.18,b],.2,'#ffb929');
     for(let z=a+.5;z<b;z+=5)cylinder('#ffcb2f',x,trackHeight(z)+.3,z,.26,1.1);}
   for(let z=a+3;z<b-1;z+=5)for(const x of [-w*.3,w*.3]){
    const y=trackHeight(z)+.035;const arrow=new THREE.Shape();arrow.moveTo(-.9,-.3);arrow.lineTo(0,.55);arrow.lineTo(.9,-.3);arrow.lineTo(.65,-.55);arrow.lineTo(0,.05);arrow.lineTo(-.65,-.55);arrow.closePath();const ag=new THREE.ShapeGeometry(arrow);ag.rotateX(Math.PI/2);const m=mesh(ag,'#c5ffb5',x,y,z);m.rotation.x=-Math.atan2(yb-ya,b-a);m.material.side=THREE.DoubleSide;
   }
   if(i%2===0)for(const x of [-w/2+.8,w/2-.8]){const z=(a+b)/2,y=trackHeight(z);cylinder('#f2ddbc',x,y/2-4,z,.4,y+8);cylinder('#b58cde',x,y-1,z,.75,.35);}
  });
  for(const z of [40,79,119]){const y=trackHeight(z);box('#fff5d5',0,y+.025,z,29,.04,.25);flag(-14.5,y,z,'#fc6ca9');flag(14.5,y,z,'#9c76e8');}
  for(const p of LAUNCHERS){const y=trackHeight(p.z);cylinder('#6c4bb3',p.x,y+.08,p.z,p.r,.16);cylinder('#ef7eb4',p.x,y+.18,p.z,p.r*.85,.12);const pad=mesh(geometries.ring,'#fff4ac',p.x,y+.3,p.z,1.05,1.05,1.05);pad.rotation.x=Math.PI/2;animated.push({kind:'pad',mesh:pad,y:y+.3});for(let k=0;k<3;k++){const arr=box('#fff4c1',p.x,y+.23,p.z+(k-1)*.45,.45,.05,.15);arr.rotation.y=Math.PI/4;}}
  for(const p of PENDULUMS){const y=trackHeight(p.z);beam([-11,y,p.z],[-11,y+10,p.z],.25,'#8c5dd1');beam([11,y,p.z],[11,y+10,p.z],.25,'#8c5dd1');beam([-11,y+10,p.z],[11,y+10,p.z],.35,'#fff1d2');const g=new THREE.Group();world.add(g);g.position.set(0,y+9,p.z);beam([0,0,0],[0,-7.3,0],.08,'#eee6f4',g);const ball=sphere('#fc63a5',0,-7.3,0,1.45,1.45,1.45,g);const belt=mesh(geometries.ring,'#fff3cb',0,-7.3,0,1.44,1.44,1.44,g);belt.rotation.x=Math.PI/2;animated.push({kind:'pendulum',mesh:g,phase:p.phase});}
  banner(0,trackHeight(29)+5,29,'UP & OVER');banner(0,trackHeight(138)+5,138,'ONE LAST CLIMB');
  for(let i=0;i<5;i++)balloon((i%2?1:-1)*43,17+(i%3)*4,i*39-10,['#f986bd','#ffc558','#8c83e8','#6edaca'][i%4],.8);
 }else{
  for(let i=0;i<12;i++){const a=i*Math.PI/6,r=round===1?21:25;const x=Math.sin(a)*r,z=Math.cos(a)*r;
   cylinder('#f7dfad',x,-2,z,.35,18);sphere(i%2?'#f777b3':'#ffcf61',x,7.5,z,.9,.9,.9);flag(x,7.8,z,i%2?'#8f72e6':'#f27bba');
   const next=(i+1)*Math.PI/6;beam([x,6,z],[Math.sin(next)*r,6,Math.cos(next)*r],.07,'#fff5d5');
  }
  for(let i=0;i<7;i++){const a=i*Math.PI*2/7;balloon(Math.sin(a)*38,11+i%3*4,Math.cos(a)*38,['#f789b6','#ffd26e','#8f84e8'][i%3],1);}
  if(round===1){const slope=mesh(new THREE.CylinderGeometry(3,6,1.8,48),'#ac83ea',0,.9,0);cylinder('#cfadf4',0,1.81,0,3,.08);const rim=mesh(geometries.ring,'#fff0b9',0,1.88,0,2.9,2.9,2.9);rim.rotation.x=Math.PI/2;}
 }
 // A toy landscape surrounds every arena, with silhouettes visible above the horizon.
 function tree(x,y,z,size=1,color='#b2eb43'){
   const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);
   cylinder('#e0b775',0,1,0,.24,2,g);
   for(const [dx,dy,dz,r] of [[0,2.7,0,1.3],[-.8,2.1,.1,1],[.85,2.2,.12,1],[0,2.1,-.7,1]]){const leaf=sphere(color,dx,dy,dz,r,r,r,g);leaf.castShadow=true;}
   g.rotation.z=Math.sin(x)*.08;animated.push({kind:'tree',mesh:g,phase:x});
 }
 const mountainMaterials=new Map();
 function mountain(x,z,height,radius,color){
   const points=Array.from({length:33},(_,i)=>{const t=i/32;return new THREE.Vector2(radius*Math.pow(Math.cos(t*Math.PI/2),.65),height*t);});
   if(!mountainMaterials.has(color)){
     const canvas=document.createElement('canvas');canvas.width=8;canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,8,256);ctx.fillStyle='#ffe9f1';for(const h of [.2,.27])ctx.fillRect(0,(1-h)*256,8,4);
     const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;mountainMaterials.set(color,new THREE.MeshStandardMaterial({map,roughness:1}));
   }
   const mountainMesh=mesh(new THREE.LatheGeometry(points,32),mountainMaterials.get(color),x,-12,z);mountainMesh.userData.ownedMaterial=true;
   const snow=points.slice(22).map(v=>new THREE.Vector2(v.x+.12,v.y+.08));
   mesh(new THREE.LatheGeometry(snow,32),'#fffdf9',x,-12,z);
 }
 const length=round===0?240:120;
 for(let i=0;i<10;i++){
   const z=i*length/8-35,side=i%2?1:-1;
   sphere(i%3?'#b4ed53':'#c7f76f',side*(43+i%3*9),-12,z,28,16+i%3,30);
   mountain(side*(82+i%3*12),z+12,42+i%4*7,23+i%3*5,i%2?'#f687b3':'#f5a8ce');
   tree(side*(35+i%3*5),3+i%3,z,1.4,i%3?'#b8e955':'#9fe1b8');
   tree(side*(47+i%3*5),4,z+12,1.8,i%2?'#9ed94c':'#f6a2c6');
   // Small flowers and candy stones establish a near, middle and distant layer.
   for(let k=0;k<3;k++){const x=side*(35+i%3*9+k*4),zz=z+k*3,dx=x-side*(43+i%3*9),dz=zz-z,ground=-12+(16+i%3)*Math.sqrt(Math.max(0,1-dx*dx/(28*28)-dz*dz/(30*30)));sphere(k%2?'#a1dc63':'#93d7ca',x,ground+.2,zz,.8,.4,.7);cylinder('#73ad57',x,ground+.65,zz,.08,1);for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;sphere(i%2?'#ffe58b':'#ffa7d6',x+Math.cos(a)*.35,ground+1.25+Math.sin(a)*.35,zz,.25,.25,.12);}sphere('#ffbd40',x,ground+1.25,zz+.1,.18,.18,.13);}
 }
 for(let i=0;i<8;i++){
   const x=(i%2?1:-1)*(45+i%3*17),z=i*35-30,y=30+i%3*7;
   const cloud=new THREE.Group();world.add(cloud);cloud.position.set(x,y,z);
   for(const [dx,dy,s] of [[-4,0,3.2],[0,1.2,4.2],[4.5,0,3.1]])sphere('#fffefd',dx,dy,0,s,s*.7,s*.6,cloud);animated.push({kind:'cloud',mesh:cloud,x});
 }
 return {update(time){for(const a of animated){if(a.kind==='cloud')a.mesh.position.x=a.x+Math.sin(time*.06+a.x)*2;if(a.kind==='tree')a.mesh.rotation.z=Math.sin(time*.8+a.phase)*.035;if(a.kind==='balloon'){a.mesh.position.y=a.y+Math.sin(time*.5+a.y)*.5;a.mesh.rotation.z=Math.sin(time*.3+a.y)*.04;}if(a.kind==='pad')a.mesh.position.y=a.y+Math.sin(time*6)*.06;if(a.kind==='pendulum'){// Keep the visual ball aligned with the collision position.
     const x=pendulumX(time,a.phase);a.mesh.position.x=x;a.mesh.rotation.z=0;
   }}}};
}
