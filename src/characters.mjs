import * as THREE from './vendor/three.module.js';
const sphere=new THREE.SphereGeometry(1,24,16),cylinder=new THREE.CylinderGeometry(1,1,1,32),ring=new THREE.TorusGeometry(1,.08,10,36);
const profile=new THREE.CatmullRomCurve3([new THREE.Vector3(0,.3,0),new THREE.Vector3(.4,.34,0),new THREE.Vector3(.6,.6,0),new THREE.Vector3(.64,.95,0),new THREE.Vector3(.61,1.4,0),new THREE.Vector3(.47,1.82,0),new THREE.Vector3(.24,1.98,0),new THREE.Vector3(0,2.02,0)]);
const bodyGeometry=new THREE.LatheGeometry(profile.getPoints(32).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),32);
const lowBody=new THREE.LatheGeometry(profile.getPoints(18).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),16),lowSphere=new THREE.SphereGeometry(1,12,10),lowCap=new THREE.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2);
const capGeometry=new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);
const cone=new THREE.ConeGeometry(1,1,24);const cache=new Map(),patterns=new Map();
function mat(color,roughness=.36){const key=color+roughness;if(!cache.has(key))cache.set(key,new THREE.MeshPhysicalMaterial({color,roughness,clearcoat:.55,clearcoatRoughness:.26}));return cache.get(key);}
function part(parent,geo,material,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(geo,typeof material==='string'?mat(material):material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function star(c,x,y,size){c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?size*.43:size;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}c.closePath();c.fill();}
function skin(look){
 const key=[look.color,look.accent,look.pattern].join();if(patterns.has(key))return patterns.get(key);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');c.fillStyle=look.color;c.fillRect(0,0,256,256);c.fillStyle=look.accent;
 switch(look.pattern){
 case 'stripes':for(let y=-100;y<320;y+=44){c.beginPath();c.moveTo(0,y);c.lineTo(256,y+88);c.lineTo(256,y+106);c.lineTo(0,y+18);c.fill();}break;
 case 'spots':for(let y=16;y<270;y+=48)for(let x=-10;x<270;x+=48){c.beginPath();c.arc(x+(y%96<48?0:24),y,11,0,Math.PI*2);c.fill();}break;
 case 'split':c.fillRect(128,0,128,256);break;
 case 'checker':for(let y=0;y<8;y++)for(let x=0;x<8;x++)if((x+y)%2)c.fillRect(x*32,y*32,32,32);break;
 case 'chevron':for(let y=-32;y<290;y+=40){c.beginPath();for(let x=0;x<=256;x+=32)c.lineTo(x,y+(x%64?20:0));for(let x=256;x>=0;x-=32)c.lineTo(x,y+(x%64?20:0)+12);c.fill();}break;
 case 'stars':for(let y=22;y<260;y+=56)for(let x=18;x<270;x+=56)star(c,x+(y%112>56?24:0),y,13);break;
 case 'confetti':for(let i=0;i<70;i++){c.save();c.translate((i*67)%256,(i*109)%256);c.rotate(i*2.1);c.fillStyle=i%3?look.accent:'#fff7ef';c.fillRect(-3,-7,6,14);c.restore();}break;
 case 'gradient':{const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,look.accent);g.addColorStop(1,look.color);c.fillStyle=g;c.fillRect(0,0,256,256);break;}
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshPhysicalMaterial({map,roughness:.34,clearcoat:.65,clearcoatRoughness:.3});patterns.set(key,m);return m;
}
export function createBean(look,isHero=false){
 const group=new THREE.Group(),pivot=new THREE.Group();group.add(pivot);
 const body=part(pivot,bodyGeometry,skin(look),0,0,0,1,1,.92);
 part(pivot,sphere,look.accent,0,1.38,.49,.463,.427,.14);
 const face=part(pivot,sphere,'#fff9eb',0,1.4,.52,.426,.394,.135);
 const eyes=[];
 for(const sign of [-1,1]){
   eyes.push(part(pivot,sphere,mat('#182137',.15),sign*.15,1.43,.65,.061,.115,.045));
   if(isHero){part(pivot,sphere,'#ffffff',sign*.15-.015,1.475,.688,.017,.025,.009);
   part(pivot,sphere,'#f4b6c7',sign*.28,1.26,.625,.065,.028,.012);}
 }
 const arms=[],feet=[];
 for(const sign of [-1,1]){
   const arm=new THREE.Group();arm.position.set(sign*.56,1.28,0);pivot.add(arm);
   part(arm,sphere,look.color,sign*.07,-.22,.025,.18,.36,.21);
   if(isHero)part(arm,sphere,look.color,sign*.02,-.4,.16,.1,.12,.11);arm.rotation.z=sign*.27;arms.push(arm);
   const foot=part(pivot,sphere,look.accent,sign*.26,.17,.15,.255,.19,.34);feet.push(foot);
   if(isHero)part(foot,sphere,'#fff7e6',0,-.52,.05,.96,.15,.91);
 }
 const accessory=new THREE.Group();pivot.add(accessory);let propeller=null;
 const hat=look.hat||'none',accent=look.accent;
 if(hat==='cap'){
   part(accessory,capGeometry,accent,0,1.86,0,.63,.43,.58);part(accessory,sphere,accent,0,1.87,.48,.58,.06,.46);
   part(accessory,sphere,'#fff8eb',0,2.03,.51,.14,.14,.035);part(accessory,sphere,look.color,0,2.29,0,.07,.05,.07);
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
   part(propeller,sphere,'#ff805e',0,0,0,.68,.04,.12);part(propeller,sphere,'#68e4d3',0,0,0,.12,.04,.68);part(propeller,sphere,'#fff2bc',0,.05,0,.1,.08,.1);
 }else if(hat==='party'){
   part(accessory,cone,accent,0,2.27,0,.42,.85,.42);part(accessory,sphere,'#fff8ef',0,2.74,0,.13,.13,.13);
   for(let i=0;i<9;i++)part(accessory,sphere,i%2?'#fff3b8':look.color,Math.sin(i*2.4)*(.36-i*.025),1.98+i*.065,Math.cos(i*2.4)*(.36-i*.025),.045,.045,.045);
 }else if(hat==='headphones'){
   const band=part(accessory,ring,'#34324f',0,1.63,0,.68,.68,.6);band.rotation.y=Math.PI/2;
   for(const sign of [-1,1]){part(accessory,sphere,'#34324f',sign*.64,1.52,0,.16,.28,.28);part(accessory,sphere,accent,sign*.74,1.52,0,.08,.21,.21);}
 }
 const shadowMat=new THREE.MeshBasicMaterial({color:'#1b3656',transparent:true,opacity:.18,depthWrite:false});const shadow=part(group,new THREE.CircleGeometry(.76,24),shadowMat,0,.018,0);shadow.rotation.x=-Math.PI/2;
 if(isHero)pivot.traverse(o=>{if(o.isMesh)o.castShadow=true;});
 else pivot.traverse(o=>{if(o.geometry===sphere)o.geometry=lowSphere;else if(o.geometry===bodyGeometry)o.geometry=lowBody;else if(o.geometry===capGeometry)o.geometry=lowCap;});
 group.userData={pivot,arms,feet,eyes,shadow,body,face,accessory,propeller};return group;
}
export function disposeBean(bean){bean.userData.shadow.geometry.dispose();bean.userData.shadow.material.dispose();}
export function animateBeanExtra(model,time,speed=0){const d=model.userData;for(const eye of d.eyes)eye.scale.y=((time%4.7)<.11?.025:.115);if(d.propeller)d.propeller.rotation.y=time*(6+speed);d.accessory.rotation.z=Math.sin(time*3)*.025;}
