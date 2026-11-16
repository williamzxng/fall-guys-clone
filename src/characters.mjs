import * as THREE from './vendor/three.module.js';
import {softCylinder,softBox} from './soft-shapes.mjs';
const sphere=new THREE.SphereGeometry(1,24,16),cylinder=new THREE.CylinderGeometry(1,1,1,32),ring=new THREE.TorusGeometry(1,.08,10,36);
const bodyGeometry=new THREE.CapsuleGeometry(.57,.68,12,32);
const lowBody=new THREE.CapsuleGeometry(.57,.68,8,20),lowSphere=new THREE.SphereGeometry(1,16,12),lowCap=new THREE.SphereGeometry(1,20,10,0,Math.PI*2,0,Math.PI/2);
const capGeometry=new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);
const cone=new THREE.ConeGeometry(1,1,24);const cache=new Map(),patterns=new Map();
const accessoryGeometries=new Map();
function accessoryGeometry(key,create){if(!accessoryGeometries.has(key)){const geometry=create();geometry.userData.shared=true;accessoryGeometries.set(key,geometry);}return accessoryGeometries.get(key);}
function profileGeometry(key,points){return accessoryGeometry(key,()=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),40));}
function tubeGeometry(key,points,r=.012){return accessoryGeometry(key,()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,6,false));}
// Solid rounded fabric silhouettes; detail sits above the shell, never coplanar.
const capShell=profileGeometry('cap-shell',[[0,0],[.45,0],[.52,.015],[.55,.055],[.55,.14],[.52,.25],[.46,.34],[.35,.41],[.21,.46],[.07,.48],[0,.48]]);
const knitShell=profileGeometry('knit-shell',[[0,0],[.43,0],[.5,.04],[.54,.14],[.53,.27],[.49,.4],[.4,.52],[.27,.6],[.12,.64],[0,.65]]);
const bucketShell=profileGeometry('bucket-shell',[[0,0],[.48,0],[.56,.05],[.55,.13],[.48,.41],[.43,.46],[.29,.49],[0,.49]]);
const partyShell=profileGeometry('party-shell',[[0,0],[.36,0],[.42,.035],[.43,.085],[.39,.18],[.3,.41],[.18,.69],[.06,.93],[0,.97]]);
const brimGeometry=accessoryGeometry('cap-brim',()=>{const shape=new THREE.Shape();shape.moveTo(-.47,0);shape.bezierCurveTo(-.66,.17,-.65,.48,-.39,.61);shape.bezierCurveTo(-.14,.72,.14,.72,.39,.61);shape.bezierCurveTo(.65,.48,.66,.17,.47,0);shape.bezierCurveTo(.18,-.11,-.18,-.11,-.47,0);const g=new THREE.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:true,bevelThickness:.028,bevelSize:.035,bevelSegments:3,steps:1,curveSegments:20});g.rotateX(Math.PI/2);return g;});
let textureAnisotropy=1;
export function configureCharacterTextures(maxAnisotropy=1){
 textureAnisotropy=Math.max(1,Math.min(8,Number.isFinite(maxAnisotropy)?maxAnisotropy:1));
 for(const material of patterns.values()){material.map.anisotropy=textureAnisotropy;material.map.needsUpdate=true;}
}
// A fitted face patch follows the capsule instead of cutting an ellipsoid through it.
function capsuleFront(x,y){const capY=Math.max(0,Math.abs(y-1.15)-.34);return 1.05*Math.sqrt(Math.max(0,.57*.57-x*x-capY*capY));}
function facePatch(rx,ry,offset){
 const segments=48,rings=8,vertices=[0,1.45,capsuleFront(0,1.45)+offset+.006],indices=[];
 for(let r=1;r<=rings;r++)for(let s=0;s<segments;s++){
  const radius=r/rings,a=s/segments*Math.PI*2,x=Math.cos(a)*rx*radius,y=1.45+Math.sin(a)*ry*radius;
  vertices.push(x,y,capsuleFront(x,y)+offset+.006*(1-radius*radius));
 }
 for(let s=0;s<segments;s++)indices.push(0,1+s,1+(s+1)%segments);
 for(let r=1;r<rings;r++)for(let s=0;s<segments;s++){
  const a=1+(r-1)*segments+s,b=1+(r-1)*segments+(s+1)%segments,c=1+r*segments+s,d=1+r*segments+(s+1)%segments;
  indices.push(a,c,d,a,d,b);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
const faceBorderGeometry=facePatch(.418,.382,.014),faceGeometry=facePatch(.391,.355,.037);
function mat(color){if(!cache.has(color))cache.set(color,new THREE.MeshStandardMaterial({color,roughness:.85}));return cache.get(color);}
function part(parent,geo,material,x,y,z,sx=1,sy=1,sz=1){if(geo===cylinder){geo=softCylinder(sx,sy);sz=sz/sx;sx=sy=1;}const m=new THREE.Mesh(geo,typeof material==='string'?mat(material):material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function star(c,x,y,size){c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?size*.43:size;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}c.closePath();c.fill();}
function skin(look,isHero){
 const size=isHero?1024:512,key=[look.color,look.accent,look.pattern,size].join();
 if(patterns.has(key)){const material=patterns.get(key);material.userData.references++;return material;}
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const c=canvas.getContext('2d');c.scale(size/256,size/256);c.fillStyle=look.color;c.fillRect(0,0,256,256);c.fillStyle=look.accent;
 switch(look.pattern){
 case 'stripes':for(let y=-100;y<320;y+=44){c.beginPath();c.moveTo(0,y);c.lineTo(256,y+88);c.lineTo(256,y+106);c.lineTo(0,y+18);c.fill();}break;
 case 'spots':for(let y=16;y<270;y+=48)for(let x=-10;x<270;x+=48){c.beginPath();c.arc(x+(y%96<48?0:24),y,11,0,Math.PI*2);c.fill();}break;
 case 'split':c.fillRect(128,0,128,256);break;
 case 'checker':for(let y=0;y<8;y++)for(let x=0;x<8;x++)if((x+y)%2)c.fillRect(x*32,y*32,32,32);break;
 case 'chevron':for(let y=-32;y<290;y+=40){c.beginPath();for(let x=0;x<=256;x+=32)c.lineTo(x,y+(x%64?20:0));for(let x=256;x>=0;x-=32)c.lineTo(x,y+(x%64?20:0)+12);c.fill();}break;
 case 'stars':for(let y=22;y<260;y+=56)for(let x=18;x<270;x+=56)star(c,x+(y%112>56?24:0),y,13);break;
 case 'confetti':for(let i=0;i<70;i++){c.save();c.translate((i*67)%256,(i*109)%256);c.rotate(i*2.1);c.fillStyle=i%3?look.accent:'#fff7ef';c.fillRect(-3,-7,6,14);c.restore();}break;
 case 'gradient':{const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,look.accent);g.addColorStop(1,look.color);c.fillStyle=g;c.fillRect(0,0,256,256);break;}
 case 'hearts':for(let y=20;y<260;y+=52)for(let x=18;x<260;x+=52){c.save();c.translate(x,y);c.beginPath();c.moveTo(0,12);c.bezierCurveTo(-25,-4,-8,-20,0,-8);c.bezierCurveTo(8,-20,25,-4,0,12);c.fill();c.restore();}break;
 case 'lightning':for(let y=0;y<256;y+=76)for(let x=15;x<256;x+=64){c.beginPath();c.moveTo(x+8,y);c.lineTo(x-10,y+30);c.lineTo(x+3,y+28);c.lineTo(x-4,y+52);c.lineTo(x+22,y+17);c.lineTo(x+8,y+20);c.fill();}break;
 case 'sprinkles':for(let i=0;i<105;i++){c.save();c.translate(i*83%256,i*47%256);c.rotate(i*1.9);c.fillStyle=[look.accent,'#fff2ce','#f9a6d1'][i%3];c.fillRect(-2,-5,4,10);c.restore();}break;
 case 'belly':c.beginPath();c.ellipse(128,168,110,80,0,0,Math.PI*2);c.fill();break;
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.anisotropy=textureAnisotropy;
 const m=new THREE.MeshStandardMaterial({map,roughness:.85});m.userData={skinKey:key,references:1};patterns.set(key,m);return m;
}
export function createBean(look,isHero=false){
 // A small hierarchy: torso -> face/hat socket, shoulder pivots, hip pivots.
 const group=new THREE.Group(),pivot=new THREE.Group();group.add(pivot);
 const body=part(pivot,bodyGeometry,skin(look,isHero),0,1.15,0,1,1,1.05);
 const head=new THREE.Group();pivot.add(head);
 const faceBorder=part(head,faceBorderGeometry,look.accent,0,0,0);
 const face=part(head,faceGeometry,'#fffdf5',0,0,0);
 const eyes=[];
 for(const sign of [-1,1]){const eye=part(head,sphere,'#25263d',sign*.14,1.49,capsuleFront(sign*.14,1.49)+.062,.052,.102,.025);eyes.push(eye);if(isHero)part(eye,sphere,'#ffffff',-.2,.32,.84,.23,.16,.22);}
 const arms=[],legs=[],feet=[];
 for(const sign of [-1,1]){
   const arm=new THREE.Group();arm.position.set(sign*.52,1.36,0);pivot.add(arm);
   part(arm,sphere,look.color,sign*.06,-.24,0,.17,.34,.18);
   part(arm,sphere,look.color,sign*.09,-.45,.04,.18,.18,.18);
   if(isHero)part(arm,sphere,look.color,-sign*.035,-.39,.13,.08,.12,.09);
   arm.rotation.z=sign*.17;arms.push(arm);
   const leg=new THREE.Group();leg.position.set(sign*.25,.4,0);pivot.add(leg);legs.push(leg);
   part(leg,sphere,look.color,0,-.12,0,.16,.23,.17);
   feet.push(part(leg,sphere,look.color,0,-.25,.12,.215,.15,.29));
 }
 // Every accessory uses the same fitted head socket, including during a tumble.
 const accessory=new THREE.Group();accessory.scale.z=1.05;head.add(accessory);let propeller=null;
 const hat=look.hat||'none',accent=look.accent,cream='#fff2d8';
 const torus=(parent,color,x,y,z,r,thickness=.035)=>{const geo=accessoryGeometry(`trim:${r}:${thickness}`,()=>new THREE.TorusGeometry(r,thickness,8,40)),m=part(parent,geo,color,x,y,z);m.rotation.x=Math.PI/2;return m;};
 const badge=(parent,x,y,z,color=cream)=>{part(parent,sphere,color,x,y,z,.13,.115,.025);const mark=part(parent,softBox(.045,.11,.018,.018),accent,x,y,z+.027);mark.rotation.z=-.35;};
 const seams=(parent,offsetY=1.8)=>{for(const a of [-.75,.75,Math.PI]){const points=[[.557,.06],[.557,.14],[.527,.25],[.467,.34],[.357,.41],[.217,.46],[.077,.485],[0,.488]].map(([r,y])=>[Math.sin(a)*r,offsetY+y,Math.cos(a)*r]);part(parent,tubeGeometry('cap-seam:'+a,points,.009),look.color,0,0,0);} };
 if(hat==='cap'||hat==='propeller'){
   part(accessory,capShell,accent,0,1.8,0);part(accessory,brimGeometry,accent,0,1.84,.3);
   const brimEdge=Array.from({length:25},(_,i)=>{const a=Math.PI*i/24;return [Math.cos(a)*.54,1.848,.41+Math.sin(a)*.5];});part(accessory,tubeGeometry('brim-stitch',brimEdge,.009),cream,0,0,0);
   seams(accessory);badge(accessory,0,2.02,.52);part(accessory,sphere,look.color,0,2.3,0,.085,.045,.085);
   if(hat==='propeller'){
    part(accessory,softCylinder(.04,.21),cream,0,2.4,0);propeller=new THREE.Group();propeller.position.y=2.52;accessory.add(propeller);
    for(const side of [-1,1]){const blade=part(propeller,sphere,side>0?'#fa8975':'#7ae5d0',side*.31,0,0,.37,.045,.13);blade.rotation.y=side*.18;}
    part(propeller,sphere,'#ffe297',0,.035,0,.105,.085,.105);
   }
 }else if(hat==='beanie'){
   part(accessory,knitShell,accent,0,1.76,0);part(accessory,softCylinder(.56,.18),look.color,0,1.86,0);
   torus(accessory,accent,0,1.95,0,.525,.032);torus(accessory,accent,0,1.78,0,.525,.032);
   for(let i=0;i<8;i++){const a=i*Math.PI/4,points=[[.548,.18],[.538,.27],[.498,.4],[.408,.52],[.278,.6],[.128,.64],[0,.66]].map(([r,y])=>[Math.sin(a)*r,1.76+y,Math.cos(a)*r]);part(accessory,tubeGeometry('knit-seam:'+i,points,.014),accent,0,0,0);}
   part(accessory,sphere,cream,0,2.43,0,.2,.17,.2);badge(accessory,0,1.86,.564,cream);
 }else if(hat==='crown'){
   part(accessory,softCylinder(.54,.22),'#ffc64f',0,1.91,0);torus(accessory,'#ffe7a0',0,1.82,0,.52,.046);
   const spike=accessoryGeometry('crown-lobe',()=>{const s=new THREE.Shape();s.moveTo(-.22,0);s.bezierCurveTo(-.18,.15,-.1,.21,-.065,.4);s.quadraticCurveTo(0,.53,.065,.4);s.bezierCurveTo(.1,.21,.18,.15,.22,0);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.07,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:3,steps:1,curveSegments:12});g.translate(0,0,-.035);return g;});
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5,p=part(accessory,spike,'#ffdb71',Math.sin(a)*.47,1.97,Math.cos(a)*.47);p.rotation.y=a;part(accessory,sphere,accent,Math.sin(a)*.55,1.92,Math.cos(a)*.55,.075,.085,.075);}
 }else if(hat==='flower'){
   torus(accessory,accent,0,1.86,0,.5,.05);const flower=new THREE.Group();flower.position.set(-.29,2.05,.37);flower.rotation.z=.25;accessory.add(flower);
   for(let i=0;i<6;i++){const a=i*Math.PI/3,p=part(flower,sphere,cream,Math.sin(a)*.18,Math.cos(a)*.18,0,.11,.185,.055);p.rotation.z=-a;}
   part(flower,sphere,'#ffc65b',0,0,.06,.125,.125,.065);const leaf=part(accessory,sphere,'#79c997',-.51,1.96,.27,.19,.075,.035);leaf.rotation.z=-.5;
 }else if(hat==='party'){
   part(accessory,partyShell,accent,0,1.85,0);torus(accessory,cream,0,1.91,0,.41,.045);
   const points=Array.from({length:65},(_,i)=>{const t=i/64,a=t*Math.PI*4,y=1.99+t*.67,r=.39*(1-t*.84);return [Math.sin(a)*r,y,Math.cos(a)*r];});part(accessory,tubeGeometry('party-spiral',points,.022),look.color,0,0,0);
   part(accessory,sphere,cream,0,2.84,0,.115,.12,.115);const strap=part(accessory,ring,look.color,0,1.94,0,.475,.475,.475);strap.rotation.x=Math.PI/2;
 }else if(hat==='headphones'){
   const points=Array.from({length:25},(_,i)=>{const a=i*Math.PI/24;return [Math.cos(a)*.65,1.55+Math.sin(a)*.59,-.04];});part(accessory,tubeGeometry('headphone-band',points,.075),'#47405f',0,0,0);
   const cushion=Array.from({length:17},(_,i)=>{const a=.2*Math.PI+i*.6*Math.PI/16;return [Math.cos(a)*.65,1.55+Math.sin(a)*.575,-.04];});part(accessory,tubeGeometry('headphone-cushion',cushion,.045),accent,0,.045,0);
   for(const sign of [-1,1]){part(accessory,sphere,'#4b435c',sign*.61,1.53,-.04,.14,.26,.23);part(accessory,sphere,accent,sign*.71,1.53,-.04,.12,.23,.21);const disk=part(accessory,softCylinder(.125,.025),cream,sign*.813,1.53,-.04);disk.rotation.z=Math.PI/2;}
 }else if(hat==='bucket'){
   part(accessory,bucketShell,accent,0,1.79,0);const brim=part(accessory,softCylinder(.75,.09),accent,0,1.81,0);brim.scale.z=.95;
   torus(accessory,look.color,0,1.91,0,.545,.028);torus(accessory,cream,0,1.795,0,.71,.012);badge(accessory,0,2.07,.51);
   for(const side of [-1,1])part(accessory,sphere,'#756686',side*.47,2.15,.18,.018,.018,.018);
 }else if(hat==='bow'){
   torus(accessory,accent,0,1.86,0,.5,.038);const bow=new THREE.Group();bow.position.set(.09,2.08,.17);bow.rotation.z=-.13;accessory.add(bow);
   for(const side of [-1,1]){const loop=part(bow,sphere,accent,side*.24,.055,0,.29,.22,.115);loop.rotation.z=side*.25;part(bow,sphere,look.color,side*.27,.06,.094,.125,.135,.02);const tail=part(bow,softBox(.18,.32,.07,.06),accent,side*.14,-.2,-.015);tail.rotation.z=side*.22;}
   part(bow,softBox(.17,.24,.21,.07),accent,0,.025,.045);
 }else if(hat==='bunny'){
   part(accessory,capShell,accent,0,1.79,0,1,.72,1);torus(accessory,look.color,0,1.84,0,.51,.04);
   for(const side of [-1,1]){const ear=new THREE.Group();ear.position.set(side*.22,2.12,0);ear.rotation.z=-side*.16;accessory.add(ear);part(ear,sphere,accent,0,.35,0,.14,.46,.135);part(ear,sphere,'#ffc5d5',0,.39,.116,.076,.32,.027);}
   part(accessory,sphere,cream,0,1.95,-.48,.14,.14,.12);
 }else if(hat==='aviator'){
   part(accessory,capShell,accent,0,1.79,0,1,.85,1);torus(accessory,'#f7dbb2',0,1.83,0,.51,.038);
   for(const side of [-1,1]){part(accessory,sphere,accent,side*.5,1.7,-.08,.13,.27,.22);part(accessory,sphere,'#f1d4aa',side*.565,1.67,.04,.07,.19,.13);part(accessory,sphere,'#5a4a5d',side*.22,2.03,.45,.225,.155,.095);part(accessory,sphere,'#a7dfe9',side*.22,2.04,.533,.169,.108,.032);part(accessory,sphere,'#edfaff',side*.26,2.075,.56,.045,.016,.008);}
   part(accessory,softBox(.11,.055,.06,.02),cream,0,2.03,.55);
 }
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const sc=shadowCanvas.getContext('2d');
 const gradient=sc.createRadialGradient(32,32,4,32,32,31);gradient.addColorStop(0,'rgba(45,45,80,.3)');gradient.addColorStop(1,'rgba(45,45,80,0)');sc.fillStyle=gradient;sc.fillRect(0,0,64,64);
 const shadowMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
 const shadow=part(group,new THREE.PlaneGeometry(1.65,1.65),shadowMat,0,.025,0);shadow.rotation.x=-Math.PI/2;
 const silhouette=[];let silhouetteMaterial=null;
 if(isHero){
   silhouetteMaterial=new THREE.MeshBasicMaterial({color:'#b6b4c5',transparent:true,opacity:.72,depthTest:false,depthWrite:false});
   for(const source of [body,...arms.flatMap(a=>a.children),...legs.flatMap(l=>l.children)]){const ghost=new THREE.Mesh(source.geometry,silhouetteMaterial);ghost.position.copy(source.position);ghost.scale.copy(source.scale);ghost.renderOrder=20;ghost.visible=false;source.parent.add(ghost);silhouette.push(ghost);}
 }
 pivot.traverse(o=>{if(o.isMesh&&o.material!==silhouetteMaterial){o.castShadow=isHero;o.receiveShadow=true;}});
 face.castShadow=false;faceBorder.castShadow=false;eyes.forEach(eye=>{eye.castShadow=false;});
 if(!isHero)pivot.traverse(o=>{if(o.geometry===sphere)o.geometry=lowSphere;else if(o.geometry===bodyGeometry)o.geometry=lowBody;else if(o.geometry===capGeometry)o.geometry=lowCap;});
 group.userData={pivot,head,arms,legs,feet,eyes,shadow,body,face,accessory,propeller,silhouette,silhouetteMaterial,blinkOffset:Math.random()*5};return group;
}
export function disposeBean(bean){
 const d=bean.userData;if(d.disposed)return;d.disposed=true;
 const material=d.body.material;if(--material.userData.references===0){patterns.delete(material.userData.skinKey);material.map.dispose();material.dispose();}
 d.shadow.geometry.dispose();d.shadow.material.map.dispose();d.shadow.material.dispose();d.silhouetteMaterial?.dispose();
}
export function animateBeanExtra(model,time,speed=0,state={},dt=1/60){
 const d=model.userData,blend=1-Math.exp(-dt*28),blink=(time+d.blinkOffset)%4.3,hit=state.stun>0||(state.reactionKind==='hit'&&state.reaction>.4),shut=hit||blink<.13,air=state.grounded===false;
 d.eyes.forEach((eye,i)=>{const target=shut?.016:air?.12:.102;eye.scale.y+=(target-eye.scale.y)*blend;eye.rotation.z+=((hit?(i?-.2:.2):0)-eye.rotation.z)*blend;});
 if(d.propeller)d.propeller.rotation.y=time*(6+speed);
}
