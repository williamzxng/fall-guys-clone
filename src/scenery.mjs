import * as THREE from './vendor/three.module.js';
import {PROFILE,RACE_CHECKPOINTS,trackHeight,LAUNCHERS,PENDULUMS,pendulumX} from './simulation.mjs';
import {softBox} from './soft-shapes.mjs';
let sky;
export function skyTexture(){
 if(sky)return sky;const canvas=document.createElement('canvas');canvas.width=16;canvas.height=512;const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);g.addColorStop(0,'#28b4ed');g.addColorStop(.45,'#63dff3');g.addColorStop(1,'#d9fff3');ctx.fillStyle=g;ctx.fillRect(0,0,16,512);sky=new THREE.CanvasTexture(canvas);sky.colorSpace=THREE.SRGBColorSpace;return sky;
}
export function buildScenery(c,round){
 const {world,mesh,box,sphere,cylinder,material,geometries,makeText}=c;const animated=[];
 function beam(a,b,r,color,parent=world){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5);const m=cylinder(color,mid.x,mid.y,mid.z,r,delta.length(),parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;}
 function flag(x,y,z,color){beam([x,y,z],[x,y+3.5,z],.06,'#fff9e2');const f=box(color,x+.58,y+3,z,1.2,.7,.04);f.rotation.y=.25;}
 function balloon(x,y,z,color,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);sphere(color,0,0,0,2.2,2.8,2.2,g);for(let i=0;i<6;i++){const a=i*Math.PI/3,points=Array.from({length:17},(_,j)=>{const p=j*Math.PI/16;return new THREE.Vector3(Math.sin(p)*Math.cos(a)*2.22,Math.cos(p)*2.82,Math.sin(p)*Math.sin(a)*2.22);});mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.035,4,false),'#fff6df',0,0,0,1,1,1,g);}
   box('#fbc96f',0,-3.4,0,1.15,.65,1,g);for(const x of [-.45,.45])beam([x,-2.5,0],[x,-3.15,0],.04,'#d3ad78',g);animated.push({kind:'balloon',mesh:g,y});}
 function banner(x,y,z,text,color='#7556cb'){box(color,x,y,z,6.4,1.6,.25);const m=mesh(new THREE.PlaneGeometry(5.9,1.2),makeText(text,'#fff8e8'),x,y,z-.14);m.rotation.y=Math.PI;for(const side of [-1,1])sphere('#ffedbb',x+side*3.13,y,z,.18,.18,.18);}
 function surfaceMaterial(color){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,512);
   const g=ctx.createLinearGradient(0,0,512,0);g.addColorStop(0,'rgba(29,41,95,.12)');g.addColorStop(.2,'rgba(255,255,255,.08)');g.addColorStop(.8,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(29,41,95,.12)');ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
   ctx.strokeStyle='rgba(255,255,255,.1)';ctx.lineWidth=1.5;for(let y=64;y<512;y+=64){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}
   for(let i=0;i<85;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.11)':'rgba(30,65,110,.04)';ctx.beginPath();ctx.arc((i*137)%512,(i*73)%512,1.5,0,Math.PI*2);ctx.fill();}
   const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map,roughness:1});
 }
 if(round===0){
  const deckColors=['#45cdd5','#45cdd5','#45cdd5','#ed8fbd','#ed8fbd','#ed8fbd','#45cdd5','#45cdd5','#45cdd5','#f7c85c','#f7c85c','#f7c85c'];
  PROFILE.forEach(([a,b,ya,yb,w],i)=>{
   const geo=softBox(w,1.1,b-a,.36).clone();geo.userData.shared=false;const vertices=geo.attributes.position;for(let j=0;j<vertices.count;j++)vertices.setY(j,vertices.getY(j)+(yb-ya)/(b-a)*vertices.getZ(j));vertices.needsUpdate=true;geo.computeVertexNormals();
   const m=mesh(geo,surfaceMaterial(deckColors[i]??['#60dbd4','#b28aee','#f48cbd','#67d5e2','#ffd056'][(i-12)%5]),0,(ya+yb)/2-.55,(a+b)/2);m.castShadow=true;m.userData.ownedMaterial=true;
   const distance=Math.hypot(b-a,yb-ya),slope=Math.atan2(yb-ya,b-a);
   // Darker side trim and pale top piping give the inflatable deck a readable edge.
   for(const x of [-w/2+.16,w/2-.16]){beam([x,ya-.67,a+.3],[x,yb-.67,b-.3],.15,'#aa8cd2');beam([x,ya-.12,a+.3],[x,yb-.12,b-.3],.055,'#e9fff1');}
   // Chunky yellow guard rails frame the broad racing lanes.
   for(const x of [-w/2,w/2]){beam([x,ya+.65,a],[x,yb+.65,b],.28,'#ffda54');beam([x,ya+.18,a],[x,yb+.18,b],.24,'#ffc13f');
     for(let z=a+.5;z<b;z+=5){cylinder('#ffd767',x,trackHeight(z)+.3,z,.35,1.1);sphere('#ffe798',x,trackHeight(z)+.82,z,.34,.15,.34);}}
   for(let z=a+3;z<b-1;z+=5)for(const x of [-w*.3,w*.3]){
    const y=trackHeight(z)+.035;const arrow=new THREE.Shape();arrow.moveTo(-.9,-.3);arrow.lineTo(0,.55);arrow.lineTo(.9,-.3);arrow.lineTo(.65,-.55);arrow.lineTo(0,.05);arrow.lineTo(-.65,-.55);arrow.closePath();const ag=new THREE.ShapeGeometry(arrow);ag.rotateX(Math.PI/2);const m=mesh(ag,'#c5ffb5',x,y,z);m.rotation.x=-Math.atan2(yb-ya,b-a);m.material.side=THREE.DoubleSide;
   }
   if(i%2===0)for(const x of [-w/2-.4,w/2+.4]){const z=(a+b)/2,y=trackHeight(z);cylinder('#f2ddbc',x,y/2-4,z,.4,y+8);cylinder('#b58cde',x,y-1,z,.75,.35);}
  });
  for(const z of RACE_CHECKPOINTS){const y=trackHeight(z);const w=PROFILE.find(p=>z>=p[0]&&z<=p[1])[4];box('#fff5d5',0,y+.025,z,w-.5,.04,.25);flag(-w/2-.6,y,z,'#fc6ca9');flag(w/2+.6,y,z,'#9c76e8');}
  for(const p of LAUNCHERS){const y=trackHeight(p.z);cylinder('#6c4bb3',p.x,y+.08,p.z,p.r,.16);cylinder('#ef7eb4',p.x,y+.18,p.z,p.r*.85,.12);const pad=mesh(geometries.ring,'#fff4ac',p.x,y+.3,p.z,1.05,1.05,1.05);pad.rotation.x=Math.PI/2;animated.push({kind:'pad',mesh:pad,y:y+.3});for(let k=0;k<3;k++){const arr=box('#fff4c1',p.x,y+.23,p.z+(k-1)*.45,.45,.05,.15);arr.rotation.y=Math.PI/4;}}
  for(const p of PENDULUMS){const y=trackHeight(p.z);beam([-16,y,p.z],[-16,y+10,p.z],.25,'#8c5dd1');beam([16,y,p.z],[16,y+10,p.z],.25,'#8c5dd1');beam([-16,y+10,p.z],[16,y+10,p.z],.35,'#fff1d2');const g=new THREE.Group();world.add(g);g.position.set(0,y+9,p.z);beam([0,0,0],[0,-7.3,0],.08,'#eee6f4',g);const ball=sphere('#fc63a5',0,-7.3,0,1.45,1.45,1.45,g);const belt=mesh(geometries.ring,'#fff3cb',0,-7.3,0,1.44,1.44,1.44,g);belt.rotation.x=Math.PI/2;animated.push({kind:'pendulum',mesh:g,phase:p.phase});}
  banner(0,trackHeight(40)+5.5,40,'SPRINKLE SLALOM','#d35b9a');banner(0,trackHeight(78)+5.5,78,'SKY BRIDGE','#288c9e');banner(0,trackHeight(128)+5.5,128,'SUGAR RUSH','#bb8740');banner(0,29,204,'CANDY SUMMIT','#8060cb');banner(0,16,242,'ONE LAST CLIMB','#dd64a5');
  for(let i=0;i<8;i++)balloon((i%2?1:-1)*43,17+(i%3)*4,i*39-10,['#f986bd','#ffc558','#8c83e8','#6edaca'][i%4],.8);
 }else{
  // Freestanding lollipop / honey lanterns sit outside the playable rim.
  for(let i=0;i<6;i++){const a=i*Math.PI/3,r=round===1?23:27,x=Math.sin(a)*r,z=Math.cos(a)*r;
    cylinder('#fff2cf',x,-.5,z,.18,6);const head=sphere(round===1?(i%2?'#f985bc':'#7ad6c8'):'#ffcc68',x,2.7,z,1.3,1.3,.45);head.rotation.y=a;
    const swirl=mesh(geometries.ring,'#fff3e4',x,2.7,z,1,1,.3);swirl.rotation.y=a;
  }
  for(let i=0;i<7;i++){const a=i*Math.PI*2/7;balloon(Math.sin(a)*38,11+i%3*4,Math.cos(a)*38,['#f789b6','#ffd26e','#8f84e8'][i%3],1);}

 }
 // A toy landscape surrounds every arena, with silhouettes visible above the horizon.
 function tree(x,y,z,size=1,color='#b2eb43'){
   const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);
   cylinder('#e0b775',0,1,0,.24,2,g);
   for(const [dx,dy,dz,r] of [[0,2.7,0,1.3],[-.8,2.1,.1,1],[.85,2.2,.12,1],[0,2.1,-.7,1]]){const leaf=sphere(color,dx,dy,dz,r,r,r,g);leaf.castShadow=true;}
   g.rotation.z=Math.sin(x)*.08;animated.push({kind:'tree',mesh:g,phase:x});
 }
 function mountain(x,z,height,radius,color){
   const points=Array.from({length:49},(_,i)=>{const t=i/48;return new THREE.Vector2(radius*Math.pow(Math.cos(t*Math.PI/2),.64),height*t);});
   const geo=new THREE.LatheGeometry(points,64),canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,1024,512);ctx.fillStyle='#ffd7e6';ctx.fillRect(0,394,1024,10);ctx.fillStyle='#fff5e9';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1024,0);for(let x=1024;x>=0;x-=2){const a=x/1024*Math.PI*2;ctx.lineTo(x,143+Math.sin(a*6)*12+Math.sin(a*11)*4);}ctx.closePath();ctx.fill();const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const m=mesh(geo,new THREE.MeshStandardMaterial({map,roughness:1}),x,-12,z);m.userData.ownedMaterial=true;
 }
 function windmill(x,y,z,size=1){const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);cylinder('#f8e8c7',0,2,0,.38,4,g);const wheel=new THREE.Group();wheel.position.set(0,4,0);g.add(wheel);for(let i=0;i<5;i++){const a=i*Math.PI*2/5,petal=sphere(['#ff92bf','#ffe38a','#97dfd2','#bfa4ec','#ffb88e'][i],Math.sin(a)*1.25,Math.cos(a)*1.25,0,.64,1.2,.22,wheel);petal.rotation.z=-a;}sphere('#fff4dc',0,0,.26,.43,.43,.3,wheel);animated.push({kind:'windmill',mesh:wheel});}
 function candyArch(x,y,z,size=1){const points=Array.from({length:25},(_,i)=>{const a=i*Math.PI/24;return new THREE.Vector3(Math.cos(a)*3.4,Math.sin(a)*4,0);}),g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,.48,12,false),'#ffc3d9',0,0,0,1,1,1,g);for(let i=0;i<9;i++){const a=i*Math.PI/8;sphere('#fff2d7',Math.cos(a)*3.4,Math.sin(a)*4,0,.49,.49,.49,g);}}
 const length=round===0?340:120;
 for(let i=0;i<10;i++){
   const z=i*length/8-35,side=i%2?1:-1;
   const cx=side*(43+i%3*9),height=16+i%3,ground=(x,zz)=>-12+height*Math.sqrt(Math.max(0,1-(x-cx)**2/(28*28)-(zz-z)**2/(30*30)));
   sphere(i%3?'#b8e87d':'#c5ed91',cx,-12,z,28,height,30);
   mountain(side*(85+i%3*12),z+15,38+i%4*6,24+i%3*5,i%3===0?'#bba8e8':i%2?'#f5a6c7':'#eeb2c8');
   const tx=side*(36+i%3*5);tree(tx,ground(tx,z),z,1.25,i%3?'#b0df7c':'#a2ddbe');
   const tx2=side*(47+i%3*5);tree(tx2,ground(tx2,z+12),z+12,1.55,i%2?'#b3dc82':'#f5b9d3');
   if(i%3===0){const wx=side*36;windmill(wx,ground(wx,z+10),z+10,.9);}else if(i%3===1){const ax=side*53;candyArch(ax,ground(ax,z-6),z-6,.9);}
   // Small flowers and candy stones establish a near, middle and distant layer.
   for(let k=0;k<3;k++){const x=side*(35+i%3*9+k*4),zz=z+k*3,dx=x-side*(43+i%3*9),dz=zz-z,ground=-12+(16+i%3)*Math.sqrt(Math.max(0,1-dx*dx/(28*28)-dz*dz/(30*30)));sphere(k%2?'#a1dc63':'#93d7ca',x,ground+.2,zz,.8,.4,.7);cylinder('#73ad57',x,ground+.65,zz,.08,1);for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;sphere(i%2?'#ffe58b':'#ffa7d6',x+Math.cos(a)*.35,ground+1.25+Math.sin(a)*.35,zz,.25,.25,.12);}sphere('#ffbd40',x,ground+1.25,zz+.1,.18,.18,.13);}
 }
 for(let i=0;i<8;i++){
   const x=(i%2?1:-1)*(45+i%3*17),z=i*35-30,y=30+i%3*7;
   const cloud=new THREE.Group();world.add(cloud);cloud.position.set(x,y,z);
   for(const [dx,dy,s] of [[-4,0,3.2],[0,1.2,4.2],[4.5,0,3.1]])sphere('#fffefd',dx,dy,0,s,s*.7,s*.6,cloud);animated.push({kind:'cloud',mesh:cloud,x});
 }
 return {update(time){for(const a of animated){if(a.kind==='windmill')a.mesh.rotation.z=-time*.35;if(a.kind==='cloud')a.mesh.position.x=a.x+Math.sin(time*.06+a.x)*2;if(a.kind==='tree')a.mesh.rotation.z=Math.sin(time*.8+a.phase)*.035;if(a.kind==='balloon'){a.mesh.position.y=a.y+Math.sin(time*.5+a.y)*.5;a.mesh.rotation.z=Math.sin(time*.3+a.y)*.04;}if(a.kind==='pad')a.mesh.position.y=a.y+Math.sin(time*6)*.06;if(a.kind==='pendulum'){// Keep the visual ball aligned with the collision position.
     const x=pendulumX(time,a.phase);a.mesh.position.x=x;a.mesh.rotation.z=0;
   }}}};
}
