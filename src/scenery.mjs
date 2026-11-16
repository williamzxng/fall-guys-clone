import * as THREE from './vendor/three.module.js';
import {PROFILE,RACE_CHECKPOINTS,trackHeight,LAUNCHERS,PENDULUMS,pendulumX} from './simulation.mjs';
import {softBox} from './soft-shapes.mjs';
import {foamMaterial} from './foam.mjs';
let sky;
export function skyTexture(){
 if(sky)return sky;const canvas=document.createElement('canvas');canvas.width=16;canvas.height=512;const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512);g.addColorStop(0,'#259eea');g.addColorStop(.46,'#63d9f3');g.addColorStop(.8,'#b3f1f2');g.addColorStop(1,'#e0fff1');ctx.fillStyle=g;ctx.fillRect(0,0,16,512);sky=new THREE.CanvasTexture(canvas);sky.colorSpace=THREE.SRGBColorSpace;return sky;
}
export function buildScenery(c,round){
 const {world,mesh,box,sphere,cylinder,material,geometries,makeText}=c;const animated=[];
 const firstZ=PROFILE[0][0],lastZ=PROFILE.at(-1)[1],courseLength=lastZ-firstZ;
 const batches=new Map(),transform=new THREE.Object3D();
 // Small plants and clouds share geometry and batches, keeping the vista inexpensive.
 function puff(color,x,y,z,sx,sy,sz){
  if(!batches.has(color))batches.set(color,[]);batches.get(color).push({x,y,z,sx,sy,sz});
 }
 function beam(a,b,r,color,parent=world){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5);const m=cylinder(color,mid.x,mid.y,mid.z,r,delta.length(),parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;}
 function flag(x,y,z,color){beam([x,y,z],[x,y+3.5,z],.06,'#fff9e2');const f=box(color,x+.58,y+3,z,1.2,.7,.04);f.rotation.y=.25;}
 function balloon(x,y,z,color,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);sphere(color,0,0,0,2.2,2.8,2.2,g);for(let i=0;i<6;i++){const a=i*Math.PI/3,points=Array.from({length:17},(_,j)=>{const p=j*Math.PI/16;return new THREE.Vector3(Math.sin(p)*Math.cos(a)*2.22,Math.cos(p)*2.82,Math.sin(p)*Math.sin(a)*2.22);});mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,.035,4,false),'#fff6df',0,0,0,1,1,1,g);}
   box('#fbc96f',0,-3.4,0,1.15,.65,1,g);for(const x of [-.45,.45])beam([x,-2.5,0],[x,-3.15,0],.04,'#d3ad78',g);animated.push({kind:'balloon',mesh:g,y});}
 function banner(x,y,z,text,color='#7556cb'){
   const back=box('#fff0d8',x,y-.06,z,6.7,1.82,.3);back.rotation.z=.018;
   box(color,x,y,z-.12,6.4,1.6,.24);const m=mesh(new THREE.PlaneGeometry(5.9,1.2),makeText(text,'#fff8e8',null,2048,512),x,y,z-.255);m.rotation.y=Math.PI;
   for(const side of [-1,1]){sphere('#ffdf88',x+side*3.13,y,z-.16,.17,.17,.14);const cap=sphere('#ffefbb',x+side*2.95,y+.61,z-.24,.07,.07,.035);}
 }
 const deckMaterials=new Map();
 function surfaceMaterial(color){
   if(deckMaterials.has(color))return deckMaterials.get(color);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,512);
   const g=ctx.createLinearGradient(0,0,512,0);g.addColorStop(0,'rgba(29,41,95,.12)');g.addColorStop(.14,'rgba(255,255,255,.08)');g.addColorStop(.45,'rgba(255,255,255,.14)');g.addColorStop(.86,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(29,41,95,.12)');ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
   ctx.lineWidth=2;ctx.strokeStyle='rgba(32,60,104,.12)';ctx.strokeRect(10,10,492,492);
   ctx.strokeStyle='rgba(255,255,255,.52)';ctx.setLineDash([5,6]);ctx.strokeRect(16,16,480,480);ctx.setLineDash([]);
   for(let y=128;y<512;y+=128){ctx.strokeStyle='rgba(32,60,104,.09)';ctx.beginPath();ctx.moveTo(10,y);ctx.lineTo(502,y);ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.27)';ctx.beginPath();ctx.moveTo(10,y+2);ctx.lineTo(502,y+2);ctx.stroke();}
   for(let i=0;i<180;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.055)':'rgba(30,65,110,.03)';ctx.fillRect((i*137)%512,(i*73)%512,1.5,1.5);}
   const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;const result=foamMaterial('#ffffff',.74).clone();result.map=map;deckMaterials.set(color,result);return result;
 }
 if(round===0){
  const deckColors=['#42d4da','#f18bbc','#b795ed','#ffcf61'];
  PROFILE.forEach(([a,b,ya,yb,w],i)=>{
   const geo=softBox(w,1.1,b-a,.36).clone();geo.userData.shared=false;const vertices=geo.attributes.position;for(let j=0;j<vertices.count;j++)vertices.setY(j,vertices.getY(j)+(yb-ya)/(b-a)*vertices.getZ(j));vertices.needsUpdate=true;geo.computeVertexNormals();
   const zone=Math.min(3,Math.floor(((a+b)/2-firstZ)/courseLength*4)),m=mesh(geo,surfaceMaterial(deckColors[zone]),0,(ya+yb)/2-.55,(a+b)/2);m.castShadow=true;m.userData.ownedMaterial=true;
   const distance=Math.hypot(b-a,yb-ya),slope=Math.atan2(yb-ya,b-a);
   // Darker side trim and pale top piping give the inflatable deck a readable edge.
   for(const x of [-w/2+.16,w/2-.16]){beam([x,ya-.67,a+.3],[x,yb-.67,b-.3],.15,'#aa8cd2');beam([x,ya-.12,a+.3],[x,yb-.12,b-.3],.065,'#e9fff1');}
   // Chunky yellow guard rails frame the broad racing lanes.
   for(const x of [-w/2,w/2]){beam([x,ya+.65,a],[x,yb+.65,b],.28,'#ffda54');beam([x,ya+.18,a],[x,yb+.18,b],.24,'#ffc13f');
     for(let z=a+.5;z<b;z+=7){cylinder('#ffd767',x,trackHeight(z)+.3,z,.35,1.1);sphere('#ffe798',x,trackHeight(z)+.82,z,.34,.15,.34);}}
   for(let z=a+3;z<b-1;z+=5)for(const x of [-w*.3,w*.3]){
    const y=trackHeight(z)+.035;const arrow=new THREE.Shape();arrow.moveTo(-.9,-.3);arrow.lineTo(0,.55);arrow.lineTo(.9,-.3);arrow.lineTo(.65,-.55);arrow.lineTo(0,.05);arrow.lineTo(-.65,-.55);arrow.closePath();const ag=new THREE.ShapeGeometry(arrow);ag.rotateX(Math.PI/2);const m=mesh(ag,'#c5ffb5',x,y,z);m.rotation.x=-Math.atan2(yb-ya,b-a);m.material.side=THREE.DoubleSide;
   }
   if(i%2===0)for(const x of [-w/2-.4,w/2+.4]){const z=(a+b)/2,y=trackHeight(z);cylinder('#f2ddbc',x,y/2-4,z,.4,y+8);cylinder('#b58cde',x,y-1,z,.75,.35);}
  });
  for(const z of RACE_CHECKPOINTS){const segment=PROFILE.find(p=>z>=p[0]&&z<=p[1]);if(!segment)continue;const y=trackHeight(z),w=segment[4];box('#fff5d5',0,y+.035,z,w-.5,.035,.25);flag(-w/2-.6,y,z,'#fc6ca9');flag(w/2+.6,y,z,'#9c76e8');}
  for(const p of LAUNCHERS){const y=trackHeight(p.z);cylinder('#6c4bb3',p.x,y+.08,p.z,p.r,.16);cylinder('#ef7eb4',p.x,y+.18,p.z,p.r*.85,.12);const pad=mesh(geometries.ring,'#fff4ac',p.x,y+.3,p.z,1.05,1.05,1.05);pad.rotation.x=Math.PI/2;animated.push({kind:'pad',mesh:pad,y:y+.3});for(let k=0;k<3;k++){const arr=box('#fff4c1',p.x,y+.23,p.z+(k-1)*.45,.45,.05,.15);arr.rotation.y=Math.PI/4;}}
  for(const p of PENDULUMS){const y=trackHeight(p.z),width=(PROFILE.find(s=>p.z>=s[0]&&p.z<=s[1])?.[4]??30)/2+1;beam([-width,y,p.z],[-width,y+10,p.z],.25,'#8c5dd1');beam([width,y,p.z],[width,y+10,p.z],.25,'#8c5dd1');beam([-width,y+10,p.z],[width,y+10,p.z],.35,'#fff1d2');const g=new THREE.Group();world.add(g);g.position.set(0,y+9,p.z);beam([0,0,0],[0,-7.3,0],.08,'#eee6f4',g);sphere('#fc63a5',0,-7.3,0,1.45,1.45,1.45,g);const belt=mesh(geometries.ring,'#fff3cb',0,-7.3,0,1.44,1.44,1.44,g);belt.rotation.x=Math.PI/2;animated.push({kind:'pendulum',mesh:g,phase:p.phase});}
  const signs=['JELLY JUNCTION','CLOUD CARNIVAL','SUGAR SUMMIT'];
  for(let i=0;i<3;i++){const target=firstZ+courseLength*(.2+i*.29),segment=PROFILE.reduce((best,p)=>Math.abs((p[0]+p[1])/2-target)<Math.abs((best[0]+best[1])/2-target)?p:best,PROFILE[0]),z=(segment[0]+segment[1])/2,y=trackHeight(z),x=-segment[4]/2-4.4;banner(x,y+3.6,z,signs[i],['#d05b9d','#4b9dba','#9670ce'][i]);beam([x,y-.4,z],[x,y+2.8,z],.18,'#fff2d6');sphere('#ffce66',x,y-.3,z,.7,.25,.7);}
  for(let i=0;i<6;i++){const z=firstZ+courseLength*(i+.5)/6;balloon((i%2?1:-1)*43,trackHeight(z)+17+(i%3)*3,z,['#f986bd','#ffc558','#8c83e8','#6edaca'][i%4],.85);}
 }else{
  // Distinct toy sets frame each arena while keeping every decorative object
  // outside the playable rim and its falling paths.
  function candyWheel(x,y,z,angle){
   const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=angle;world.add(g);
   cylinder('#fff1d4',0,-1.4,0,.26,5,g);const wheel=new THREE.Group();g.add(wheel);
   for(let k=0;k<6;k++){const a=k*Math.PI/3,p=sphere(k%2?'#ffbbd6':'#79dfd1',Math.sin(a)*.94,Math.cos(a)*.94,0,.68,1.2,.31,wheel);p.rotation.z=-a;}
   sphere('#ffe99e',0,0,.3,.48,.48,.25,wheel);animated.push({kind:'candyWheel',mesh:wheel,phase:angle});
  }
  function cloudPlinth(x,y,z,scale=1){
   for(const [dx,dz,r] of [[-1.9,0,1.8],[0,0,2.6],[1.9,0,1.8],[-.8,1.2,1.6],[1.1,1.2,1.6]])puff('#fff5e9',x+dx*scale,y,z+dz*scale,r*scale,.7*scale,r*scale);
   puff(round===1?'#cdb8ee':'#f6ce85',x,y-.85*scale,z,2.6*scale,1.3*scale,2.1*scale);
  }
  if(round===1){
   // A candy fairground: striped pavilions and spinning sweet-shop pinwheels.
   const roofPoints=[[0,0],[3.3,0],[3.55,.2],[3.3,.5],[2.6,.85],[1.9,1.4],[1.05,2.25],[.4,2.75],[0,2.82]].map(p=>new THREE.Vector2(...p));
   const roofGeometry=new THREE.LatheGeometry(roofPoints,40);
   for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.45,x=Math.sin(a)*36,z=Math.cos(a)*36,y=-.4+(i%2)*2,g=new THREE.Group();g.position.set(x,y,z);world.add(g);cloudPlinth(x,y-1.5,z,1.5);
    cylinder('#b99ae2',0,-.4,0,3.8,.8,g);cylinder('#ffe7af',0,.08,0,3.65,.25,g);
    for(let k=0;k<6;k++){const t=k*Math.PI/3;cylinder('#fff5dc',Math.sin(t)*2.9,2,Math.cos(t)*2.9,.15,3.9,g);sphere(k%2?'#ffa4cd':'#97e1d5',Math.sin(t)*3.1,4,Math.cos(t)*3.1,.7,.55,.7,g);}
    mesh(roofGeometry,i%2?'#9bded5':'#ffadd0',0,4.1,0,1,1,1,g);sphere('#ffe797',0,7,0,.35,.5,.35,g);
    const carousel=new THREE.Group();carousel.position.y=.42;g.add(carousel);
    for(let k=0;k<4;k++){const t=k*Math.PI/2,seat=new THREE.Group();seat.position.set(Math.sin(t)*1.8,0,Math.cos(t)*1.8);seat.rotation.y=t;carousel.add(seat);box(['#ffdf80','#b7a1e6','#ff9bbd','#92e0cd'][k],0,.35,0,1.15,.65,.95,seat);sphere('#fff3d6',0,.84,.15,.36,.5,.35,seat);}
    animated.push({kind:'carousel',mesh:carousel,phase:i});
   }
   for(let i=0;i<6;i++){const a=i*Math.PI/3;candyWheel(Math.sin(a)*25,3.1,Math.cos(a)*25,a);}
  }else{
   // Honeycomb Heights floats through a warm cloud garden. Its distant bees
   // are plush spectator balloons, never obstacles in a contestant's path.
   function beeBalloon(x,y,z,phase){
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=-phase;world.add(g);
    sphere('#ffd36d',0,0,0,1.28,.98,1.8,g);
    for(const zz of [-.65,.1,.8]){const section=Math.sqrt(1-zz*zz/(1.8*1.8));mesh(geometries.ring,'#9e6980',0,0,zz,1.28*section*.93,.98*section*.93,.8,g);}
    for(const side of [-1,1]){const wing=sphere('#fff8e8',side*1.14,.8,-.2,.85,.2,1.05,g);wing.rotation.z=side*.35;partEyes(side);}
    function partEyes(side){sphere('#69516d',side*.38,.22,1.68,.12,.16,.08,g);sphere('#fff7e8',side*.38-.035,.28,1.735,.035,.04,.02,g);beam([side*.38,.78,1],[side*.55,1.35,1.1],.07,'#a16c83',g);sphere('#ffc6df',side*.55,1.35,1.1,.15,.15,.15,g);}
    animated.push({kind:'bee',mesh:g,y,phase});
   }
   const hiveGeometry=new THREE.LatheGeometry([[0,0],[1.6,0],[1.9,.3],[1.9,.7],[1.7,1.1],[1.55,1.6],[1.3,2.15],[.95,2.6],[.5,2.9],[0,3]].map(p=>new THREE.Vector2(...p)),40);
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.25,r=34,x=Math.sin(a)*r,z=Math.cos(a)*r,y=3+(i%3)*3;cloudPlinth(x,y,z,1.55);
    const hive=mesh(hiveGeometry,'#ffcd75',x,y+.4,z,1,1,1);for(const [yy,rr] of [[.8,1.84],[1.45,1.62],[2.05,1.31]]){const band=mesh(geometries.ring,'#ffe4a1',x,y+yy,z,rr,rr,rr);band.rotation.x=Math.PI/2;}
    const entry=sphere('#bb7b7d',x,y+.85,z+1.83,.36,.43,.08);
    for(let k=0;k<3;k++){const angle=a+k*2.1;const fx=x+Math.sin(angle)*2.8,fz=z+Math.cos(angle)*2.8;puff('#a8dfc0',fx,y+.65,fz,.8,.3,.65);for(let j=0;j<5;j++){const t=j*Math.PI*2/5;puff('#ffc7dd',fx+Math.sin(t)*.33,y+1.2+Math.cos(t)*.33,fz,.25,.25,.15);}puff('#ffd574',fx,y+1.2,fz+.12,.2,.2,.16);}
    if(i%2===0)beeBalloon(x*1.3,y+9,z*1.3,a);
   }
  }
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.8;balloon(Math.sin(a)*48,15+i%2*6,Math.cos(a)*48,round===1?['#f789b6','#8ce0d1'][i%2]:['#ffd26e','#bba5e8'][i%2],.8);}
 }
 // Little spectator terraces sit beyond the rails. Their audience is instanced,
 // so the lively carnival dressing costs only a handful of draw calls.
 function spectatorTerrace(x,y,z,side=1){
   const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=side>0?Math.PI/2:-Math.PI/2;world.add(g);
   box('#af8ad8',0,-.75,0,7.4,1.5,3.8,g);box('#ffc7df',0,-.03,-.75,7.15,.18,1.65,g);box('#e9c8f0',0,.5,.55,7.15,1.05,1.25,g);
   for(const sx of [-3.35,3.35]){cylinder('#fff0d3',sx,1.6,.8,.13,4,g);sphere('#ffda70',sx,3.68,.8,.22,.22,.22,g);}
   const canopy=box('#ffe39a',0,3.63,.65,7.7,.26,3.7,g);canopy.rotation.x=-.06;
   for(let i=0;i<8;i++){const valance=sphere(i%2?'#ff97c1':'#ffe7a5',-3.3+i*.94,3.4,-1.08,.49,.36,.1,g);}
   const palette=['#ffd475','#b6e8d8','#f498c7','#b89ae8','#90d5ef'];
   for(let row=0;row<2;row++)for(let i=0;i<5;i++){
    const lx=-2.65+i*1.3,ly=row*.55+.43,lz=row*.95-.65;
    const point=new THREE.Vector3(lx,ly,lz).applyAxisAngle(new THREE.Vector3(0,1,0),g.rotation.y).add(g.position),color=palette[(i+row)%palette.length];
    puff(color,point.x,point.y,point.z,.36,.49,.36);
    const face=new THREE.Vector3(lx,ly+.1,lz-.31).applyAxisAngle(new THREE.Vector3(0,1,0),g.rotation.y).add(g.position);
    // Ellipsoid face and eyes face inward toward the track, staying outside play.
    puff('#fff6e6',face.x,face.y,face.z,.08,.21,.24);
    for(const eye of [-1,1]){const eyePoint=new THREE.Vector3(lx+eye*.08,ly+.13,lz-.38).applyAxisAngle(new THREE.Vector3(0,1,0),g.rotation.y).add(g.position);puff('#615477',eyePoint.x,eyePoint.y,eyePoint.z,.02,.055,.025);}
    const hand=new THREE.Vector3(lx+.41,ly+.32,lz).applyAxisAngle(new THREE.Vector3(0,1,0),g.rotation.y).add(g.position);puff(color,hand.x,hand.y,hand.z,.14,.16,.14);
   }
 }
 function pennants(x,y,z,length=13){
   const points=Array.from({length:25},(_,i)=>new THREE.Vector3(x,y-1.2*Math.sin(i/24*Math.PI),z+i/24*length));
   mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),32,.025,4,false),'#fff4d9',0,0,0);
   for(const end of [0,length]){cylinder('#ffc46d',x,y-2,z+end,.13,4.2);sphere('#fff0c3',x,y+.16,z+end,.21,.21,.21);}
   const shape=new THREE.Shape();shape.moveTo(-.42,0);shape.lineTo(.42,0);shape.quadraticCurveTo(.08,-.9,0,-.95);shape.quadraticCurveTo(-.08,-.9,-.42,0);
   const geometry=new THREE.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelSize:.025,bevelThickness:.018,bevelSegments:2,steps:1,curveSegments:8});
   for(let i=0;i<10;i++){const t=(i+.5)/10,flag=mesh(geometry,['#f989b8','#ffe28c','#a5e1d3','#bba0ea'][i%4],x,y-1.2*Math.sin(t*Math.PI),z+t*length);flag.rotation.y=Math.PI/2;animated.push({kind:'pennant',mesh:flag,phase:i*.7+z});}
 }
 if(round===0){
   for(const [index,ratio] of [.14,.46,.72,.94].entries()){
    const z=firstZ+courseLength*ratio,y=trackHeight(z),side=index%2?1:-1;
    spectatorTerrace(side*23,y-1.4,z,side);pennants(-side*19,y+4.1,z-7,14);
   }
 }else{
   spectatorTerrace(-27,-1,0,-1);spectatorTerrace(27,-1,0,1);pennants(-23,5,-17,12);pennants(23,5,6,12);
 }
 // A toy landscape surrounds every arena, with silhouettes visible above the horizon.
 function tree(x,y,z,size=1,color='#b2eb43'){
   puff('#e6bb82',x,y+size,z,.24*size,1.4*size,.24*size);
   for(const [dx,dy,dz,r] of [[0,2.7,0,1.25],[-.75,2.15,.05,1],[.75,2.2,.1,1]])puff(color,x+dx*size,y+dy*size,z+dz*size,r*size,r*size,r*size);
   puff('#d9eea4',x-.3*size,y+3.4*size,z-.32*size,.43*size,.35*size,.4*size);
 }
 const mountainMaterials=new Map(),mountainPoints=Array.from({length:33},(_,i)=>{const t=i/32;return new THREE.Vector2(Math.pow(Math.cos(t*Math.PI/2),.7),t);}),mountainGeometry=new THREE.LatheGeometry(mountainPoints,40);
 function mountain(x,z,height,radius,color){
   if(!mountainMaterials.has(color)){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,1024,512);
    const glaze=ctx.createLinearGradient(0,0,0,512);glaze.addColorStop(0,'rgba(255,255,255,.2)');glaze.addColorStop(.5,'rgba(255,255,255,.04)');glaze.addColorStop(1,'rgba(125,69,158,.1)');ctx.fillStyle=glaze;ctx.fillRect(0,0,1024,512);
    for(const [y,width,tint] of [[383,16,'#fff0d8'],[404,8,'#eaa0c5'],[425,5,'#fff6e2']]){ctx.fillStyle=tint;ctx.fillRect(0,y,1024,width);}
    const frost=(offset,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1024,0);for(let px=1024;px>=0;px-=4){const a=px/1024*Math.PI*2;ctx.lineTo(px,150+Math.sin(a*6)*16+Math.sin(a*11)*5+offset);}ctx.closePath();ctx.fill();};
    frost(8,'#f1b8cc');frost(0,'#fff8e8');
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const result=foamMaterial('#ffffff',.9).clone();result.map=map;result.bumpScale=.015;mountainMaterials.set(color,result);
   }
   const m=mesh(mountainGeometry,mountainMaterials.get(color),x,-12,z,radius,height,radius);m.userData.ownedMaterial=true;m.receiveShadow=false;
 }
 function windmill(x,y,z,size=1){const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);cylinder('#f8e8c7',0,2,0,.38,4,g);const wheel=new THREE.Group();wheel.position.set(0,4,0);g.add(wheel);for(let i=0;i<5;i++){const a=i*Math.PI*2/5,petal=sphere(['#ff92bf','#ffe38a','#97dfd2','#bfa4ec','#ffb88e'][i],Math.sin(a)*1.25,Math.cos(a)*1.25,0,.64,1.2,.22,wheel);petal.rotation.z=-a;}sphere('#fff4dc',0,0,.26,.43,.43,.3,wheel);animated.push({kind:'windmill',mesh:wheel});}
 function candyArch(x,y,z,size=1){const points=Array.from({length:25},(_,i)=>{const a=i*Math.PI/24;return new THREE.Vector3(Math.cos(a)*3.4,Math.sin(a)*4,0);}),g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,.48,12,false),'#ffc3d9',0,0,0,1,1,1,g);for(let i=0;i<9;i++){const a=i*Math.PI/8;sphere('#fff2d7',Math.cos(a)*3.4,Math.sin(a)*4,0,.49,.49,.49,g);}}
 const islandCount=round===0?12:6;
 for(let i=0;i<islandCount;i++){
   const side=i%2?1:-1,angle=i*Math.PI*2/islandCount,cx=round===0?side*(45+i%3*7):Math.sin(angle)*53,z=round===0?firstZ-20+Math.floor(i/2)*(courseLength+35)/5:Math.cos(angle)*53;
   const height=16+i%3,rx=25,rz=round===0?27:25,ground=(x,zz)=>-12+height*Math.sqrt(Math.max(0,1-(x-cx)**2/(rx*rx)-(zz-z)**2/(rz*rz)));
   puff(round===2?(i%2?'#e4c5e9':'#d9e9b5'):(i%3?'#b7e879':'#c9ee93'),cx,-12,z,rx,height,rz);
   puff('#daefa5',cx+side*10,-13,z+6,21,height*.85,22);
   mountain(round===0?side*(87+i%3*10):Math.sin(angle)*95,round===0?z+16:Math.cos(angle)*95,39+i%3*7,27+i%3*3,(round===2?['#f3cf9b','#cab7e9','#f1bdcf']:['#eeb1d0','#bca9e8','#f2b4c1'])[i%3]);
   const tx=cx-side*8,tx2=cx+side*5;tree(tx,ground(tx,z),z,1.35,i%3?'#a6dc73':'#9adcc1');tree(tx2,ground(tx2,z+10),z+10,1.65,i%2?'#b3df83':'#f3b5d4');
   if(i%4===0){const wx=cx-side*5;windmill(wx,ground(wx,z+11),z+11,1.1);}else if(i%4===2){const ax=cx+side*9;candyArch(ax,ground(ax,z-8),z-8,1.05);}
   // Flowers, glossy jelly pebbles, and tiny leaves are instanced by color.
   for(let k=0;k<3;k++){
    const x=cx-side*(10-k*4),zz=z-8+k*4,gy=ground(x,zz);
    puff(k%2?'#a1d767':'#94d9c9',x,gy+.22,zz,.8,.43,.7);puff('#83b465',x,gy+.7,zz,.07,.64,.07);
    for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;puff(i%2?'#ffe89d':'#ffb5dc',x+Math.cos(a)*.32,gy+1.3+Math.sin(a)*.32,zz,.25,.25,.13);}
    puff('#ffbf48',x,gy+1.3,zz+.12,.18,.18,.14);
   }
 }
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,x=round===0?(i%2?1:-1)*(55+i%3*15):Math.sin(angle)*72,z=round===0?firstZ+courseLength*i/7:Math.cos(angle)*72,y=round===0?29+trackHeight(z)*.45+i%3*7:30+i%3*7;
   const cloud=new THREE.Group();world.add(cloud);cloud.position.set(x,y,z);
   for(const [dx,dy,dz,s] of [[-4,0,0,3],[0,1.4,0,4.1],[4.2,.1,0,3.1],[-1.6,-.65,1,3.3],[2.2,-.5,1,2.6]]){const puff=sphere('#fffef5',dx,dy,dz,s,s*.78,s*.72,cloud);puff.receiveShadow=false;}animated.push({kind:'cloud',mesh:cloud,x});
 }
 for(const [color,puffs] of batches){
  const instances=new THREE.InstancedMesh(geometries.sphere,foamMaterial(color,.88),puffs.length);instances.receiveShadow=true;
  puffs.forEach((p,i)=>{transform.position.set(p.x,p.y,p.z);transform.scale.set(p.sx,p.sy,p.sz);transform.updateMatrix();instances.setMatrixAt(i,transform.matrix);});instances.instanceMatrix.needsUpdate=true;instances.computeBoundingSphere();world.add(instances);
 }
 return {update(time){for(const a of animated){if(a.kind==='candyWheel')a.mesh.rotation.z=time*.24+a.phase;if(a.kind==='carousel')a.mesh.rotation.y=time*.18+a.phase;if(a.kind==='bee'){a.mesh.position.y=a.y+Math.sin(time*.8+a.phase)*.65;a.mesh.rotation.z=Math.sin(time*.7+a.phase)*.045;}if(a.kind==='windmill')a.mesh.rotation.z=-time*.35;if(a.kind==='cloud')a.mesh.position.x=a.x+Math.sin(time*.06+a.x)*2;if(a.kind==='tree')a.mesh.rotation.z=Math.sin(time*.8+a.phase)*.035;if(a.kind==='pennant'){a.mesh.rotation.x=Math.sin(time*1.9+a.phase)*.16;a.mesh.rotation.y=Math.PI/2+Math.sin(time*1.3+a.phase)*.08;}if(a.kind==='balloon'){a.mesh.position.y=a.y+Math.sin(time*.5+a.y)*.5;a.mesh.rotation.z=Math.sin(time*.3+a.y)*.04;}if(a.kind==='pad')a.mesh.position.y=a.y+Math.sin(time*6)*.06;if(a.kind==='pendulum'){// Keep the visual ball aligned with the collision position.
     const x=pendulumX(time,a.phase);a.mesh.position.x=x;a.mesh.rotation.z=0;
   }}}};
}
