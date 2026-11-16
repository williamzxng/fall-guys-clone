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
const capShell=profileGeometry('cap-shell-v10',[[0,0],[.46,0],[.56,.025],[.6,.1],[.6,.23],[.56,.36],[.47,.48],[.34,.56],[.17,.61],[0,.63]]);
const baseballShell=profileGeometry('baseball-shell-v11',[[0,0],[.45,0],[.54,.02],[.575,.09],[.575,.17],[.545,.27],[.475,.36],[.36,.43],[.2,.48],[0,.495]]);
const knitShell=profileGeometry('knit-shell-v10',[[0,0],[.46,0],[.58,.04],[.61,.16],[.6,.34],[.55,.52],[.42,.67],[.26,.74],[.1,.76],[0,.76]]);
const bucketShell=profileGeometry('bucket-shell-v10',[[0,0],[.52,0],[.62,.06],[.62,.2],[.57,.43],[.5,.52],[.33,.57],[0,.58]]);
const partyShell=profileGeometry('party-shell-v10',[[0,0],[.42,0],[.49,.06],[.49,.14],[.44,.3],[.33,.55],[.2,.8],[.08,1],[0,1.03]]);
const brimGeometry=accessoryGeometry('cap-brim-v11',()=>{
 const shape=new THREE.Shape();shape.moveTo(-.45,0);shape.bezierCurveTo(-.55,.15,-.49,.34,-.28,.43);shape.bezierCurveTo(-.11,.49,.11,.49,.28,.43);shape.bezierCurveTo(.49,.34,.55,.15,.45,0);shape.bezierCurveTo(.19,-.075,-.19,-.075,-.45,0);
 const g=new THREE.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:true,bevelThickness:.018,bevelSize:.018,bevelSegments:4,steps:1,curveSegments:24});g.rotateX(Math.PI/2);
 // A short baseball bill curves over the brow, with softly rolled thin edges.
 const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)+.06*(1-(x/.56)**2)-.075*Math.max(0,z/.5));}p.needsUpdate=true;g.computeVertexNormals();return g;
});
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
function mat(color){if(!cache.has(color)){const m=new THREE.MeshPhysicalMaterial({color,roughness:.48,metalness:0,clearcoat:.24,clearcoatRoughness:.4,sheen:.22,sheenColor:'#fff4eb',sheenRoughness:.8});m.userData.shared=true;cache.set(color,m);}return cache.get(color);}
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
 const m=new THREE.MeshPhysicalMaterial({map,roughness:.5,metalness:0,clearcoat:.2,clearcoatRoughness:.4,sheen:.25,sheenColor:'#fff4eb',sheenRoughness:.8});m.userData={skinKey:key,references:1};patterns.set(key,m);return m;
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
 const torus=(parent,color,x,y,z,r,thickness=.065)=>{const geo=accessoryGeometry(`trim:${r}:${thickness}`,()=>new THREE.TorusGeometry(r,thickness,12,40)),m=part(parent,geo,color,x,y,z);m.rotation.x=Math.PI/2;return m;};
 const badge=(parent,x,y,z,color=cream)=>{part(parent,softBox(.28,.24,.075,.075),color,x,y,z);const mark=part(parent,softBox(.06,.13,.045,.025),accent,x,y,z+.05);mark.rotation.z=-.3;};
 const paddedBand=(color,y=1.85,r=.56)=>torus(accessory,color,0,y,0,r,.075);
 if(hat==='cap'||hat==='propeller'){
   // A fitted six-panel crown and short curved bill, rather than a wide helmet rim.
   part(accessory,baseballShell,accent,0,1.76,0);torus(accessory,accent,0,1.81,0,.55,.027);
   part(accessory,brimGeometry,accent,0,1.84,.3);
   const seamColor=new THREE.Color(accent).lerp(new THREE.Color(cream),.28).getStyle();
   for(let i=0;i<6;i++){const a=i*Math.PI/3,points=[[.574,.10],[.574,.17],[.544,.27],[.474,.36],[.359,.43],[.199,.48],[.035,.496]].map(([r,y])=>[Math.sin(a)*r,1.76+y,Math.cos(a)*r]);const seam=part(accessory,tubeGeometry('cap-panel-v11:'+i,points,.007),seamColor,0,0,0);seam.userData.noShadow=true;}
   part(accessory,softBox(.19,.14,.045,.035),cream,0,2.035,.555);
   const emblem=part(accessory,softBox(.045,.085,.025,.018),look.color,0,2.035,.588);emblem.rotation.z=-.25;
   part(accessory,sphere,look.color,0,2.267,0,.085,.045,.085);
   if(hat==='propeller'){
    part(accessory,softCylinder(.065,.14),cream,0,2.35,0);propeller=new THREE.Group();propeller.position.y=2.43;accessory.add(propeller);
    for(const side of [-1,1]){const blade=part(propeller,sphere,side>0?'#fa8975':'#7ae5d0',side*.26,0,0,.31,.065,.15);blade.rotation.y=side*.22;}
    part(propeller,sphere,'#ffe297',0,.03,0,.105,.08,.105);
   }
 }else if(hat==='beanie'){
   part(accessory,knitShell,accent,0,1.73,0);
   part(accessory,softCylinder(.62,.25),look.color,0,1.86,0);paddedBand(accent,1.98,.574);paddedBand(accent,1.75,.574);
   // Broad knitted ribs read at gameplay distance, with no thin wire detailing.
   for(let i=0;i<10;i++){const a=i*Math.PI/5,points=[[.6,.22],[.6,.34],[.55,.52],[.42,.67],[.26,.74],[.1,.76]].map(([r,y])=>[Math.sin(a)*r,1.73+y,Math.cos(a)*r]);part(accessory,tubeGeometry('knit-rib-v10:'+i,points,.025),accent,0,0,0);}
   part(accessory,sphere,cream,.04,2.55,0,.25,.23,.25);badge(accessory,0,1.86,.627);
 }else if(hat==='crown'){
   // A padded toy crown: five fat rounded lobes embedded into a broad cuff.
   part(accessory,softCylinder(.59,.29),'#ffcd51',0,1.9,0);paddedBand('#ffeaa2',1.8,.55);
   const lobe=accessoryGeometry('crown-lobe-v10',()=>{const shape=new THREE.Shape();shape.moveTo(-.22,0);shape.bezierCurveTo(-.24,.2,-.13,.3,-.1,.46);shape.quadraticCurveTo(0,.65,.1,.46);shape.bezierCurveTo(.13,.3,.24,.2,.22,0);shape.closePath();const g=new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSize:.055,bevelThickness:.05,bevelSegments:4,steps:1,curveSegments:12});g.translate(0,0,-.08);return g;});
   for(let i=0;i<5;i++){const a=i*Math.PI*2/5,p=part(accessory,lobe,'#ffdb71',Math.sin(a)*.47,1.98,Math.cos(a)*.47);p.rotation.y=a;part(accessory,sphere,accent,Math.sin(a)*.605,1.93,Math.cos(a)*.605,.105,.115,.1);}
 }else if(hat==='party'){
   part(accessory,partyShell,accent,0,1.78,0);paddedBand(cream,1.87,.46);
   const points=Array.from({length:65},(_,i)=>{const t=i/64,a=t*Math.PI*3.4,y=2+t*.64,r=.44*(1-t*.79);return [Math.sin(a)*r,y,Math.cos(a)*r];});part(accessory,tubeGeometry('party-piping-v10',points,.045),look.color,0,0,0);
   part(accessory,sphere,cream,0,2.83,0,.17,.18,.17);
 }else if(hat==='headphones'){
   const points=Array.from({length:25},(_,i)=>{const a=i*Math.PI/24;return [Math.cos(a)*.67,1.55+Math.sin(a)*.69,-.055];});part(accessory,tubeGeometry('headphone-band-v10',points,.12),'#514568',0,0,0);
   const cushion=Array.from({length:17},(_,i)=>{const a=.22*Math.PI+i*.56*Math.PI/16;return [Math.cos(a)*.67,1.55+Math.sin(a)*.69,-.055];});part(accessory,tubeGeometry('headphone-cushion-v10',cushion,.083),accent,0,.035,.065);
   for(const side of [-1,1]){part(accessory,sphere,'#514568',side*.61,1.53,-.05,.18,.31,.26);part(accessory,softBox(.27,.49,.43,.12),accent,side*.74,1.54,-.05);const disk=part(accessory,softCylinder(.15,.065),cream,side*.887,1.54,-.05);disk.rotation.z=Math.PI/2;}
 }else if(hat==='bucket'){
   part(accessory,bucketShell,accent,0,1.76,0);
   const brim=part(accessory,softCylinder(.8,.18),accent,0,1.8,0);brim.scale.z=.96;paddedBand(look.color,1.94,.595);
   torus(accessory,cream,0,1.8,0,.755,.035);badge(accessory,0,2.11,.59);
 }else if(hat==='bow'){
   // The bow is sewn to a thick headband, rather than floating above the head.
   paddedBand(look.color,1.88,.52);const bow=new THREE.Group();bow.position.set(.06,2.1,.18);bow.rotation.z=-.14;accessory.add(bow);
   for(const side of [-1,1]){const loop=part(bow,sphere,accent,side*.29,.08,0,.34,.29,.2);loop.rotation.z=side*.23;const tail=part(bow,softBox(.23,.36,.16,.085),accent,side*.19,-.2,-.045);tail.rotation.z=side*.27;}
   part(bow,softBox(.25,.32,.34,.1),look.color,0,.04,.07);
 }else if(hat==='bunny'){
   part(accessory,capShell,accent,0,1.75,0,1,.72,1);paddedBand(cream,1.84,.55);
   for(const side of [-1,1]){const ear=new THREE.Group();ear.position.set(side*.25,2.13,0);ear.rotation.z=-side*.19;accessory.add(ear);part(ear,sphere,accent,0,.38,0,.21,.5,.2);part(ear,sphere,'#ffc5d5',0,.41,.177,.125,.34,.045);}
   part(accessory,sphere,cream,0,1.97,-.54,.18,.18,.15);
 }else if(hat==='aviator'){
   part(accessory,capShell,accent,0,1.75,0,1,.86,1);paddedBand('#f7dbb2',1.82,.55);
   for(const side of [-1,1]){part(accessory,sphere,accent,side*.53,1.73,-.075,.18,.31,.25);part(accessory,sphere,'#f1d4aa',side*.62,1.67,.04,.09,.22,.15);part(accessory,sphere,'#5a4a5d',side*.23,2.09,.5,.245,.19,.13);part(accessory,sphere,'#9cdce7',side*.23,2.1,.602,.18,.13,.055);part(accessory,sphere,'#edfaff',side*.27,2.145,.646,.05,.025,.012);}
   part(accessory,softBox(.14,.09,.1,.035),cream,0,2.09,.6);
 }
 // Give the headwear a little damped heft around its attachment, not the feet.
 for(const child of accessory.children)child.position.y-=1.85;
 accessory.position.y=1.85;
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;const sc=shadowCanvas.getContext('2d');
 const gradient=sc.createRadialGradient(32,32,4,32,32,31);gradient.addColorStop(0,'rgba(45,45,80,.3)');gradient.addColorStop(1,'rgba(45,45,80,0)');sc.fillStyle=gradient;sc.fillRect(0,0,64,64);
 const shadowMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false});
 const shadow=part(group,new THREE.PlaneGeometry(1.65,1.65),shadowMat,0,.025,0);shadow.rotation.x=-Math.PI/2;
 const silhouette=[];let silhouetteMaterial=null;
 if(isHero){
   silhouetteMaterial=new THREE.MeshBasicMaterial({color:'#b6b4c5',transparent:true,opacity:.72,depthTest:false,depthWrite:false});
   for(const source of [body,...arms.flatMap(a=>a.children),...legs.flatMap(l=>l.children)]){const ghost=new THREE.Mesh(source.geometry,silhouetteMaterial);ghost.position.copy(source.position);ghost.scale.copy(source.scale);ghost.renderOrder=20;ghost.visible=false;source.parent.add(ghost);silhouette.push(ghost);}
 }
 pivot.traverse(o=>{if(o.isMesh&&o.material!==silhouetteMaterial){o.castShadow=isHero&&!o.userData.noShadow;o.receiveShadow=true;}});
 face.castShadow=false;faceBorder.castShadow=false;eyes.forEach(eye=>eye.traverse(o=>{o.castShadow=false;}));
 const shadowCasters=[];pivot.traverse(o=>{if(o.isMesh&&o.material!==silhouetteMaterial&&o!==face&&o!==faceBorder&&!eyes.some(eye=>o===eye||o.parent===eye)&&!o.userData.noShadow&&!o.material.transparent)shadowCasters.push(o);});
 if(!isHero)pivot.traverse(o=>{if(o.geometry===sphere)o.geometry=lowSphere;else if(o.geometry===bodyGeometry)o.geometry=lowBody;else if(o.geometry===capGeometry)o.geometry=lowCap;});
 group.userData={pivot,head,arms,legs,feet,eyes,shadow,body,face,accessory,propeller,silhouette,silhouetteMaterial,shadowCasters,blinkOffset:Math.random()*5};return group;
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
 const target=(state.stun>0?Math.sin(time*13)*.045:Math.sin(time*5.2+d.blinkOffset)*Math.min(speed*.003,.018));
 d.hatVelocity=(d.hatVelocity||0)+((target-d.accessory.rotation.z)*72-(d.hatVelocity||0)*13)*dt;
 d.accessory.rotation.z+=d.hatVelocity*dt;
}
