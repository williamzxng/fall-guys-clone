import * as THREE from './vendor/three.module.js';
import {softCylinder} from './soft-shapes.mjs';
const sphere=new THREE.SphereGeometry(1,24,16),cylinder=new THREE.CylinderGeometry(1,1,1,32),ring=new THREE.TorusGeometry(1,.08,10,36);
const bodyGeometry=new THREE.CapsuleGeometry(.57,.68,12,32);
const lowBody=new THREE.CapsuleGeometry(.57,.68,8,20),lowSphere=new THREE.SphereGeometry(1,16,12),lowCap=new THREE.SphereGeometry(1,20,10,0,Math.PI*2,0,Math.PI/2);
const capGeometry=new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);
const cone=new THREE.ConeGeometry(1,1,24);const cache=new Map(),patterns=new Map();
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
 // Accessories share the head transform and sit into the top of the capsule.
 const accessory=new THREE.Group();accessory.position.y=-.12;accessory.scale.z=1.05;head.add(accessory);let propeller=null;
 const hat=look.hat||'none',accent=look.accent;
 if(hat==='cap'){
   part(accessory,capGeometry,accent,0,1.86,0,.63,.43,.58);part(accessory,sphere,accent,0,1.87,.48,.58,.06,.46);
   part(accessory,sphere,'#fff8eb',0,2.03,.555,.14,.14,.028);part(accessory,sphere,look.color,0,2.29,0,.07,.05,.07);
 }else if(hat==='beanie'){
   part(accessory,capGeometry,accent,0,1.86,0,.64,.52,.59);const cuff=part(accessory,ring,accent,0,1.9,0,.59,.59,.59);cuff.rotation.x=Math.PI/2;
   for(let i=0;i<16;i++){const a=i*Math.PI/8;part(accessory,sphere,look.color,Math.cos(a)*.6,1.9,Math.sin(a)*.55,.025,.1,.025);}
   part(accessory,sphere,'#fff7e6',0,2.43,0,.21,.21,.21);
 }else if(hat==='crown'){
   part(accessory,cylinder,'#ffcd4c',0,1.95,0,.59,.23,.55);
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5;part(accessory,cone,'#ffe179',Math.sin(a)*.48,2.19,Math.cos(a)*.48,.16,.5,.16);part(accessory,sphere,accent,Math.sin(a)*.55,1.98,Math.cos(a)*.55,.07,.07,.07);}
 }else if(hat==='flower'){
   const band=part(accessory,ring,accent,0,1.91,0,.55,.55,.55);band.rotation.x=Math.PI/2;
   for(let i=0;i<6;i++){const a=i*Math.PI/3;part(accessory,sphere,'#fff1a8',-.35+Math.cos(a)*.2,2.12+Math.sin(a)*.2,.39,.14,.14,.06);}
   part(accessory,sphere,'#ff9d45',-.35,2.12,.45,.13,.13,.06);
 }else if(hat==='propeller'){
   part(accessory,capGeometry,accent,0,1.89,0,.62,.37,.58);part(accessory,cylinder,'#f6f6e8',0,2.37,0,.04,.33,.04);
   propeller=new THREE.Group();propeller.position.y=2.55;accessory.add(propeller);
   part(propeller,sphere,'#ff805e',0,0,0,.68,.04,.12);part(propeller,sphere,'#68e4d3',0,.085,0,.12,.04,.68);part(propeller,sphere,'#fff2bc',0,.065,0,.12,.12,.12);
 }else if(hat==='party'){
   part(accessory,cone,accent,0,2.27,0,.42,.85,.42);part(accessory,sphere,'#fff8ef',0,2.74,0,.13,.13,.13);
   for(let i=0;i<9;i++){const y=1.98+i*.065,radius=.42*(2.695-y)/.85+.008;part(accessory,sphere,i%2?'#fff3b8':look.color,Math.sin(i*2.4)*radius,y,Math.cos(i*2.4)*radius,.035,.035,.035);}
 }else if(hat==='headphones'){
   part(accessory,ring,'#34324f',0,1.54,0,.68,.63,.6);
   for(const sign of [-1,1]){part(accessory,sphere,'#34324f',sign*.64,1.52,0,.16,.28,.28);part(accessory,sphere,accent,sign*.74,1.52,0,.08,.21,.21);}
 }else if(hat==='bucket'){
   part(accessory,softCylinder(.57,.4),accent,0,2.01,0);part(accessory,cylinder,accent,0,1.83,0,.75,.08,.7);
   const seam=part(accessory,ring,'#fff4db',0,1.91,0,.6,.6,.56);seam.rotation.x=Math.PI/2;
 }else if(hat==='bow'){
   for(const side of [-1,1]){const bow=part(accessory,sphere,accent,side*.23,2.08,.2,.3,.21,.13);bow.rotation.z=side*.35;}
   part(accessory,sphere,'#fff0b8',0,2.08,.3,.12,.13,.12);
 }else if(hat==='bunny'){
   part(accessory,capGeometry,accent,0,1.85,0,.6,.3,.56);
   for(const side of [-1,1]){const ear=part(accessory,sphere,accent,side*.24,2.47,0,.15,.54,.14);ear.rotation.z=-side*.1;const inner=part(ear,sphere,'#ffd0de',0,.04,.93,.44,.62,.18);inner.castShadow=false;}
 }else if(hat==='aviator'){
   part(accessory,capGeometry,accent,0,1.85,0,.6,.35,.56);
   for(const side of [-1,1]){part(accessory,sphere,accent,side*.57,1.7,0,.12,.28,.23);part(accessory,sphere,'#46394e',side*.22,1.99,.49,.22,.14,.075);part(accessory,sphere,'#c6eff6',side*.22,2,.583,.16,.09,.018);}
   part(accessory,sphere,'#fff2d8',0,1.99,.59,.08,.04,.03);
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
