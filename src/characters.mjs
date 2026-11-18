import * as THREE from './vendor/three.module.js';
import {softCylinder,softBox} from './soft-shapes.mjs';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {pom,bowLoop,earPanel,paddle,coronet} from './hat-sculpt.mjs';
const sphere=new THREE.SphereGeometry(1,48,32),cylinder=new THREE.CylinderGeometry(1,1,1,48),ring=new THREE.TorusGeometry(1,.08,16,64);
const bodyGeometry=new THREE.CapsuleGeometry(.57,.68,20,48);
// Each row is the center, width and depth of an elliptical cross-section.
// The shifting centers form the bend from shoulder to palm and heel to toe.
function moldedLimb(rows, segments, slices, thumb = false) {
 const centerline = new THREE.CatmullRomCurve3(rows.map(([x,y,z]) => new THREE.Vector3(x,y,z)), false, 'catmullrom', .4);
 const radii = new THREE.CatmullRomCurve3(rows.map(row => new THREE.Vector3(row[3],row[4],0)), false, 'catmullrom', .4);
 const vertices = [], normals = [], indices = [];
 function point(t, angle) {
  const center = centerline.getPoint(t);
  const radius = radii.getPoint(t);
  // A single rounded thumb lobes toward the front and inside of the palm.
  const thumbWeight = thumb ? Math.exp(-Math.pow((t-.29)/.155,2)) * Math.pow(Math.max(0,Math.cos(angle-2.18)),5) : 0;
  center.x += Math.cos(angle) * radius.x * (1 + thumbWeight*.48);
  center.z += Math.sin(angle) * radius.y * (1 + thumbWeight*.48);
  return center;
 }
 for(let row=0; row<=slices; row++) {
  const t = row/slices;
  // Evaluate slightly inside either pole to get a stable tangent.
  const sample = THREE.MathUtils.clamp(t,.001,.999);
  for(let side=0; side<segments; side++) {
   const angle = side/segments * Math.PI*2;
   const position = point(t,angle);
   const vertical = point(sample+.0005,angle).sub(point(sample-.0005,angle));
   const around = point(sample,angle+.001).sub(point(sample,angle-.001));
   const normal = vertical.cross(around).normalize();
   vertices.push(position.x,position.y,position.z);
   normals.push(normal.x,normal.y,normal.z);
   if(row===slices) continue;
   const a=row*segments+side, b=row*segments+(side+1)%segments;
   if(row>0) indices.push(a,a+segments,b);
   if(row<slices-1) indices.push(b,a+segments,b+segments);
  }
 }
 const geometry = new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geometry.setIndex(indices);
 return geometry;
}
const mittenRings = [
 [.10,-.65,.075,0,0],[.10,-.62,.072,.11,.10],[.105,-.54,.065,.173,.147],
 [.102,-.42,.04,.18,.16],[.083,-.315,.019,.144,.136],[.055,-.19,0,.145,.15],
 [.023,-.04,0,.147,.144],[0,.071,0,.092,.086],[0,.10,0,0,0]
];
const footRings = [
 [0,-.399,.098,0,0],[0,-.39,.109,.148,.213],[0,-.366,.127,.197,.26],
 [0,-.302,.132,.215,.289],[0,-.23,.087,.202,.255],[0,-.16,.028,.145,.17],
 [0,-.07,0,.13,.134],[0,.048,0,.103,.098],[0,.087,0,0,0]
];
const mittenGeometry = moldedLimb(mittenRings,32,30,true);
const footGeometry = moldedLimb(footRings,32,30);
mittenGeometry.userData.lowDetail = moldedLimb(mittenRings,10,10,true);
footGeometry.userData.lowDetail = moldedLimb(footRings,10,8);
// Instanced transforms must keep positive determinants. Mirror the mitten
// once and reverse its winding so both hands still receive the same light.
const leftMitten=mittenGeometry.userData.lowDetail.clone().scale(-1,1,1);
const leftIndices=leftMitten.index.array;
for(let i=0;i<leftIndices.length;i+=3){const first=leftIndices[i];leftIndices[i]=leftIndices[i+1];leftIndices[i+1]=first;}
const lowBody=new THREE.CapsuleGeometry(.57,.68,5,16),lowSphere=new THREE.SphereGeometry(1,10,7),lowCap=new THREE.SphereGeometry(1,20,10,0,Math.PI*2,0,Math.PI/2);
const capGeometry=new THREE.SphereGeometry(1,28,14,0,Math.PI*2,0,Math.PI/2);
const cone=new THREE.ConeGeometry(1,1,24);const cache=new Map(),patterns=new Map();
const accessoryGeometries=new Map();
function accessoryGeometry(key,create){if(!accessoryGeometries.has(key)){const geometry=create();geometry.userData.shared=true;accessoryGeometries.set(key,geometry);}return accessoryGeometries.get(key);}
function profileGeometry(key,points){return accessoryGeometry(key,()=>{
 const curve=new THREE.CatmullRomCurve3(points.map(([r,y])=>new THREE.Vector3(r,y,0)),false,'centripetal');
 const profile=curve.getPoints(64).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),g=new THREE.LatheGeometry(profile,64);
 const low=new THREE.LatheGeometry(curve.getPoints(12).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)),20);low.userData.shared=true;
 g.userData.profile=profile;g.userData.lowDetail=low;return g;
});}
function tubeGeometry(key,points,r=.012){return accessoryGeometry(key,()=>{
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),g=new THREE.TubeGeometry(curve,64,r,8,false),low=new THREE.TubeGeometry(curve,20,r,5,false);low.userData.shared=true;g.userData.lowDetail=low;return g;
});}
function profileRadius(geometry,y){const points=geometry.userData.profile;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(y>=a.y&&y<=b.y)return THREE.MathUtils.lerp(a.x,b.x,(y-a.y)/(b.y-a.y||1));}return points.at(-1).x;}
// Open lower rims surround the capsule; a hidden bottom disk would slice through it.
const capShell=profileGeometry('cap-shell-v13',[[.55,0],[.58,.05],[.59,.16],[.57,.29],[.50,.42],[.39,.51],[.23,.57],[.1,.6],[0,.61]]);
const baseballShell=profileGeometry('baseball-shell-v13',[[.54,0],[.576,.04],[.578,.14],[.54,.26],[.45,.37],[.315,.445],[.16,.485],[0,.5]]);
const knitShell=profileGeometry('knit-shell-v13',[[.55,0],[.6,.055],[.62,.18],[.60,.34],[.53,.50],[.41,.62],[.24,.69],[.1,.71],[0,.715]]);
const bucketShell=profileGeometry('bucket-shell-v13',[[.55,0],[.61,.06],[.62,.2],[.58,.38],[.51,.49],[.35,.55],[.16,.575],[0,.58]]);
const partyShell=profileGeometry('party-shell-v13',[[.53,0],[.555,.045],[.548,.11],[.49,.25],[.40,.45],[.28,.69],[.16,.91],[.08,1.04],[.035,1.09],[0,1.105]]);
const bucketBrim=profileGeometry('bucket-brim-v13',[[.54,-.04],[.63,-.08],[.76,-.10],[.79,-.06],[.77,-.01],[.64,.07],[.55,.1]]);
const crownCuff=profileGeometry('crown-cuff-v13',[[.535,-.145],[.58,-.145],[.62,-.09],[.62,.09],[.58,.145],[.535,.145]]);
const brimGeometry=accessoryGeometry('cap-brim-v13',()=>{
 // The rear arc wraps the front of the dome instead of cutting across its center.
 const shape=new THREE.Shape();shape.moveTo(-.46,.33);shape.bezierCurveTo(-.57,.52,-.49,.75,-.26,.82);shape.bezierCurveTo(-.1,.87,.1,.87,.26,.82);shape.bezierCurveTo(.49,.75,.57,.52,.46,.33);shape.quadraticCurveTo(0,.71,-.46,.33);
 const curvedBill=(bevelSegments,curveSegments)=>{
  const g=new THREE.ExtrudeGeometry(shape,{depth:.04,bevelEnabled:true,bevelThickness:.024,bevelSize:.025,bevelSegments,steps:1,curveSegments});g.rotateX(Math.PI/2);
  const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)+.045*(1-(x/.56)**2)-.07*Math.max(0,(z-.5)/.4));}g.computeVertexNormals();return g;
 };
 const geometry=curvedBill(7,40);geometry.userData.lowDetail=curvedBill(2,7);return geometry;
});
let textureAnisotropy=1;
export function configureCharacterTextures(maxAnisotropy=1){
 textureAnisotropy=Math.max(1,Math.min(8,Number.isFinite(maxAnisotropy)?maxAnisotropy:1));
 for(const material of patterns.values()){material.map.anisotropy=textureAnisotropy;material.map.needsUpdate=true;}
}
function capsuleFront(x,y){const capY=Math.max(0,Math.abs(y-1.15)-.34);return 1.05*Math.sqrt(Math.max(0,.57*.57-x*x-capY*capY));}
// Follow the capsule's UV projection so the oval shares the torso's vertices
// even during a squash or tumble, including when viewed exactly in profile.
function printFace(context,rx,ry,color){
 const radius=.57,height=.68,arc=radius*Math.PI/2;
 context.fillStyle=color;context.beginPath();
 for(let i=0;i<=112;i++){
  const angle=i/112*Math.PI*2,x=rx*Math.cos(angle),y=.30+ry*Math.sin(angle);
  const above=Math.max(0,y-height/2),section=Math.sqrt(radius*radius-above*above);
  const u=Math.acos(-x/section)/(2*Math.PI);
  const distance=above?arc+height+radius*Math.asin(above/radius):arc+y+height/2;
  const v=1-distance/(2*arc+height);
  if(i)context.lineTo(u*256,v*256);else context.moveTo(u*256,v*256);
 }
 context.closePath();context.fill();
}
const eyeMaterial=new THREE.MeshPhysicalMaterial({color:'#231733',roughness:.22,clearcoat:.55,clearcoatRoughness:.18});
function mat(color){if(!cache.has(color)){const m=new THREE.MeshPhysicalMaterial({color,roughness:.42,metalness:0,clearcoat:.28,clearcoatRoughness:.34,sheen:.1,sheenColor:'#fff4eb',sheenRoughness:.8});m.userData.shared=true;cache.set(color,m);}return cache.get(color);}
function part(parent,geo,material,x,y,z,sx=1,sy=1,sz=1){if(geo===cylinder){geo=softCylinder(sx,sy);sz=sz/sx;sx=sy=1;}const m=new THREE.Mesh(geo,typeof material==='string'?mat(material):material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function star(c,x,y,size){c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?size*.43:size;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}c.closePath();c.fill();}
function skin(look,isHero){
 const size=isHero?2048:256,key=[look.color,look.accent,look.pattern,size].join();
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
 printFace(c,.418,.382,look.accent);printFace(c,.391,.355,'#fffaf0');
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.anisotropy=textureAnisotropy;
 const m=new THREE.MeshPhysicalMaterial({map,roughness:.46,metalness:0,clearcoat:.26,clearcoatRoughness:.35,sheen:.1,sheenColor:'#fff4eb',sheenRoughness:.8});m.userData={skinKey:key,references:1};patterns.set(key,m);return m;
}
const contactPlane=new THREE.PlaneGeometry(1.65,1.65);
let contactMaterial;
function contactShadow(){
 if(!contactMaterial){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,4,32,32,31);
  gradient.addColorStop(0,'rgba(45,45,80,.3)');gradient.addColorStop(1,'rgba(45,45,80,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  contactMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false});
 }
 return contactMaterial;
}

function crowdGeometry(geometry){
 if(geometry===sphere)return lowSphere;
 if(geometry===bodyGeometry)return lowBody;
 if(geometry===capGeometry)return lowCap;
 if(geometry.userData.lowDetail)return geometry.userData.lowDetail;
 if(geometry instanceof RoundedBoxGeometry){
  const {width,height,depth,radius}=geometry.parameters;
  geometry.userData.lowDetail=new RoundedBoxGeometry(width,height,depth,1,radius);
 }else if(geometry.isBufferGeometry&&geometry.type==='LatheGeometry'){
  const {points}=geometry.parameters;
  // Two samples per fillet keep the top and side tangent at race distance.
  const arc=(points.length-4)/2,half=Math.round(arc/2);
  const profile=[points[0],points[1],points[1+half],points[1+arc],points[2+arc],points[2+arc+half],points[2+arc*2],points.at(-1)];
  geometry.userData.lowDetail=new THREE.LatheGeometry(profile,20);
 }
 return geometry.userData.lowDetail||geometry;
}

export function createBean(look,isHero=false){
 // A small hierarchy: torso -> face/hat socket, shoulder pivots, hip pivots.
 const group=new THREE.Group(),pivot=new THREE.Group();group.add(pivot);
 const body=part(pivot,bodyGeometry,skin(look,isHero),0,1.15,0,1,1,1.05);
 const head=new THREE.Group();body.add(head);head.position.y=-body.position.y;head.scale.z=1/body.scale.z;
 const eyes=[];
 for(const sign of [-1,1]){
  const eye=part(head,sphere,eyeMaterial,sign*.144,1.49,capsuleFront(sign*.144,1.49)+.002,.059,.108,.045);
  eye.rotation.y=sign*.24;
  eyes.push(eye);
  if(isHero)part(eye,sphere,'#fff9ec',-.24,.32,.86,.24,.17,.19);
 }
 const arms=[],legs=[],feet=[];
 for(const sign of [-1,1]){
   const arm=new THREE.Group();arm.position.set(sign*.52,1.36,0);pivot.add(arm);
   part(arm,mittenGeometry,look.color,0,0,0,sign,1,1);
   arm.rotation.z=sign*.17;arms.push(arm);
   const leg=new THREE.Group();leg.position.set(sign*.25,.4,0);pivot.add(leg);legs.push(leg);
   feet.push(part(leg,footGeometry,look.color,0,0,0));
 }
 // Every accessory uses the same fitted head socket, including during a tumble.
 const accessory=new THREE.Group();accessory.scale.z=1.05;head.add(accessory);let propeller=null;
 const hat=look.hat||'none',accent=look.accent,cream='#fff2d8';
 const torus=(parent,color,x,y,z,r,thickness=.065)=>{const geo=accessoryGeometry(`trim:${r}:${thickness}`,()=>{const g=new THREE.TorusGeometry(r,thickness,16,64),low=new THREE.TorusGeometry(r,thickness,6,24);low.userData.shared=true;g.userData.lowDetail=low;return g;}),m=part(parent,geo,color,x,y,z);m.rotation.x=Math.PI/2;return m;};
 const badge=(parent,x,y,z,color=cream)=>{part(parent,softBox(.28,.24,.075,.075),color,x,y,z);const mark=part(parent,softBox(.06,.13,.045,.025),accent,x,y,z+.05);mark.rotation.z=-.3;};
 const paddedBand=(color,y=1.85,r=.56)=>torus(accessory,color,0,y,0,r,.075);
 if(hat==='cap'||hat==='propeller'){
   // A fitted six-panel crown and short curved bill, rather than a wide helmet rim.
   part(accessory,baseballShell,accent,0,1.78,0);torus(accessory,look.color,0,1.80,0,.547,.036);
   part(accessory,brimGeometry,accent,0,1.84,0);
   if(isHero)part(accessory,tubeGeometry('bill-binding',[[.49,1.806,.43],[.43,1.804,.67],[.26,1.811,.79],[0,1.827,.827],[-.26,1.811,.79],[-.43,1.804,.67],[-.49,1.806,.43]],.014),cream,0,0,0);
   const seamColor=new THREE.Color(accent).lerp(new THREE.Color(cream),.28).getStyle();
   if(isHero)for(let i=0;i<6;i++){const a=i*Math.PI/3,points=Array.from({length:28},(_,j)=>{const y=.04+j/27*.448,r=profileRadius(baseballShell,y)+.005;return[Math.sin(a)*r,1.78+y,Math.cos(a)*r];});const seam=part(accessory,tubeGeometry('cap-panel-v13:'+i,points,.008),seamColor,0,0,0);seam.userData.noShadow=true;}
   const capBadge=new THREE.Group();capBadge.position.set(0,2.01,profileRadius(baseballShell,.23)+.016);capBadge.rotation.x=Math.atan((profileRadius(baseballShell,.24)-profileRadius(baseballShell,.22))/.02);accessory.add(capBadge);
   part(capBadge,softBox(.17,.13,.035,.03),cream,0,0,0);
   const emblem=part(capBadge,softBox(.04,.075,.023,.016),look.color,0,0,.026);emblem.rotation.z=-.25;
   part(accessory,sphere,look.color,0,2.29,0,.085,.045,.085);
   if(hat==='propeller'){
    part(accessory,softCylinder(.065,.14),cream,0,2.36,0);propeller=new THREE.Group();propeller.position.y=2.445;accessory.add(propeller);
    for(let i=0;i<3;i++){
     const a=i*Math.PI*2/3,blade=part(propeller,paddle,['#fa8975','#7ae5d0','#ffe297'][i],Math.cos(a)*.27,0,-Math.sin(a)*.27,.32,.067,.145);
     blade.rotation.y=a;
    }
    part(propeller,sphere,cream,0,.042,0,.102,.095,.102);
   }
 }else if(hat==='beanie'){
   part(accessory,knitShell,accent,0,1.74,0);
   part(accessory,softCylinder(.62,.25),look.color,0,1.86,0);paddedBand(accent,1.98,.574);torus(accessory,accent,0,1.78,0,.60,.065);
   // Broad knitted ribs read at gameplay distance, with no thin wire detailing.
   if(isHero)for(let i=0;i<10;i++){const a=i*Math.PI/5,points=Array.from({length:28},(_,j)=>{const y=.23+j/27*.46,r=profileRadius(knitShell,y)+.01;return[Math.sin(a)*r,1.74+y,Math.cos(a)*r];});const rib=part(accessory,tubeGeometry('knit-rib-v13:'+i,points,.018),accent,0,0,0);rib.userData.noShadow=true;}
   part(accessory,pom,cream,.045,2.54,-.018,.235,.219,.235);badge(accessory,0,1.86,.627);
 }else if(hat==='crown'){
   // A padded toy crown: five fat rounded lobes embedded into a broad cuff.
   part(accessory,crownCuff,'#ffcd51',0,1.9,0);torus(accessory,'#ffeaa2',0,1.82,0,.575,.065);
   part(accessory,coronet,'#ffdb71',0,1.96,0);
   for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5;
    const gem=part(accessory,sphere,i%2?look.color:accent,Math.sin(a)*.606,1.935,Math.cos(a)*.606,.095,.114,.056);gem.rotation.y=a;
    if(isHero)part(accessory,sphere,'#ffeab2',Math.sin(a)*.56,2.474,Math.cos(a)*.56,.07,.068,.07);
   }
 }else if(hat==='party'){
   part(accessory,partyShell,accent,0,1.78,0);torus(accessory,cream,0,1.81,0,.55,.05);
   const points=Array.from({length:97},(_,i)=>{const t=i/96,a=t*Math.PI*3.4,y=.15+t*.85,r=profileRadius(partyShell,y)+.022;return [Math.sin(a)*r,1.78+y,Math.cos(a)*r];});part(accessory,tubeGeometry('party-piping-v13',points,.03),look.color,0,0,0);
   part(accessory,pom,cream,0,2.916,0,.159,.15,.159);
   if(isHero)torus(accessory,look.color,0,1.857,0,.549,.019);
 }else if(hat==='headphones'){
   const points=Array.from({length:25},(_,i)=>{const a=i*Math.PI/24;return [Math.cos(a)*.67,1.55+Math.sin(a)*.69,-.055];});part(accessory,tubeGeometry('headphone-band-v10',points,.12),'#514568',0,0,0);
   const cushion=Array.from({length:17},(_,i)=>{const a=.22*Math.PI+i*.56*Math.PI/16;return [Math.cos(a)*.67,1.55+Math.sin(a)*.69,-.055];});part(accessory,tubeGeometry('headphone-cushion-v10',cushion,.083),accent,0,.035,.065);
   for(const side of [-1,1]){
    part(accessory,sphere,'#514568',side*.61,1.53,-.05,.18,.32,.27);
    part(accessory,sphere,accent,side*.735,1.55,-.05,.154,.274,.245);
    const disk=part(accessory,softCylinder(.148,.044),cream,side*.867,1.55,-.05);disk.rotation.z=Math.PI/2;
    if(isHero)for(let i=-1;i<=1;i++)part(accessory,softBox(.025,.08+.045*(1-Math.abs(i)),.029,.012),look.color,side*.89,1.55,-.05+i*.06);
   }
 }else if(hat==='bucket'){
   part(accessory,bucketShell,accent,0,1.78,0);
   part(accessory,bucketBrim,accent,0,1.83,0);torus(accessory,look.color,0,1.95,0,.62,.045);
   torus(accessory,cream,0,1.77,0,.775,.027);badge(accessory,0,2.11,.615);
   if(isHero)for(const side of [-1,1]){
    const vent=torus(accessory,cream,side*.597,2.05,-.06,.043,.012);
    vent.rotation.set(0,Math.PI/2,0);
   }
 }else if(hat==='bow'){
   // The bow is sewn to a thick headband, rather than floating above the head.
   paddedBand(look.color,1.88,.53);const bow=new THREE.Group();bow.position.set(.06,2.12,.34);bow.rotation.z=-.14;accessory.add(bow);
   for(const side of [-1,1]){const loop=part(bow,bowLoop,accent,side*.29,.08,0,.35,.31,.205);loop.rotation.set(0,side<0?Math.PI:0,side*.16,'ZYX');const tail=part(bow,softBox(.23,.36,.16,.085),accent,side*.19,-.2,.21);tail.rotation.z=side*.27;}
   part(bow,softBox(.25,.32,.34,.1),look.color,0,.04,.07);
 }else if(hat==='bunny'){
   part(accessory,capShell,accent,0,1.77,0,1,.72,1);torus(accessory,cream,0,1.84,0,.565,.065);
   for(const side of [-1,1]){const ear=new THREE.Group();ear.position.set(side*.25,2.13,0);ear.rotation.z=side<0?.33:-.13;ear.rotation.x=side<0?-.12:.08;accessory.add(ear);part(ear,earPanel,accent,0,.38,0,.21,.50,.2);part(ear,earPanel,'#ffc5d5',0,.41,.128,.128,.35,.051);}
   part(accessory,pom,cream,0,1.97,-.54,.18,.18,.15);
 }else if(hat==='aviator'){
   part(accessory,capShell,accent,0,1.77,0,1,.86,1);torus(accessory,'#f7dbb2',0,1.82,0,.565,.065);
   for(const side of [-1,1]){part(accessory,sphere,accent,side*.53,1.73,-.075,.18,.31,.25);part(accessory,sphere,'#f1d4aa',side*.62,1.67,.04,.09,.22,.15);part(accessory,sphere,'#5a4a5d',side*.23,2.09,.5,.245,.19,.13);part(accessory,sphere,'#9cdce7',side*.23,2.1,.602,.18,.13,.055);part(accessory,sphere,'#edfaff',side*.27,2.145,.646,.05,.025,.012);}
   part(accessory,softBox(.14,.09,.1,.035),cream,0,2.09,.6);
   if(isHero){
    const strap=torus(accessory,'#735269',0,1.988,-.012,.545,.042);strap.scale.y=.97;
    part(accessory,softBox(.18,.125,.055,.026),'#e9bb7d',.01,1.985,-.565);
    for(const side of [-1,1]){const rim=torus(accessory,cream,side*.23,2.105,.576,.173,.018);rim.rotation.set(0,0,0);rim.scale.set(1.105,.78,1);}
   }
 }
 // Give the headwear a little damped heft around its attachment, not the feet.
 for(const child of accessory.children)child.position.y-=1.85;
 accessory.position.y=1.85;
 const shadow=part(group,contactPlane,contactShadow(),0,.025,0);shadow.rotation.x=-Math.PI/2;
 const silhouette=[];let silhouetteMaterial=null;
 if(isHero){
   silhouetteMaterial=new THREE.MeshBasicMaterial({color:'#b6b4c5',transparent:true,opacity:.72,depthTest:false,depthWrite:false});
   for(const source of [body,...arms.flatMap(a=>a.children),...legs.flatMap(l=>l.children)]){const ghost=new THREE.Mesh(source.geometry,silhouetteMaterial);ghost.position.copy(source.position);ghost.scale.copy(source.scale);ghost.renderOrder=20;ghost.visible=false;source.parent.add(ghost);silhouette.push(ghost);}
 }
 pivot.traverse(o=>{if(o.isMesh&&o.material!==silhouetteMaterial){o.castShadow=isHero&&!o.userData.noShadow;o.receiveShadow=true;}});
 eyes.forEach(eye=>eye.traverse(o=>{o.castShadow=false;}));
 const shadowCasters=[];pivot.traverse(o=>{if(o.isMesh&&o.material!==silhouetteMaterial&&!eyes.some(eye=>o===eye||o.parent===eye)&&!o.userData.noShadow&&!o.material.transparent)shadowCasters.push(o);});
 if(!isHero){
  const joints=new Set([pivot,accessory,propeller,...arms,...legs,...eyes]);
  pivot.traverse(o=>{
   if(o.isMesh){
    if(o.geometry===mittenGeometry&&o.scale.x<0){o.geometry=leftMitten;o.scale.x=1;}
    else o.geometry=crowdGeometry(o.geometry);
   }
   // Seams, badges and every other rigid piece keep their local transform
   // as the animated joints above them turn, blink, or tumble.
   if(!joints.has(o)){o.updateMatrix();o.matrixAutoUpdate=false;}
  });
 }
 group.userData={look:{...look},pivot,head,arms,legs,feet,eyes,shadow,body,accessory,propeller,silhouette,silhouetteMaterial,shadowCasters,blinkOffset:Math.random()*5};return group;
}
export function disposeBean(bean){
 const d=bean.userData;if(d.disposed)return;d.disposed=true;
 const material=d.body.material;if(--material.userData.references===0){patterns.delete(material.userData.skinKey);material.map.dispose();material.dispose();}
 d.silhouetteMaterial?.dispose();
}
export function animateBeanExtra(model,time,speed=0,state={},dt=1/60){
 const d=model.userData,blend=1-Math.exp(-dt*28),blink=(time+d.blinkOffset)%4.3,hit=state.stun>0||(state.reactionKind==='hit'&&state.reaction>.4),shut=hit||blink<.13,air=state.grounded===false;
 d.eyes.forEach((eye,i)=>{const target=shut?.015:air?.125:.108;eye.scale.y+=(target-eye.scale.y)*blend;eye.rotation.z+=((hit?(i?-.2:.2):0)-eye.rotation.z)*blend;});
 if(d.propeller)d.propeller.rotation.y=time*(6+speed);
 const target=(state.stun>0?Math.sin(time*13)*.026:Math.sin(time*5.2+d.blinkOffset)*Math.min(speed*.0025,.014));
 d.hatVelocity=(d.hatVelocity||0)+((target-d.accessory.rotation.z)*72-(d.hatVelocity||0)*13)*dt;
 d.accessory.rotation.z+=d.hatVelocity*dt;
}
