import * as THREE from './vendor/three.module.js';
import {PROFILE,RACE_CHECKPOINTS,trackHeight,LAUNCHERS,PENDULUMS,pendulumX} from './simulation.mjs';
import {softBox} from './soft-shapes.mjs';
import {foamMaterial} from './foam.mjs';
let sky;
export function skyTexture(){
 if(sky)return sky;
 // A complete panorama keeps the horizon and high clouds anchored during an orbit.
 const canvas=document.createElement('canvas');
 canvas.width=2048;
 canvas.height=1024;
 const ctx=canvas.getContext('2d');
 const gradient=ctx.createLinearGradient(0,0,0,1024);
 for(const [stop,color] of [[0,'#278bfb'],[.33,'#18bbf1'],[.51,'#a4eff7'],[.66,'#b7dcf9'],[1,'#8bccec']])gradient.addColorStop(stop,color);
 ctx.fillStyle=gradient;
 ctx.fillRect(0,0,2048,1024);
 const sunlight=ctx.createRadialGradient(530,320,2,530,320,155);
 sunlight.addColorStop(0,'rgba(255,252,202,.88)');
 sunlight.addColorStop(.13,'rgba(255,246,206,.56)');
 sunlight.addColorStop(.42,'rgba(255,248,221,.12)');
 sunlight.addColorStop(1,'rgba(255,250,222,0)');
 ctx.fillStyle=sunlight;
 ctx.fillRect(360,150,340,340);
 // Scalloped banks are periodic at the panorama seam.
 for(const [base,amplitude,color] of [[482,20,'#d4f3fc'],[496,15,'#edf9ff']]){
  const bank=ctx.createLinearGradient(0,base,0,535);
  bank.addColorStop(0,color);
  bank.addColorStop(1,color+'00');
  ctx.fillStyle=bank;
  ctx.beginPath();
  ctx.moveTo(0,535);
  for(let x=0;x<=2048;x+=2){
   const angle=x/2048*Math.PI*2;
   const crest=Math.abs(Math.sin(angle*11+.55*Math.sin(angle*3)));
   ctx.lineTo(x,base-amplitude*Math.sqrt(crest)-Math.sin(angle*4)*5);
  }
  ctx.lineTo(2048,535);
  ctx.fill();
 }
 sky=new THREE.CanvasTexture(canvas);
 sky.colorSpace=THREE.SRGBColorSpace;
 sky.mapping=THREE.EquirectangularReflectionMapping;
 return sky;
}
export function buildScenery(c,round){
 const {world,mesh,box,sphere,cylinder,material,geometries}=c;const animated=[];
 const firstSceneryChild=world.children.length;
 const firstZ=PROFILE[0][0],lastZ=PROFILE.at(-1)[1],courseLength=lastZ-firstZ;
 const batches=new Map(),transform=new THREE.Object3D();
 // Small plants and clouds share geometry and batches, keeping the vista inexpensive.
 function puff(color,x,y,z,sx,sy,sz){
  if(!batches.has(color))batches.set(color,[]);batches.get(color).push({x,y,z,sx,sy,sz});
 }
 function beam(a,b,r,color,parent=world){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5);const m=cylinder(color,mid.x,mid.y,mid.z,r,delta.length(),parent);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return m;}
 function flag(x,y,z,color){
   cylinder('#905ace',x,y+.04,z,.25,.26);
   beam([x,y-.07,z],[x,y+3.5,z],.075,'#fff9e2');
   const yaw=Math.sign(x)*.25,reach=-Math.sign(x)*.55;
   const cloth=box(color,x+Math.cos(yaw)*reach,y+3,z-Math.sin(yaw)*reach,1.18,.7,.07);
   cloth.rotation.y=yaw;
 }
 function balloon(x,y,z,color,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);sphere(color,0,0,0,2.2,2.8,2.2,g);for(let i=0;i<6;i++){const a=i*Math.PI/3,points=Array.from({length:17},(_,j)=>{const p=j*Math.PI/16;return new THREE.Vector3(Math.sin(p)*Math.cos(a)*2.22,Math.cos(p)*2.82,Math.sin(p)*Math.sin(a)*2.22);});mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,.035,6,false),'#fff6df',0,0,0,1,1,1,g);}
   box('#fbc96f',0,-3.4,0,1.15,.65,1,g);for(const x of [-.45,.45])beam([x,-2.5,0],[x,-3.15,0],.04,'#d3ad78',g);animated.push({kind:'balloon',mesh:g,y});}
 const deckMaterials=new Map();
 function surfaceMaterial(color){
   if(deckMaterials.has(color))return deckMaterials.get(color);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.fillStyle=color;ctx.fillRect(0,0,512,512);
   const g=ctx.createLinearGradient(0,0,512,0);g.addColorStop(0,'rgba(29,41,95,.08)');g.addColorStop(.14,'rgba(255,255,255,.015)');g.addColorStop(.45,'rgba(255,255,255,.035)');g.addColorStop(.86,'rgba(255,255,255,.015)');g.addColorStop(1,'rgba(29,41,95,.08)');ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
   ctx.lineWidth=2;ctx.strokeStyle='rgba(32,60,104,.12)';ctx.strokeRect(10,10,492,492);
   ctx.strokeStyle='rgba(255,255,255,.36)';ctx.setLineDash([5,6]);ctx.strokeRect(16,16,480,480);ctx.setLineDash([]);
   for(let y=128;y<512;y+=128){ctx.strokeStyle='rgba(32,60,104,.09)';ctx.beginPath();ctx.moveTo(10,y);ctx.lineTo(502,y);ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.14)';ctx.beginPath();ctx.moveTo(10,y+2);ctx.lineTo(502,y+2);ctx.stroke();}
   // Broad printed dashes stay clean at distance, instead of subpixel speckle.
   ctx.strokeStyle='rgba(255,255,255,.065)';ctx.lineWidth=10;ctx.lineCap='round';for(let i=0;i<10;i++){const x=48+(i*137)%395,y=48+(i*83)%405;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+22,y-12);ctx.stroke();}
   const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;const result=foamMaterial('#ffffff',.74).clone();result.map=map;deckMaterials.set(color,result);return result;
 }
 if(round===0){
  const arrowPlacements=[];
  const deckColors=['#12b9ef','#fa32aa','#9b43ed','#ffd12e'];
  PROFILE.forEach(([a,b,ya,yb,w],i)=>{
   const geo=softBox(w,1.1,b-a,.36).clone();geo.userData.shared=false;const vertices=geo.attributes.position;for(let j=0;j<vertices.count;j++)vertices.setY(j,vertices.getY(j)+(yb-ya)/(b-a)*vertices.getZ(j));vertices.needsUpdate=true;geo.computeVertexNormals();
   const zone=Math.min(3,Math.floor(((a+b)/2-firstZ)/courseLength*4)),m=mesh(geo,surfaceMaterial(deckColors[zone]),0,(ya+yb)/2-.55,(a+b)/2);m.castShadow=true;m.userData.ownedMaterial=true;
   const slope=Math.atan2(yb-ya,b-a);
   // Darker side trim and pale top piping give the inflatable deck a readable edge.
   for(const x of [-w/2+.16,w/2-.16]){beam([x,ya-.67,a+.3],[x,yb-.67,b-.3],.15,'#7950ba');beam([x,ya-.12,a+.3],[x,yb-.12,b-.3],.065,'#e6fbff');}
   // Both sides of each joined deck use the same anchor at the seam. Wider
   // decks turn inward just before a narrower one; gaps have capped ends.
   const previous=PROFILE[i-1],next=PROFILE[i+1];
   const meetsPrevious=previous?.[1]===a,meetsNext=next?.[0]===b;
   const inset=.58,radius=w/2-inset;
   const startRadius=meetsPrevious?Math.min(previous[4],w)/2-inset:radius;
   const endRadius=meetsNext?Math.min(next[4],w)/2-inset:radius;
   const startZ=meetsPrevious?a:a+.52,endZ=meetsNext?b:b-.52;
   const knots=[[startZ,startRadius]];
   if(startRadius!==radius)knots.push([a+2.2,radius]);
   if(endRadius!==radius)knots.push([b-2.2,radius]);
   knots.push([endZ,endRadius]);
   for(const side of [-1,1]){
     function post(z,r){
       const x=side*r,y=trackHeight(z);
       cylinder('#ffbf27',x,y+.29,z,.28,1.02);
       sphere('#ffe983',x,y+.80,z,.29,.15,.29);
     }
     if(!meetsPrevious)post(startZ,startRadius);
     for(let k=1;k<knots.length;k++){
       const [z0,r0]=knots[k-1],[z1,r1]=knots[k];
       const y0=trackHeight(z0),y1=trackHeight(z1);
       for(const [lift,thickness,color] of [[.68,.22,'#ffd12e'],[.25,.16,'#ffb921']]){
         beam([side*r0,y0+lift,z0],[side*r1,y1+lift,z1],thickness,color);
       }
       const spans=Math.ceil((z1-z0)/6.5);
       for(let n=1;n<=spans;n++)post(z0+(z1-z0)*n/spans,r0+(r1-r0)*n/spans);
     }
   }
   for(let z=a+3;z<b-1;z+=5){
    for(const x of [-w*.3,w*.3])arrowPlacements.push({x,y:trackHeight(z)+.025,z,slope});
   }
   if(i%2===0)for(const x of [-w/2+.65,w/2-.65]){const z=(a+b)/2,y=trackHeight(z);cylinder('#f2ddbc',x,y/2-4,z,.4,y+8);cylinder('#b58cde',x,y-1,z,.75,.35);}
  });
  // A single decal batch faces upward and follows each ramp. It does not cast a floating shadow.
  const arrow=new THREE.Shape();
  arrow.moveTo(-1,.12);
  arrow.quadraticCurveTo(-1.04,.23,-.88,.29);
  arrow.lineTo(0,-.26);
  arrow.lineTo(.88,.29);
  arrow.quadraticCurveTo(1.04,.23,1,.12);
  arrow.lineTo(.14,-.58);
  arrow.quadraticCurveTo(0,-.69,-.14,-.58);
  arrow.closePath();
  const arrowGeometry=new THREE.ShapeGeometry(arrow,5);
  arrowGeometry.rotateX(-Math.PI/2);
  const markings=new THREE.InstancedMesh(arrowGeometry,material('#e9fff6'),arrowPlacements.length);
  arrowPlacements.forEach(({x,y,z,slope},index)=>{
   transform.position.set(x,y,z);
   transform.scale.setScalar(1);
   transform.rotation.set(-slope,0,0);
   transform.updateMatrix();
   markings.setMatrixAt(index,transform.matrix);
  });
  transform.rotation.set(0,0,0);
  markings.receiveShadow=true;
  world.add(markings);
  for(const z of RACE_CHECKPOINTS){const segment=PROFILE.find(p=>z>=p[0]&&z<=p[1]);if(!segment)continue;const y=trackHeight(z),w=segment[4];box('#fff5d5',0,y+.035,z,w-.5,.035,.25);flag(-w/2+1.02,y,z,'#fa32aa');flag(w/2-1.02,y,z,'#9b43ed');}
  for(const p of LAUNCHERS){const y=trackHeight(p.z);cylinder('#6c4bb3',p.x,y+.08,p.z,p.r,.16);cylinder('#fa32aa',p.x,y+.18,p.z,p.r*.85,.12);const pad=mesh(geometries.ring,'#fff4ac',p.x,y+.3,p.z,1.05,1.05,1.05);pad.rotation.x=Math.PI/2;animated.push({kind:'pad',mesh:pad,y:y+.3});for(let k=0;k<3;k++){const arr=box('#fff4c1',p.x,y+.23,p.z+(k-1)*.45,.45,.05,.15);arr.rotation.y=Math.PI/4;}}
  for(const p of PENDULUMS){
   const y=trackHeight(p.z);
   const width=(PROFILE.find(s=>p.z>=s[0]&&p.z<=s[1])?.[4]??30)/2-.76;
   for(const x of [-width,width]){
    beam([x,y,p.z],[x,y+10,p.z],.32,'#9054dc');
    cylinder('#ffcc33',x,y+.55,p.z,.56,1.1);
    sphere('#ffda49',x,y+10,p.z,.53,.53,.53);
   }
   beam([-width,y+10,p.z],[width,y+10,p.z],.35,'#ffdc62');
   const carriage=new THREE.Group();
   world.add(carriage);
   carriage.position.set(0,y+9,p.z);
   box('#7d42bd',0,.95,0,1.38,1.1,1,carriage);
   sphere('#fff5be',0,.95,-.52,.25,.25,.085,carriage);
   beam([0,.44,0],[0,-6.1,0],.095,'#ece3ff',carriage);
   const canvas=document.createElement('canvas');
   canvas.width=1024;canvas.height=512;
   const ctx=canvas.getContext('2d');
   const panels=['#fc348f','#ffd544','#28cfc4','#fff2ce','#7c5bed','#ff9249','#fff2ce','#13baf0'];
   panels.forEach((color,index)=>{
    const x=index*128;
    ctx.fillStyle=color;ctx.fillRect(x,0,128,512);
    const weld=ctx.createLinearGradient(x,0,x+128,0);
    weld.addColorStop(0,'rgba(64,28,109,.23)');weld.addColorStop(.04,'rgba(255,255,255,.14)');weld.addColorStop(.12,'rgba(255,255,255,0)');weld.addColorStop(1,'rgba(64,28,109,.08)');
    ctx.fillStyle=weld;ctx.fillRect(x,0,128,512);
   });
   for(const top of [0,474]){ctx.fillStyle='#fff0bc';ctx.fillRect(0,top,1024,38);}
   const ballMaterial=foamMaterial('#ffffff',.62).clone();
   ballMaterial.map=new THREE.CanvasTexture(canvas);
   ballMaterial.map.colorSpace=THREE.SRGBColorSpace;
   const ball=mesh(geometries.sphere,ballMaterial,0,-7.3,0,1.45,1.45,1.45,carriage);
   ball.userData.ownedMaterial=true;
   cylinder('#ffcf45',0,-5.9,0,.22,.18,carriage);
   animated.push({kind:'pendulum',mesh:carriage,ball,phase:p.phase});
  }
  for(let i=0;i<6;i++){const z=firstZ+courseLength*(i+.5)/6;balloon((i%2?1:-1)*43,trackHeight(z)+17+(i%3)*3,z,['#fa49b1','#ffd12e','#9758e8','#36d8bc'][i%4],.85);}
 }else{
  // Distinct toy sets frame each arena while keeping every decorative object
  // outside the playable rim and its falling paths.
  function candyWheel(x,y,z,angle){
   const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=angle;world.add(g);
   cylinder('#fff1d4',0,-1.4,0,.26,5,g);const wheel=new THREE.Group();g.add(wheel);
   for(let k=0;k<6;k++){const a=k*Math.PI/3,p=sphere(k%2?'#fc65b5':'#36d8bc',Math.sin(a)*.94,Math.cos(a)*.94,0,.68,1.2,.31,wheel);p.rotation.z=-a;}
   sphere('#ffe99e',0,0,.3,.48,.48,.25,wheel);animated.push({kind:'candyWheel',mesh:wheel,phase:angle});
  }
  function cloudPlinth(x,y,z,scale=1){
   for(const [dx,dz,r] of [[-1.9,0,1.8],[0,0,2.6],[1.9,0,1.8],[-.8,1.2,1.6],[1.1,1.2,1.6]])puff('#fff5e9',x+dx*scale,y,z+dz*scale,r*scale,.7*scale,r*scale);
   puff(round===1?'#a16de0':'#edb841',x,y-.85*scale,z,2.6*scale,1.3*scale,2.1*scale);
  }
  if(round===1){
   // A candy fairground: striped pavilions and spinning sweet-shop pinwheels.
   const roofPoints=[[0,0],[3.3,0],[3.55,.2],[3.3,.5],[2.6,.85],[1.9,1.4],[1.05,2.25],[.4,2.75],[0,2.82]].map(p=>new THREE.Vector2(...p));
   const roofGeometry=new THREE.LatheGeometry(new THREE.SplineCurve(roofPoints).getPoints(72).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),64);
   for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.45,x=Math.sin(a)*36,z=Math.cos(a)*36,y=-.4+(i%2)*2,g=new THREE.Group();g.position.set(x,y,z);world.add(g);cloudPlinth(x,y-1.5,z,1.5);
    cylinder('#9b43ed',0,-.4,0,3.8,.8,g);cylinder('#ffe7af',0,.08,0,3.65,.25,g);
    for(let k=0;k<6;k++){const t=k*Math.PI/3;cylinder('#fff5dc',Math.sin(t)*2.9,2,Math.cos(t)*2.9,.15,3.9,g);sphere(k%2?'#fa5ab8':'#36d8bc',Math.sin(t)*3.1,4,Math.cos(t)*3.1,.7,.55,.7,g);}
    mesh(roofGeometry,i%2?'#36d8bc':'#fa5ab8',0,4.1,0,1,1,1,g);sphere('#ffe797',0,7,0,.35,.5,.35,g);
    const carousel=new THREE.Group();carousel.position.y=.17;g.add(carousel);
    for(let k=0;k<4;k++){const t=k*Math.PI/2,seat=new THREE.Group();seat.position.set(Math.sin(t)*1.8,0,Math.cos(t)*1.8);seat.rotation.y=t;carousel.add(seat);box(['#ffd12e','#9b43ed','#fa5ab8','#36d8bc'][k],0,.35,0,1.15,.65,.95,seat);sphere('#fff3d6',0,.84,.15,.36,.5,.35,seat);}
    animated.push({kind:'carousel',mesh:carousel,phase:i});
   }
   for(let i=0;i<6;i++){const a=i*Math.PI/3,x=Math.sin(a)*25,z=Math.cos(a)*25;cloudPlinth(x,-1.12,z,.85);candyWheel(x,3.1,z,a);}
  }else{
   // Honeycomb Heights floats through a warm cloud garden. Its distant bees
   // are plush decorative balloons, never obstacles in a contestant's path.
   function beeBalloon(x,y,z,phase){
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=-phase;world.add(g);
    sphere('#ffd12e',0,0,0,1.28,.98,1.8,g);
    for(const zz of [-.65,.1,.8]){const section=Math.sqrt(1-zz*zz/(1.8*1.8));mesh(geometries.ring,'#704b82',0,0,zz,1.28*section*.93,.98*section*.93,.8,g);}
    for(const side of [-1,1]){const wing=sphere('#fff8e8',side*1.14,.8,-.2,.85,.2,1.05,g);wing.rotation.z=side*.35;partEyes(side);}
    function partEyes(side){sphere('#69516d',side*.38,.22,1.68,.12,.16,.08,g);sphere('#fff7e8',side*.38-.035,.28,1.735,.035,.04,.02,g);beam([side*.38,.78,1],[side*.55,1.35,1.1],.07,'#a16c83',g);sphere('#ffc6df',side*.55,1.35,1.1,.15,.15,.15,g);}
    animated.push({kind:'bee',mesh:g,y,phase});
   }
   const hiveProfile=new THREE.SplineCurve([[0,0],[1.6,0],[1.9,.3],[1.9,.7],[1.7,1.1],[1.55,1.6],[1.3,2.15],[.95,2.6],[.5,2.9],[0,3]].map(p=>new THREE.Vector2(...p)));
   const hiveGeometry=new THREE.LatheGeometry(hiveProfile.getPoints(72).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),64);
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.25,r=34,x=Math.sin(a)*r,z=Math.cos(a)*r,y=3+(i%3)*3;cloudPlinth(x,y,z,1.55);
    const hive=mesh(hiveGeometry,'#ffc533',x,y+.4,z,1,1,1);for(const [yy,rr] of [[.8,1.84],[1.45,1.62],[2.05,1.31]]){const band=mesh(geometries.ring,'#ffe273',x,y+yy,z,rr,rr,rr);band.rotation.x=Math.PI/2;}
    const entry=sphere('#bb7b7d',x,y+.85,z+1.83,.36,.43,.08);
    for(let k=0;k<3;k++){const angle=a+k*2.1;const fx=x+Math.sin(angle)*2.8,fz=z+Math.cos(angle)*2.8;puff('#78d85b',fx,y+.55,fz,.8,.37,.65);puff('#78bd50',fx,y+.94,fz,.07,.38,.07);for(let j=0;j<5;j++){const t=j*Math.PI*2/5;puff('#fc70c2',fx+Math.sin(t)*.33,y+1.2+Math.cos(t)*.33,fz,.25,.25,.15);}puff('#ffd12e',fx,y+1.2,fz+.12,.2,.2,.16);}
    if(i%2===0)beeBalloon(x*1.3,y+9,z*1.3,a);
   }
  }
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.8;balloon(Math.sin(a)*48,15+i%2*6,Math.cos(a)*48,round===1?['#fa49b1','#36d8bc'][i%2]:['#ffd12e','#a568e4'][i%2],.8);}
 }
 function pennants(x,z,length,ground){
   const low=ground(x,z),high=ground(x,z+length);
   const tieHeight=t=>low+(high-low)*t+3.9-.72*Math.sin(Math.PI*t);
   const line=new THREE.CatmullRomCurve3(Array.from({length:25},(_,i)=>{
     const t=i/24;
     return new THREE.Vector3(x,tieHeight(t),z+length*t);
   }));
   mesh(new THREE.TubeGeometry(line,32,.045,6,false),'#fff4d9',0,0,0);
   for(const end of [0,1]){
     const pz=z+end*length,base=ground(x,pz);
     cylinder('#9257be',x,base-.20,pz,.39,.85);
     cylinder('#ffc46d',x,base+1.92,pz,.14,4.14);
     sphere('#fff0c3',x,tieHeight(end)+.12,pz,.21,.21,.21);
   }
   const shape=new THREE.Shape();
   shape.moveTo(-.45,0);shape.lineTo(.45,0);
   shape.quadraticCurveTo(.08,-.9,0,-.95);shape.quadraticCurveTo(-.08,-.9,-.45,0);
   const geo=new THREE.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelSize:.025,bevelThickness:.018,bevelSegments:4,steps:1,curveSegments:16});
   for(let i=0;i<10;i++){
     const t=(i+.5)/10,at=line.getPoint(t),tangent=line.getTangent(t);
     const flag=mesh(geo,['#fa49b1','#ffd12e','#36d8bc','#9b43ed'][i%4],at.x,at.y,at.z);
     // The local X axis is the sewn edge. Flap only around this axis so the
     // entire top edge stays on the sloped cord throughout the animation.
     flag.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),-Math.PI/2);
     flag.rotateZ(Math.atan2(tangent.y,tangent.z));
     animated.push({kind:'pennant',mesh:flag,base:flag.quaternion.clone(),phase:i*.7+z});
   }
 }
 // A toy landscape surrounds every arena, with silhouettes visible above the horizon.
 function tree(x,y,z,size=1,color='#a3e848'){
   puff('#e6bb82',x,y+size,z,.24*size,1.4*size,.24*size);
   for(const [dx,dy,dz,r] of [[0,2.7,0,1.25],[-.75,2.15,.05,1],[.75,2.2,.1,1]])puff(color,x+dx*size,y+dy*size,z+dz*size,r*size,r*size,r*size);
   puff('#d3f58a',x-.3*size,y+3.4*size,z-.32*size,.43*size,.35*size,.4*size);
 }
 const mountainMaterials=new Map(),mountainPoints=Array.from({length:33},(_,i)=>{const t=i/32;return new THREE.Vector2(Math.pow(Math.cos(t*Math.PI/2),.7),t);}),mountainGeometry=new THREE.LatheGeometry(mountainPoints,64);
 function mountain(x,z,height,radius,color){
   if(!mountainMaterials.has(color)){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,1024,512);
    const glaze=ctx.createLinearGradient(0,0,0,512);glaze.addColorStop(0,'rgba(255,255,255,.06)');glaze.addColorStop(.5,'rgba(255,255,255,.015)');glaze.addColorStop(1,'rgba(125,69,158,.1)');ctx.fillStyle=glaze;ctx.fillRect(0,0,1024,512);
    for(const [y,width,tint] of [[383,16,'#fff0d8'],[404,8,'#eaa0c5'],[425,5,'#fff6e2']]){ctx.fillStyle=tint;ctx.fillRect(0,y,1024,width);}
    const frost=(offset,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(1024,0);for(let px=1024;px>=0;px-=4){const a=px/1024*Math.PI*2;ctx.lineTo(px,150+Math.sin(a*6)*16+Math.sin(a*11)*5+offset);}ctx.closePath();ctx.fill();};
    frost(8,'#e98fb7');frost(0,'#fffaf4');
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const result=foamMaterial('#ffffff',.9).clone();result.map=map;result.bumpScale=.015;mountainMaterials.set(color,result);
   }
   const m=mesh(mountainGeometry,mountainMaterials.get(color),x,-12,z,radius,height,radius);m.userData.ownedMaterial=true;m.receiveShadow=false;m.castShadow=false;
 }
 function windmill(x,y,z,size=1){const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);cylinder('#f8e8c7',0,2,0,.38,4,g);const wheel=new THREE.Group();wheel.position.set(0,4,0);g.add(wheel);for(let i=0;i<5;i++){const a=i*Math.PI*2/5,petal=sphere(['#fa49b1','#ffd12e','#36d8bc','#9b43ed','#ff9554'][i],Math.sin(a)*1.25,Math.cos(a)*1.25,0,.64,1.2,.22,wheel);petal.rotation.z=-a;}sphere('#fff4dc',0,0,.26,.43,.43,.3,wheel);animated.push({kind:'windmill',mesh:wheel});}
 function candyArch(x,y,z,size=1){const points=Array.from({length:25},(_,i)=>{const a=i*Math.PI/24;return new THREE.Vector3(Math.cos(a)*3.4,Math.sin(a)*4,0);}),g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(size);world.add(g);mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,.48,12,false),'#fa71bd',0,0,0,1,1,1,g);for(let i=0;i<9;i++){const a=i*Math.PI/8;sphere('#fff2d7',Math.cos(a)*3.4,Math.sin(a)*4,0,.49,.49,.49,g);}}
 const islandCount=round===0?12:6;
 for(let i=0;i<islandCount;i++){
   const side=i%2?1:-1,angle=i*Math.PI*2/islandCount,cx=round===0?side*(45+i%3*7):Math.sin(angle)*53,z=round===0?firstZ-20+Math.floor(i/2)*(courseLength+35)/5:Math.cos(angle)*53;
   const height=16+i%3,rx=25,rz=round===0?27:25,ground=(x,zz)=>-12+height*Math.sqrt(Math.max(0,1-(x-cx)**2/(rx*rx)-(zz-z)**2/(rz*rz)));
   puff(round===2?(i%2?'#bc8ee4':'#b9e972'):(i%3?'#a3e848':'#b6ee66'),cx,-12,z,rx,height,rz);
   puff('#c2ee83',cx+side*10,-13,z+6,21,height*.85,22);
   // Anchor both feet to this island's sampled surface; a horizontal string
   // at a guessed height left the old stands hanging beyond the course.
   if(round===0?i%3===1:i===1||i===4)pennants(cx-side*13,z-5,10,ground);
   mountain(round===0?side*(87+i%3*10):Math.sin(angle)*95,round===0?z+16:Math.cos(angle)*95,39+i%3*7,27+i%3*3,(round===2?['#edbd70','#b193e1','#ef9bc1']:['#ef8cba','#a88ae0','#f099af'])[i%3]);
   const tx=cx-side*8,tx2=cx+side*5;tree(tx,ground(tx,z),z,1.35,i%3?'#8ad94e':'#5dd8a9');tree(tx2,ground(tx2,z+10),z+10,1.65,i%2?'#9fe358':'#f48fc7');
   if(i%4===0){const wx=cx-side*5;windmill(wx,ground(wx,z+11),z+11,1.1);}else if(i%4===2){const ax=cx+side*9;candyArch(ax,ground(ax,z-8),z-8,1.05);}
   // Flowers, glossy jelly pebbles, and tiny leaves are instanced by color.
   for(let k=0;k<3;k++){
    const x=cx-side*(10-k*4),zz=z-8+k*4,gy=ground(x,zz);
    puff(k%2?'#87d447':'#42cfa8',x,gy+.22,zz,.8,.43,.7);puff('#83b465',x,gy+.7,zz,.07,.64,.07);
    for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;puff(i%2?'#ffe89d':'#fa7bc8',x+Math.cos(a)*.32,gy+1.3+Math.sin(a)*.32,zz,.25,.25,.13);}
    puff('#ffbf48',x,gy+1.3,zz+.12,.18,.18,.14);
   }
 }
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,x=round===0?(i%2?1:-1)*(55+i%3*15):Math.sin(angle)*72,z=round===0?firstZ+courseLength*i/7:Math.cos(angle)*72,y=round===0?29+trackHeight(z)*.45+i%3*7:30+i%3*7;
   const cloud=new THREE.Group();world.add(cloud);cloud.position.set(x,y,z);
   for(const [dx,dy,dz,s] of [[-4,0,0,3],[0,1.4,0,4.1],[4.2,.1,0,3.1],[-1.6,-.65,1,3.3],[2.2,-.5,1,2.6]]){const puff=sphere('#fffef5',dx,dy,dz,s,s*.78,s*.72,cloud);puff.receiveShadow=false;puff.castShadow=false;}animated.push({kind:'cloud',mesh:cloud,x});
 }
 const detailGeometry=new THREE.SphereGeometry(1,14,10);
 for(const [color,puffs] of batches){
   for(const large of [false,true]){
     const members=puffs.filter(p=>(Math.max(p.sx,p.sy,p.sz)>4)===large);
     if(!members.length)continue;
     const instances=new THREE.InstancedMesh(large?geometries.sphere:detailGeometry,foamMaterial(color,.88),members.length);
     instances.receiveShadow=true;
     members.forEach((p,i)=>{transform.position.set(p.x,p.y,p.z);transform.scale.set(p.sx,p.sy,p.sz);transform.updateMatrix();instances.setMatrixAt(i,transform.matrix);});
     instances.computeBoundingSphere();world.add(instances);
   }
 }
 // Posts, rail fittings and trim retain their transforms and shared materials.
 // Keep each batch local so a distant stretch of track can be culled as a unit.
 const moving=new Set(animated.map(item=>item.mesh));
 const fixtures=new Map();
 for(const item of world.children.slice(firstSceneryChild)){
   if(!item.isMesh||item.isInstancedMesh||moving.has(item)||item.children.length||item.userData.ownedMaterial||item.material.transparent)continue;
   const key=[item.geometry.id,item.material.id,item.castShadow,item.receiveShadow,Math.floor(item.position.z/36)].join('/');
   if(!fixtures.has(key))fixtures.set(key,[]);
   fixtures.get(key).push(item);
 }
 for(const group of fixtures.values()){
   if(group.length<3)continue;
   const first=group[0],batch=new THREE.InstancedMesh(first.geometry,first.material,group.length);
   batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
   group.forEach((item,i)=>{item.updateMatrix();batch.setMatrixAt(i,item.matrix);world.remove(item);});
   batch.computeBoundingSphere();world.add(batch);
 }
 return {update(time){for(const a of animated){if(a.kind==='candyWheel')a.mesh.rotation.z=time*.24+a.phase;if(a.kind==='carousel')a.mesh.rotation.y=time*.18+a.phase;if(a.kind==='bee'){a.mesh.position.y=a.y+Math.sin(time*.8+a.phase)*.65;a.mesh.rotation.z=Math.sin(time*.7+a.phase)*.045;}if(a.kind==='windmill')a.mesh.rotation.z=-time*.35;if(a.kind==='cloud')a.mesh.position.x=a.x+Math.sin(time*.06+a.x)*2;if(a.kind==='tree')a.mesh.rotation.z=Math.sin(time*.8+a.phase)*.035;if(a.kind==='pennant'){a.mesh.quaternion.copy(a.base);a.mesh.rotateX(Math.sin(time*1.9+a.phase)*.17);}if(a.kind==='balloon'){a.mesh.position.y=a.y+Math.sin(time*.5+a.y)*.5;a.mesh.rotation.z=Math.sin(time*.3+a.y)*.04;}if(a.kind==='pad')a.mesh.position.y=a.y+Math.sin(time*6)*.06;if(a.kind==='pendulum'){// Keep the visual ball aligned with the collision position.
     const x=pendulumX(time,a.phase);a.mesh.position.x=x;a.ball.rotation.z=-x*.055;a.ball.rotation.y=Math.sin(time*.825+a.phase)*.36;
   }}}};
}
