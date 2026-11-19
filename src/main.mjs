import {combineFixtures} from './course-fixtures.mjs';
import * as THREE from './vendor/three.module.js';
import { SPIN, spinAngle, spinSectorState, BEAN_SCALE, BEAN_HEIGHT, Match, PRESETS, PATTERNS, HATS, ROUND_INFO, TRACKS, PROFILE, RACE_FINISH, trackHeight, SWEEPERS, BUMPERS } from './simulation.mjs';
import {softBox,softCylinder,softExtrude,honeyGeometry} from './soft-shapes.mjs';
import {collapsePose,hexCollapsePose,smoothstep,tumblePose} from './motion.mjs';
import {foamMaterial,setStudioFinish} from './foam.mjs';
import {buildRaceRides} from './ride-props.mjs';
import {buildRaceProps} from './race-props.mjs';
import {pushCandidate} from './race-toys.mjs';
import {buildArenaProps} from './arena-props.mjs';
import {courseShot,TOUR_DURATION} from './course-shots.mjs';
import {createSunshine} from './sunshine.mjs';
import {checkerGeometry} from './checkerboard.mjs';
import {honeyPrint, sectorPrint, setHoneyUVs, setSectorUVs} from './pad-print.mjs';
import {puffClouds} from './puff-clouds.mjs';
import {wardrobeIcons} from './wardrobe-icons.mjs';
import {createCrownTrophy} from './crown-trophy.mjs';
import {bindTurntable,buildWardrobeStage,lobbyBackdrop} from './lobby-backdrop.mjs';
import {renderScale,FrameBudget} from './render-quality.mjs';
import {buildCelebration} from './celebration.mjs';

import {createBean,disposeBean,animateBeanExtra,configureCharacterTextures} from './characters.mjs';
import {batchCrowd} from './crowd-batch.mjs';
import {PartyAudio} from './audio.mjs';
import {buildScenery,skyTexture} from './scenery.mjs';
import {cameraRelativeInput,mouseOrbit,orbitPosition,edgeOrbit,clipCameraAtDoors} from './controls.mjs';
const audio=new PartyAudio();let scenery=null,sunLight=null,cameraDistance=11.2,customizing=true,mouseGrab=false,lastFootstep=0,captureFailed=false,orbitPrimed=false;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const saved=load('bean-bash-look',{});
let appearance={...PRESETS[0],hat:'cap',...saved};
if(!HATS.includes(appearance.hat))appearance.hat='none';
if(!/^#[0-9a-f]{6}$/i.test(appearance.color))appearance.color=PRESETS[0].color;
if(!/^#[0-9a-f]{6}$/i.test(appearance.accent))appearance.accent=PRESETS[0].accent;
if(!PATTERNS.includes(appearance.pattern))appearance.pattern='solid';
let preferences={sound:true,voices:true,music:true,quality:'auto',sensitivity:1,musicVolume:.35,...load('bean-bash-settings-v2',{})};
let renderer,post,scene,camera,world,beanGroup,hero,match=null,menuOpen=false,inLobby=true,victory=false;
let crowdBatch=null;
let raceProps=null,arenaProps=null,updateRides=null;
let tour=null,courseCard=false,announcement=null;
const announcementQueue=[];
const markerPoint=new THREE.Vector3(),tileWhite=new THREE.Color('#fffaf3');
let modelMap=new Map(),tileMeshes=[],spinSectors=[],sweeperMeshes=[],softProps=[];
const frameBudget=new FrameBudget();
const previousPosition=new Float32Array(60*3);
let canInterpolate=false,previousCameraId=-1;
const previousAnchor=new THREE.Vector3(), orbitGoal=new THREE.Vector3();
let lastHudAt=-1,hudPhase='',shadowGroupAt=-1,detailedShadows=new Set();
let lastDetailAt=-10;
const courseDetails=[];
function showNearbyDetails(z) {
  if(!courseDetails.length)return;
  const full=preferences.quality==='high'||courseCard||tour;
  for(const item of courseDetails){
    const range=preferences.quality==='low'?item.lowRange:item.range;
    const near=full||Math.abs(item.z-z)<range+(item.shown?6:0);
    if(near!==item.shown){item.shown=near;if(near)item.mesh.layers.enable(0);else item.mesh.layers.disable(0);}
  }
}
const poseTarget=new THREE.Vector3();
let lastTime=0,accumulator=0,globalTime=0,cameraYaw=0,cameraPitch=0.48,dragging=false,lastPointer={x:0,y:0};
let spectatorId=0,lastCount=-1,toastUntil=0,resultShown=false,audioContext,musicTimer,lastDialogFocus;
const occlusionRay=new THREE.Raycaster();const occluders=[],occlusionHits=[],occlusionDirection=new THREE.Vector3();let lastOcclusionCheck=0,sceneryOccluded=false;
const keys=new Set();let jumpQueued=false,diveQueued=false,autoRun=false;
const matCache=new Map(),lookCache=new Map();
const geometries={sphere:new THREE.SphereGeometry(1,28,18),body:new THREE.CapsuleGeometry(.58,.65,8,20),cylinder:new THREE.CylinderGeometry(1,1,1,48),hex:honeyGeometry(),ring:new THREE.TorusGeometry(1,.1,16,64),circle:new THREE.CircleGeometry(1,48)};
const mats={};
setHoneyUVs(geometries.hex);
let clouds = null;
function material(color,roughness=.72){return foamMaterial(color,roughness);}
function mesh(geometry,color,x,y,z,sx=1,sy=1,sz=1,parent=world){const m=new THREE.Mesh(geometry,typeof color==='string'||typeof color==='number'?material(color):color);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.receiveShadow=true;m.castShadow=(m.material.isMeshStandardMaterial||m.material.isMeshPhongMaterial)&&!m.material.transparent;parent.add(m);return m;}
function box(color,x,y,z,sx,sy,sz,parent=world){return mesh(softBox(sx,sy,sz),color,x,y,z,1,1,1,parent);}
function sphere(color,x,y,z,sx,sy,sz,parent=world){return mesh(geometries.sphere,color,x,y,z,sx,sy,sz,parent);}
function cylinder(color,x,y,z,r,h,parent=world){return mesh(softCylinder(r,h),color,x,y,z,1,1,1,parent);}

function poseBean(model,b,time,dt=1/60){
 const d=model.userData,blend=1-Math.exp(-dt*16),smooth=(a,v)=>a+(v-a)*blend,speed=Math.hypot(b.vx,b.vz);
 if(!d.tumble){d.tumble=new THREE.Group();const carrier=new THREE.Group();model.add(d.tumble);d.tumble.add(carrier);carrier.position.y=-1;carrier.add(d.pivot);d.tumble.position.y=1;}
 const reaction=tumblePose(b.reaction,b.reactionDuration,b.reactionKind,b.rollSign);
 d.tumble.rotation.set(reaction.pitch,0,reaction.roll);d.tumble.position.y=1+reaction.lift;
 poseTarget.set(b.x,b.y,b.z);
 if(canInterpolate&&match?.phase==='playing'){
   const i=b.id*3,px=previousPosition[i],py=previousPosition[i+1],pz=previousPosition[i+2];
   const dx=b.x-px,dy=b.y-py,dz=b.z-pz,alpha=clamp(accumulator*60,0,1);
   if(dx*dx+dy*dy+dz*dz<36)poseTarget.set(px+dx*alpha,py+dy*alpha,pz+dz*alpha);
 }
 model.position.copy(poseTarget);
 const turn=Math.atan2(Math.sin(b.angle-model.rotation.y),Math.cos(b.angle-model.rotation.y));model.rotation.y+=turn*blend;
 animateBeanExtra(model,time,speed,b,dt);d.run=smooth(d.run||0,Math.min(1,speed/5));d.gait=(d.gait||0)+speed*dt*2.15;const phase=d.gait;
 if(b.grounded&&!d.wasGrounded){d.landedAt=time;d.springVelocity=(d.springVelocity||0)-2.5;}
 if(!b.grounded&&d.wasGrounded)d.takeoffAt=time;d.wasGrounded=b.grounded;
 d.spring=d.spring||0;d.springVelocity=(d.springVelocity||0)+(-110*d.spring-13*(d.springVelocity||0))*dt;d.spring+=d.springVelocity*dt;
 const lift=time-(d.takeoffAt??-10),anticipation=lift<.09?1-lift/.09:0;
 d.pivot.rotation.x=smooth(d.pivot.rotation.x,b.reaction>0?0:d.run*.075);
 d.pivot.rotation.z=smooth(d.pivot.rotation.z,b.stun>0?Math.sin(time*12)*b.stun*.24:Math.sin(phase)*.045*d.run-clamp(turn,-.2,.2)*.3);
 d.pivot.position.y=smooth(d.pivot.position.y,b.reaction>0?0:b.grounded?(1-Math.cos(phase*2))*.025*d.run:0);
 d.arms.forEach((a,i)=>{const wave=Math.sin(phase+i*Math.PI);a.rotation.x=smooth(a.rotation.x,b.dive>0?-1.35:b.grounded?wave*.65*d.run:-.45);a.rotation.z=smooth(a.rotation.z,(i===0?-1:1)*(b.grabbed>0?1.2:b.stun>0?1.05:b.grounded?.2:.7));});
 d.legs.forEach((leg,i)=>leg.rotation.x=smooth(leg.rotation.x,b.dive>0?-.35:b.grounded?Math.sin(phase+i*Math.PI+Math.PI)*.7*d.run:-.25));
 if(reaction.flail>0){d.arms.forEach((a,i)=>{a.rotation.x=smooth(a.rotation.x,Math.sin(time*15+i*2)*.8*reaction.flail);a.rotation.z=smooth(a.rotation.z,(i?1:-1)*(1+Math.sin(time*11+i)*.25)*reaction.flail);});d.legs.forEach((leg,i)=>leg.rotation.x=smooth(leg.rotation.x,Math.sin(time*13+i*Math.PI)*.8*reaction.flail));}
 const stretch=clamp(1+d.spring-(b.bump||0)*.35+(b.grounded?0:.06)-anticipation*.12,.82,1.13);d.pivot.scale.lerp(poseTarget.set(1/Math.sqrt(stretch),stretch,1/Math.sqrt(stretch)),blend);
 if(b.pushing>0)d.arms.forEach((a,i)=>{a.rotation.x=smooth(a.rotation.x,-1.1);a.rotation.z=smooth(a.rotation.z,(i?1:-1)*.45);});
 if(b.mantle){const u=clamp(b.mantle.age/.34,0,1);d.arms.forEach((a,i)=>{a.rotation.x=smooth(a.rotation.x,-2.4+u*1.5);a.rotation.z=smooth(a.rotation.z,(i?1:-1)*.3);});d.pivot.rotation.x=smooth(d.pivot.rotation.x,-.18+Math.sin(u*Math.PI)*.35);d.legs.forEach((leg,i)=>leg.rotation.x=smooth(leg.rotation.x,i?-.65:.5));}
 d.shadow.visible=b.grounded;d.shadow.position.y=(b.y-model.position.y)/BEAN_SCALE+.025;
}
function makeText(text,color='#253b3b',bg=null,w=2048,h=512){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
  if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h);}c.fillStyle=color;let size=Math.floor(h*.56);c.font=`900 ${size}px Arial`;while(c.measureText(text).width>w*.9&&size>12)c.font=`900 ${--size}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(text,w/2,h/2);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()??4);
  const m=new THREE.MeshBasicMaterial({map,transparent:!bg,side:THREE.DoubleSide});return m;
}
function addCloud(x,y,z,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);for(let i=0;i<4;i++)sphere('#f3fff6',(i-1.5)*1.9,Math.sin(i)*.6,0,1.7,1,1.2,g);return g;}
function clearWorld(){
  crowdBatch?.dispose();crowdBatch=null;
  canInterpolate=false;previousCameraId=-1;hudPhase='';shadowGroupAt=-1;
  courseDetails.length=0;lastDetailAt=-10;
  occluders.length=0;sceneryOccluded=false;
  if(world){const owned=new Set();world.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.ownedMaterial&&!owned.has(o.material)){owned.add(o.material);if(!o.material.map?.userData.shared)o.material.map?.dispose();o.material.dispose();}});}
  if(world){const disposed=new Set();for(const child of world.children){if(child===beanGroup){child.traverse(o=>{if(o.userData.shadow)disposeBean(o);});continue;}child.traverse(o=>{if(o.geometry&&!o.geometry.userData.shared&&!Object.values(geometries).includes(o.geometry)&&!disposed.has(o.geometry)){o.geometry.dispose();disposed.add(o.geometry);}if(o.material?.map?.isCanvasTexture&&o.material.type==='MeshBasicMaterial'){o.material.map.dispose();o.material.dispose();}});}scene.remove(world);}
  world=new THREE.Group();scene.add(world);beanGroup=new THREE.Group();world.add(beanGroup);modelMap.clear();tileMeshes=[];spinSectors=[];sweeperMeshes=[];softProps=[];scenery=null;raceProps=null;arenaProps=null;updateRides=null;particles.length=0;jumpTrails.clear();clouds=null;celebration=null;
}
// Moving the light in whole shadow texels keeps stationary receiver edges
// stable as the camera follows a runner. The sun direction remains constant.
const sunOffset=new THREE.Vector3(12,22,-8);
const shadowRight=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),sunOffset).normalize();
const shadowUp=new THREE.Vector3().crossVectors(sunOffset,shadowRight).normalize();
function followSun(anchor){
  const lightTarget=sunLight.target.position.copy(anchor);
  const shadow=sunLight.shadow,step=2*shadow.camera.right/shadow.mapSize.x;
  for(const axis of [shadowRight,shadowUp]){
    const coordinate=anchor.dot(axis);
    lightTarget.addScaledVector(axis,Math.round(coordinate/step)*step-coordinate);
  }
  sunLight.position.copy(lightTarget).add(sunOffset);
}
function fitShadows(){
  if(!sunLight)return;
  const studio=inLobby||victory,half=studio?(victory?6:4.5):15;
  const shadow=sunLight.shadow;
  const size=studio||preferences.quality==='high'?2048:1024;
  if(shadow.mapSize.x!==size){
    shadow.mapSize.set(size,size);
    shadow.map?.dispose();
    shadow.map=null;
  }
  Object.assign(shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:.5,far:studio?40:78});
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias=studio?.009:.022;shadow.bias=studio?-.00006:-.00008;
}
function syncRenderQuality(){fitShadows();renderer.setPixelRatio(renderScale(preferences.quality,inLobby||victory,innerWidth,innerHeight,devicePixelRatio,frameBudget.scale));renderer.setSize(innerWidth,innerHeight);post?.mode(inLobby||victory);}
let previewAngle=.08,previewTarget=.08,previewLook='';
function updatePreviewBean(){
  const key=[appearance.color,appearance.accent,appearance.pattern,appearance.hat].join('/');
  if(hero?.parent===beanGroup&&previewLook===key)return;
  if(hero?.parent===beanGroup){beanGroup.remove(hero);disposeBean(hero);}
  hero=createBean(appearance,true);
  hero.scale.setScalar(1.75);
  hero.rotation.y=previewAngle;
  hero.position.y=-.105;
  beanGroup.add(hero);
  previewLook=key;
}
function buildLobby(){
  setStudioFinish(true);
  if(sunLight){sunLight.position.set(-6,10,9);sunLight.target.position.set(0,0,0);}
  clearWorld();syncRenderQuality();scene.background=lobbyBackdrop();scene.fog=null;
  buildWardrobeStage({world,mesh});
  updatePreviewBean();
  camera.position.set(3.6,3.85,10.95);
  camera.lookAt(0,1.9,0);
  updateLobbyFraming();
}
function updateLobbyFraming(){
 if(!inLobby)return;const w=innerWidth,h=innerHeight;camera.clearViewOffset();
 camera.fov=w<=700?THREE.MathUtils.radToDeg(2*Math.atan(h/Math.min(1000,w*2.65))):Math.max(43,THREE.MathUtils.radToDeg(2*Math.atan(h/(w*1.58))));camera.updateProjectionMatrix();
 const centerX=w<=700?w*.25:w*.525;
 const centerY=w<=700?Math.min(h*.69,550):h*.495;
 camera.setViewOffset(w,h,w/2-centerX,h/2-centerY,w,h);
 camera.updateMatrixWorld();
 const frontEdge=new THREE.Vector3(.75,-.78,2.12).project(camera);
 $('#turntableControls').style.top=Math.min(h-45,(1-frontEdge.y)*h/2+10)+'px';
}
function addChecks(width,height,x,y,z,parent=world){
 const m=material('#ffffff').clone();m.vertexColors=true;m.side=THREE.DoubleSide;
 const checks=mesh(checkerGeometry(width,height),m,x,y,z,1,1,1,parent);checks.userData.ownedMaterial=true;checks.castShadow=false;return checks;
}
function makeArch(z,finish=false){
  const color=finish?'#f85ca8':'#9070d8';
  const g=new THREE.Group();g.position.y=trackHeight(z);world.add(g);
  box(color,-15,3,z,1,6,1,g);box(color,15,3,z,1,6,1,g);if(finish)box(color,0,6,z,31,1.3,1,g);
  if(finish){box('#fff1ce',0,6,z-.42,28.6,1.55,.3,g);addChecks(27.8,1.16,0,6,z-.585,g);}
  for(const side of [-1,1]){
    const x = side * 15;
    cylinder('#fff1db',x,6.65,z,.12,1.8,g);
    sphere('#ffdc74',x,7.55,z,.22,.22,.22,g);
    for(let y=1;y<6;y+=1.5)cylinder('#fff1db',x,y,z,.65,.16,g);
    box('#ffdc74',x-side*.72,7.05,z,1.48,.62,.13,g);
  }
}
function addSweeper(x,z,length,y=0.65,color='#f675af',hub=true){
  const g=new THREE.Group();g.position.set(x,match?.round===0?trackHeight(z):0,z);world.add(g);
  const bar=mesh(new THREE.CapsuleGeometry(.3,length-.6,6,20),color,0,y,0,1,1,1,g);bar.rotation.z=Math.PI/2;bar.castShadow=true;
  for(let x=-length/2+1;x<length/2;x+=2.4){const cuff=cylinder('#fff3df',x,y,0,.335,.13,g);cuff.rotation.z=Math.PI/2;}
  if(hub){cylinder('#fff5df',0,.5,0,.62,1,g);cylinder('#ffce58',0,1.12,0,.85,.22,g);}
  softProps.push({mesh:bar,x,z,r:length/2,value:0,velocity:0,bar:true});
  sweeperMeshes.push(g);return g;
}
function buildCourse(){
  setStudioFinish(false);
  clearWorld();syncRenderQuality();camera.clearViewOffset();camera.fov=62;camera.updateProjectionMatrix();cameraYaw=0;cameraPitch=.27;cameraDistance=11.2;
  clouds=puffClouds(world);
  const r=match.round;scene.background=skyTexture();scene.fog=new THREE.Fog('#74dcf5',130,360);
  if(r===0){
    updateRides=buildRaceRides({world,mesh,cylinder,box},match);
    const movingFixtures=new Set(world.children.filter(o=>o.isGroup));
    makeArch(-13);makeArch(RACE_FINISH+1,true);
    const finishChecks=addChecks(29,2.4,0,trackHeight(RACE_FINISH)+.035,RACE_FINISH-.4);finishChecks.rotation.x=-Math.PI/2;
    for(const s of SWEEPERS)addSweeper(s.x,s.z,s.length);
    for(const o of BUMPERS){const y=trackHeight(o.z),g=new THREE.Group();g.position.set(o.x,y,o.z);world.add(g);cylinder('#ffe9a0',0,.2,0,o.r+.17,.4,g);cylinder('#eb62a5',0,1.12,0,o.r,1.85,g);for(let k=0;k<3;k++){const band=mesh(geometries.ring,'#fff4dc',0,.5+k*.55,0,o.r,o.r,o.r,g);band.rotation.x=Math.PI/2;}sphere('#ffb9da',0,1.97,0,o.r,.22,o.r,g);const valve=cylinder('#ffe599',0,.83,-o.r,.12,.12,g);valve.rotation.x=Math.PI/2;softProps.push({mesh:g,x:o.x,z:o.z,r:o.r,value:0,velocity:0});}
    raceProps=buildRaceProps({world,box,cylinder,sphere,mesh,material,makeText,geometries},match);

    for(let i=0;i<14;i++){addCloud((i%2?1:-1)*(20+i%3*5),-4+i%3*2,i*15-10,1.5);}
    box('#64d8e8',0,-11,140,250,.4,450);
    for(const item of [...sweeperMeshes,...softProps.map(p=>p.mesh),...raceProps.moving])movingFixtures.add(item);
    combineFixtures(world,world.children.slice(),movingFixtures);
  }else if(r===1){
    for(let i=0;i<12;i++){
      const shape=new THREE.Shape(),start=i*Math.PI/6+.008,end=(i+1)*Math.PI/6-.008;shape.moveTo(Math.cos(start)*3.12,Math.sin(start)*3.12);for(let j=0;j<=16;j++){const a=start+(end-start)*j/16;shape.lineTo(Math.cos(a)*13.85,Math.sin(a)*13.85);}for(let j=16;j>=0;j--){const a=start+(end-start)*j/16;shape.lineTo(Math.cos(a)*3.12,Math.sin(a)*3.12);}shape.closePath();
      const m=mesh(softExtrude(shape,.85,.12),material(['#fa32aa','#ffd12e','#12b9ef'][i%3]).clone(),0,.01,0);setSectorUVs(m.geometry,start,end);m.material.map=sectorPrint();m.userData.ownedMaterial=true;m.material.transparent=true;spinSectors.push(m);
      const a=(start+end)/2,warning=mesh(new THREE.PlaneGeometry(1.2,1.2),makeText('!','#d94d80'),Math.cos(a)*9,.04,Math.sin(a)*9,1,1,1,m);warning.rotation.x=-Math.PI/2;warning.visible=false;m.userData.warning=warning;
    }

    addSweeper(0,0,28,SPIN.low,'#fa32aa',false);addSweeper(0,0,28,SPIN.high,'#36d8bc',false);
    cylinder('#ffe1ef',0,-.385,0,3,.82);cylinder('#fff6df',0,1.4,0,SPIN.hubRadius,2.8);cylinder('#f9accc',0,2.85,0,1.22,.2);sphere('#ffdd6c',0,3.12,0,.45,.45,.45);
    for(let i=0;i<30;i++){const a=i*Math.PI*2/30;const pad=mesh(geometries.circle,'#f9f0fc',Math.sin(a)*SPIN.spawnRadius,.026,Math.cos(a)*SPIN.spawnRadius,.55,.55,.55);pad.rotation.x=-Math.PI/2;pad.userData.spawnPad=true;}
    const slime=cylinder('#e94ee6',0,-10,0,120,.5);
    for(let i=0;i<12;i++)addCloud(Math.sin(i)*30,-3,Math.cos(i)*30,2);

  }else{
    const colors=['#ffd12e','#ff9238','#fa45ae'];
    for(const tile of match.tiles){const tint=tile.kind==='spring'?'#9b43ed':tile.kind==='brittle'?'#ff9b71':tile.kind==='cushion'?'#36d8bc':colors[tile.layer],tm=material(tint).clone();tm.map=honeyPrint(tile.kind);tm.userData={...tm.userData,baseTint:tm.color.clone()};tm.transparent=true;const m=mesh(geometries.hex,tm,tile.x,tile.y,tile.z);m.userData.ownedMaterial=true;tileMeshes.push(m);

}
    for(const pad of match.startPads){const pm=material('#a5f2dd').clone();pm.transparent=true;const m=mesh(geometries.hex,pm,pad.x,pad.y,pad.z);m.userData.ownedMaterial=true;m.userData.finalStartPad=pad;m.castShadow=true;const ring=mesh(geometries.ring,'#fffbe8',0,.065,0,.72,.72,.72,m);ring.rotation.x=Math.PI/2;}
    for(let layer=0;layer<3;layer++){const rim=mesh(new THREE.TorusGeometry(20.3,.18,10,96),colors[layer],0,7.7-layer*4,0);rim.rotation.x=Math.PI/2;}
    const base=cylinder('#8c72ba',0,-10,0,80,1);
    for(let i=0;i<10;i++)addCloud(Math.sin(i)*25,1,Math.cos(i)*25,1.5);
    const crown=createCrownTrophy();crown.position.set(0,17,0);world.add(crown);
  }
  if(r>0)arenaProps=buildArenaProps({world,box,cylinder,sphere,mesh,material,makeText,geometries},match);
  scenery=buildScenery({world,mesh,box,sphere,cylinder,material,geometries,makeText},r);
  world.traverse(o=>{if(o.material?.map)o.material.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());});
  world.updateMatrixWorld(true);
  world.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return;
    // Outside the immediate obstacle, tiny trim and distant doors project to
    // only a few pixels. Keep decks, hills and the skyline in the distance.
    if(r===0){
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
      const bounds=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
      if(Math.abs(bounds.center.x)-bounds.radius<24&&bounds.radius<27){
        courseDetails.push({mesh:o,z:bounds.center.z,lowRange:bounds.radius+(bounds.radius<1.5?48:72),range:bounds.radius+(bounds.radius<1.5?120:240),shown:true});
      }
    }
    if(o.userData.fixtureBatch||o.material.transparent)return;
    if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
    const bounds=o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
    const lateral=match.round===0?Math.abs(bounds.center.x):Math.hypot(bounds.center.x,bounds.center.z);
    if(bounds.radius>.6&&bounds.radius<80&&lateral-bounds.radius<25)occluders.push(o);
  });
  for(const b of match.participants){const model=createBean(b.look,b.id===0);model.scale.setScalar(BEAN_SCALE);model.rotation.y=b.angle;beanGroup.add(model);modelMap.set(b.id,model);poseBean(model,b,0);}
  crowdBatch=batchCrowd(beanGroup,modelMap.values());
  const p=match.player.alive&&match.survivors.includes(0)?match.player:match.participants[0];spectatorId=p.id;
  // View circular starts from outside the ring so the central hub cannot hide the bean.
  if(r>0)cameraYaw=Math.atan2(p.x,-p.z);
  if(r===2){cameraPitch=.42;cameraDistance=12.5;}
  lastFootstep=0;autoRun=false;const startCamera=orbitPosition(p,cameraYaw,cameraPitch,cameraDistance);camera.position.set(startCamera.x,startCamera.y,startCamera.z);camera.lookAt(p.x,p.y+1.55,p.z);
  $('#roundNumber').textContent=`${r+1} / 3`;$('#matchPath').innerHTML=ROUND_INFO.map((info,i)=>`<span class="${i===r?'current':i<r?'done':''}">${info.count}</span>`).join('<i>›</i>')+'<i>›</i><span>♛</span>';$('.control-hints').classList.remove('faded');$('#roundName').textContent=r===0?'RACE':r===1?'SURVIVE':'FINAL';$('#roundGoal').textContent=ROUND_INFO[r].goal;
  $$('.round-progress i').forEach((e,i)=>e.classList.toggle('on',i<=r));
  $('#scoreLabel').textContent=r===0?'QUALIFIED':r===1?'BEANS LEFT':'FINALISTS';resultShown=false;lastCount=-1;updateHUD();
}

function refreshCreator(){
  $('#palettes').innerHTML=PRESETS.map((p,i)=>`<button class="swatch ${appearance.name===p.name?'selected':''}" style="--swatch:${p.color};--accent:${p.accent}" aria-label="${p.name} palette" aria-pressed="${appearance.name===p.name}" title="${p.name}" data-palette="${i}">${appearance.name===p.name?'✓':''}</button>`).join('');
  $('#patterns').innerHTML=PATTERNS.map(p=>`<button class="pattern-button ${appearance.pattern===p?'selected':''}" data-pattern="${p}" aria-pressed="${appearance.pattern===p}"><i class="pattern-sample ${p}"></i>${p[0].toUpperCase()+p.slice(1)}</button>`).join('');
  $('#hats').innerHTML=HATS.map((h,i)=>`<button class="hat-button ${appearance.hat===h?'selected':''}" data-hat="${h}" aria-pressed="${appearance.hat===h}"><i class="hat-sample" aria-hidden="true" style="background-position:${i*100/(HATS.length-1)}% 50%"></i>${h}</button>`).join('');
  $('#paletteLabel').textContent=appearance.name;$('#bodyColor').value=appearance.color;$('#accentColor').value=appearance.accent;
  $('#avatarName').textContent=`${appearance.name} buddy`;
  save('bean-bash-look',appearance);
  if(inLobby&&beanGroup)updatePreviewBean();
}
function sound(type,volume=1,id=0){audio.enabled=preferences.sound;audio.voices=preferences.voices;audio.play(type,volume,id);}
function updateMusic(){audio.unlock();audio.music=preferences.music;audio.volume=Number(preferences.musicVolume);audio.enabled=preferences.sound;}
function captureMouse(){
 if(inLobby||!match||menuOpen)return;
 captureFailed=false;orbitPrimed=false;lastPointer={x:innerWidth/2,y:innerHeight/2};const fallback=()=>{captureFailed=true;toast('Free look: move the mouse to an edge to keep turning.');};
 try{const result=renderer.domElement.requestPointerLock();result?.catch(fallback);}catch{fallback();}
}
function setCustomize(){customizing=true;$('#creator').classList.remove('hidden');updateLobbyFraming();}

function showDialog(html){autoRun=false;document.exitPointerLock?.();mouseGrab=false;lastDialogFocus=document.activeElement;$('#dialog').innerHTML=html;const heading=$('#dialog').querySelector('h2');if(heading)heading.id='dialogTitle';$('#dialogBackdrop').classList.toggle('live-menu',menuOpen);$('#dialogBackdrop').classList.remove('hidden');$('#dialog').querySelector('button,input,select')?.focus();}
function hideDialog(){ $('#dialogBackdrop').classList.add('hidden');$('#dialogBackdrop').classList.remove('finale','live-menu','course-card');$('#dialog').innerHTML='';keys.clear();jumpQueued=diveQueued=false;lastDialogFocus?.focus?.();}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');toastUntil=globalTime+3;}
function help(){showDialog(`<button class="dialog-close" data-action="close" aria-label="Close">×</button><div class="dialog-eyebrow">THE CONTROLS</div><h2>Ready, set, wobble.</h2><div class="help-grid"><div><kbd>WASD</kbd> Move</div><div><kbd>V</kbd> Auto-run on / off</div><div><kbd>SPACE</kbd> Jump</div><div><kbd>LEFT CLICK</kbd> Dive</div><div><kbd>HOLD RIGHT CLICK</kbd> Grab / brace</div><div><kbd>MOUSE</kbd> 360° look</div><div><kbd>ESC</kbd> Game menu</div></div><p>Hold W to run where the camera points. A, S and D move relative to your view; your bean turns automatically. Mouse to look, scroll to zoom. Jump then dive for a longer leap. Walk into one of the four large blocks to push it along its lane. It settles against the wall: jump onto it, then jump toward the wall to pull yourself up. Hold the right mouse button or Shift to grab a nearby bean or brace against a block. Release to let go.</p><p class="dialog-note">E and Ctrl also dive. If mouse capture is unavailable, move the cursor to an edge to keep turning. Q / R also rotate the camera. V toggles auto-run; W or S cancels it. F recenters the view.</p><button class="primary-button" data-action="close">GOT IT <span>✓</span></button>`);}
function settings(){showDialog(`<button class="dialog-close" data-action="close" aria-label="Close">×</button><h2>Settings</h2><label class="setting-row"><span>Sound effects</span><input type="checkbox" id="soundSetting" ${preferences.sound?'checked':''}></label><label class="setting-row"><span>Bean voices</span><input type="checkbox" id="voicesSetting" ${preferences.voices?'checked':''}></label><label class="setting-row"><span>Music<small id="musicStatus"></small></span><input type="checkbox" id="musicSetting" ${preferences.music?'checked':''}></label><label class="setting-row"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" id="volumeSetting" value="${preferences.musicVolume}"></label><label class="setting-row"><span>Mouse sensitivity</span><input type="range" min="0.3" max="2" step="0.1" id="sensitivitySetting" value="${preferences.sensitivity}"></label><label class="setting-row"><span>Graphics</span><select id="qualitySetting"><option value="auto" ${preferences.quality==='auto'?'selected':''}>Automatic</option><option value="high" ${preferences.quality==='high'?'selected':''}>High</option><option value="low" ${preferences.quality==='low'?'selected':''}>Performance</option></select></label><button class="primary-button" data-action="close">DONE <span>✓</span></button>`);}
function clearPresentation(){tour=null;courseCard=false;announcement=null;announcementQueue.length=0;$('#courseTour').classList.add('hidden');$('#qualBanner').classList.add('hidden');document.body.classList.remove('touring');}
function applyCourseShot(progress){const target=match.player.alive&&match.survivors.includes(0)?match.player:match.participants[0],pos=orbitPosition(target,cameraYaw,cameraPitch,cameraDistance),shot=courseShot(match.round,progress,[pos.x,pos.y,pos.z,target.x,target.y+1.55,target.z]);camera.position.set(...shot.slice(0,3));camera.lookAt(...shot.slice(3));sunLight.position.set(shot[3]+12,shot[4]+22,shot[5]-8);sunLight.target.position.set(...shot.slice(3));}
function coursePostcard(){
 const size=renderer.getSize(new THREE.Vector2()),aspect=camera.aspect;
 // Render the card in its own landscape aspect even when the browser panel is narrow.
 camera.aspect=2.4;camera.updateProjectionMatrix();renderer.setSize(960,400,false);
 if(match.round===0){camera.position.set(-32,31,17);camera.lookAt(0,7,65);sunLight.position.set(12,30,57);sunLight.target.position.set(0,7,65);}
 renderer.shadowMap.needsUpdate=true;crowdBatch?.sync(camera);post.render();const image=renderer.domElement.toDataURL('image/jpeg',.9);
 renderer.setSize(size.x,size.y,false);camera.aspect=aspect;camera.updateProjectionMatrix();applyCourseShot(0);return image;
}
function intro(){
 clearPresentation();courseCard=true;const r=ROUND_INFO[match.round];applyCourseShot(0);const preview=coursePostcard();
 showDialog(`<div class="course-photo"><img src="${preview}" alt="${r.name} course preview"><span>ROUND ${match.round+1} · ${r.type}</span></div><div class="course-card-copy"><h2>${r.name}</h2><p>${match.round===0?'Balance on the giant seesaw. Pick a spinner, jump its bar, and leap to the far bank.':match.round===1?'Leap the pink beam. Dodge the mint beam and popping marshmallows. Flashing slices fall away!':'Three honey terraces. Purple pads bounce, peach tiles crack fast, mint cushions last longer. Keep moving!'}</p><div class="course-card-bottom"><strong>${r.goal}</strong><button class="primary-button" data-action="start-round">LET’S GO <span>↗</span></button></div></div>`);$('#dialogBackdrop').classList.add('course-card');
}
function startTour(){hideDialog();courseCard=false;tour={time:0};captureMouse();$('#tourRound').textContent=`ROUND ${match.round+1} / 3`;$('#tourName').textContent=ROUND_INFO[match.round].name;$('#courseTour').classList.remove('hidden');document.body.classList.add('touring');$('#skipTour').focus();if(matchMedia('(prefers-reduced-motion: reduce)').matches)finishTour();}
function finishTour(){if(!tour)return;applyCourseShot(1);tour=null;$('#courseTour').classList.add('hidden');document.body.classList.remove('touring');keys.clear();jumpQueued=diveQueued=false;match.start();if(!document.pointerLockElement&&!captureFailed)captureMouse();}
function showAnnouncement(kind,caption){
  if(announcement){announcementQueue.push({kind,caption});return;}
  const title={qualified:'QUALIFIED!',eliminated:'ELIMINATED',winner:'WINNER!'};
  announcement={kind,until:performance.now()+(kind==='qualified'?2000:kind==='winner'?2300:1800)};
  autoRun=false;keys.clear();jumpQueued=diveQueued=mouseGrab=false;
  toastUntil=0;$('#toast').classList.remove('show');
  const banner=$('#qualBanner');
  banner.dataset.kind=kind;
  $('#qualificationPlace').textContent=caption;
  banner.querySelector('strong').textContent=title[kind];
  banner.classList.remove('hidden');
  $('#playerMarker').classList.add('hidden');
  $('#spectator').classList.add('hidden');
}
function advanceAnnouncement(now){
  if(!announcement||now<announcement.until)return;
  announcement=null;
  const next=announcementQueue.shift();
  if(next)showAnnouncement(next.kind,next.caption);
  else $('#qualBanner').classList.add('hidden');
}

function startMatch(){
  clearPresentation();
  victory=false;document.body.classList.remove('victory');
  updateMusic();setCustomize(false);sound('click');updateMusic();hideDialog();accumulator=0;match=new Match({look:appearance,name:$('#beanName').value.trim()||'Wobbly legend'});
  // Local visual QA can start a later round without changing the published show flow.
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)){const round=Number(new URLSearchParams(location.search).get('preview-round'))-1;if(round===1||round===2){match.survivors=match.survivors.slice(0,ROUND_INFO[round].count);match.beginRound(round);}}
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&match.round===0){const at=new URLSearchParams(location.search).get('preview-at');if(at==='rides'){
   for(const [i,b] of match.participants.entries()){const z=64-Math.floor(i/10)*.85;Object.assign(b,{x:(i%10-4.5)*2.3,z,y:trackHeight(z),checkpoint:40});}
   Object.assign(match.player,{x:6,z:63,y:trackHeight(63)});
  }else if(at==='blocks'||at==='finish'){
   for(const [i,b] of match.participants.entries()){const z=(at==='blocks'?98:174)-Math.floor(i/10)*2.1;Object.assign(b,{x:(i%10-4.5)*2.35,z,y:trackHeight(z),checkpoint:at==='blocks'?91:154});}
   Object.assign(match.player,at==='blocks'?{x:-3,z:107,y:12.35,checkpoint:91}:{x:0,z:209,y:11,checkpoint:208});
  }}
  inLobby=false;menuOpen=false;document.body.classList.add('playing');$('#hud').classList.remove('hidden');$('#spectator').classList.add('hidden');
  const previewResult=['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('preview-result');
  if(previewResult==='win'||previewResult==='lose'){match.survivors=match.survivors.slice(0,15);match.beginRound(2);match.winner=previewResult==='win'?0:1;match.qualified=[match.winner];buildCourse();match.phase='results';showAnnouncement('winner',match.beans[match.winner].name);return;}
  buildCourse();intro();
}
function returnLobby(){
  clearPresentation();
  victory=false;document.body.classList.remove('victory');
  hideDialog();inLobby=true;menuOpen=false;match=null;keys.clear();$('#hud').classList.add('hidden');document.body.classList.remove('playing');buildLobby();window.scrollTo(0,0);
}
function pause(){if(!match||match.phase==='intro'||match.phase==='results')return;menuOpen=true;keys.clear();showDialog(`<div class="dialog-eyebrow live-label">● MATCH IS LIVE</div><h2>Game menu</h2><p>The round keeps running while this menu is open.</p><button class="primary-button" data-action="resume">RESUME <span>↗</span></button><button class="secondary-button" data-action="restart">Start a fresh match</button><button class="secondary-button" data-action="lobby">Return to character creator</button>`);}
function results(){
  if(resultShown)return;menuOpen=false;resultShown=true;const r=match.round;const won=r===2&&match.winner===0;const qualified=match.qualified.includes(0);const played=match.survivors.includes(0);const position=match.qualified.indexOf(0)+1;
  if(qualified&&r===2)sound('win');
  if(r===2){showWinner();showDialog(`<div class="result"><div class="dialog-eyebrow">${won?'YOU WON!':'SHOW WINNER'}</div><h2>${escapeHTML(match.beans[match.winner]?.name??'The champion')}</h2><p class="winner-note">${won?'One very well-earned crown.':'A brilliant little show.'}</p><button class="primary-button" data-action="restart">PLAY AGAIN <span>↗</span></button><button class="secondary-button" data-action="lobby">My bean</button></div>`);$('#dialogBackdrop').classList.add('finale');return;}
  const title=r===2?(won?'A crown well wobbled!':'What a little legend.'):(qualified?'You made the cut!':played?'A glorious tumble.':'On to the next one.');
  const desc=r===2?(won?'Sixty beans entered. You outwobbled them all.':`${escapeHTML(match.beans[match.winner]?.name??'A very wobbly bean')} takes the crown! Your next good run is just a click away.`):(qualified?`You’re one of ${match.qualified.length} beans heading to ${ROUND_INFO[r+1].name}. Shake it off. There’s more chaos ahead.`:played?'You’re out of this show, but the good times don’t have to stop. Watch the remaining beans or jump into a fresh match.':`${match.qualified.length} beans survived. Let’s see who can go all the way.`);
  showDialog(`<div class="result"><div class="dialog-icon">${r===2?'♛':qualified?'✦':'↯'}</div><div class="dialog-eyebrow">${r===2?'THAT’S A WRAP':qualified?'QUALIFIED!':'ROUND OVER'}</div><h2>${title}</h2><p>${desc}</p><div class="result-stats"><div class="result-stat"><strong>${r===2?'1':match.qualified.length}</strong><small>${r===2?'WINNER':'QUALIFIED'}</small></div><div class="result-stat"><strong>${Math.floor(match.time)}s</strong><small>ROUND TIME</small></div>${r===0&&qualified?`<div class="result-stat"><strong>#${position}</strong><small>YOUR PLACE</small></div>`:''}</div><button class="primary-button" data-action="${r<2?'next-round':'restart'}">${r<2?(qualified?'NEXT ROUND':'KEEP SPECTATING'):'ONE MORE SHOW'} <span>↗</span></button>${!qualified&&r<2?'<button class="secondary-button" data-action="restart">Try again · New match</button>':''}<button class="secondary-button" data-action="lobby">Back to the bean creator</button></div>`);
  if(r===2)$('#dialogBackdrop').classList.add('finale');
}
let celebration=null;
function showWinner(){
 const winner=match.beans[match.winner];if(!winner)return;
 setStudioFinish(true);clearWorld();victory=true;document.body.classList.add('victory');$('#hud').classList.add('hidden');syncRenderQuality();scene.background=lobbyBackdrop();scene.fog=null;
 celebration=buildCelebration({world,mesh,cylinder,sphere,geometries});
 const model=createBean(winner.look,true);model.scale.setScalar(1.7);model.position.set(0,0,0);model.rotation.y=.35;beanGroup.add(model);modelMap.set(winner.id,model);
 sunLight.position.set(-7,14,8);sunLight.target.position.set(0,1,0);frameVictory();
}
function frameVictory(){
  if(!victory)return;
  const wide=innerWidth>760;
  camera.clearViewOffset();
  camera.fov=wide?42:54;
  camera.aspect=innerWidth/innerHeight;
  camera.position.set(4.6,3.7,10.5);
  if(!wide)camera.position.multiplyScalar(Math.max(1.12,.56/camera.aspect));
  camera.lookAt(0,1.5,0);
  camera.updateProjectionMatrix();
  const offset=wide?Math.min(innerWidth*.17,245):0;
  camera.setViewOffset(innerWidth,innerHeight,offset,innerHeight*(wide?-.015:.16),innerWidth,innerHeight);
}
function animateVictory(dt){const model=modelMap.get(match.winner);if(model){animateBeanExtra(model,globalTime,0,{grounded:true},dt);const d=model.userData;d.pivot.position.y=.035+Math.max(0,Math.sin(globalTime*3.5))*.12;d.pivot.rotation.z=Math.sin(globalTime*3.5)*.075;d.arms.forEach((a,i)=>a.rotation.set(Math.sin(globalTime*3+i)*.35,0,(i?1:-1)*(1.05+Math.sin(globalTime*5+i)*.18)));d.legs.forEach((l,i)=>l.rotation.x=Math.sin(globalTime*3.5+i*Math.PI)*.15);}
 celebration?.update(dt,globalTime);
}
function spectatorTarget(){
  if(announcement&&announcement.kind!=='winner')return match.player;
  if(match.round===2&&match.phase==='results'&&match.winner!==null)return match.beans[match.winner];
  if(match.player.alive&&!match.player.qualified&&match.survivors.includes(0))return match.player;
  let b=match.beans[spectatorId];if(!b?.alive||b.qualified||!match.survivors.includes(b.id)){b=match.active[0]??match.participants[0];spectatorId=b.id;}
  return b;
}
function nextSpectator(){const a=match.active;if(!a.length)return;const index=a.findIndex(b=>b.id===spectatorId);spectatorId=a[(index+1)%a.length].id;}
function updateHUD(){
  if(!match||victory)return;
  if(hudPhase===match.phase && globalTime-lastHudAt<.08)return;
  hudPhase=match.phase;lastHudAt=globalTime;
  $('.control-hints').classList.toggle('faded',match.time>9);const r=match.round;const count=r===0||match.phase==='results'?match.qualified.length:match.active.length;
  if(!match.player.alive||match.player.qualified||!match.survivors.includes(0))autoRun=false;
  const scoreValue=$('#scoreValue'),nextScore=r===0?`${count} <span>/ ${ROUND_INFO[r].target}</span>`:`${count} <span>/ ${match.survivors.length}</span>`;
  if(scoreValue.dataset.last!==nextScore){scoreValue.innerHTML=nextScore;scoreValue.dataset.last=nextScore;}
  const nearBlock=match.round===0&&pushCandidate(match,match.player);$('#grabHint').classList.toggle('hidden',!(match.phase==='playing'&&match.player.alive&&!match.player.qualified&&nearBlock));$('#grabHint').textContent=nearBlock?.docked?'Space · Jump up and climb':'Walk into the block · Push to the wall';
  $('#autoRun').classList.toggle('hidden',!autoRun);$('#raceProgress').classList.toggle('hidden',r!==0);$('#raceProgressFill').style.width=`${clamp(match.player.progress/RACE_FINISH,0,1)*100}%`;
  const seconds=Math.max(0,Math.ceil(ROUND_INFO[r].limit-match.time));$('#timer').textContent=`${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;
  const arenaState=$('#arenaState');arenaState.classList.toggle('hidden',r===0);if(r===2){const layer=clamp(Math.round((8-spectatorTarget().y)/4)+1,1,3);arenaState.textContent=`DECK ${layer} OF 3 · KEEP MOVING`;}else if(r===1)arenaState.textContent=match.time>9?'FLASHING SLICES WILL DROP':'THE SWEEPERS SPEED UP';
  const spectating=!announcement&&(!match.player.alive||match.player.qualified||!match.survivors.includes(0))&&match.phase!=='results';
  $('#spectator').classList.toggle('hidden',!spectating);if(spectating)$('#spectatorName').textContent=spectatorTarget().name;
  if(match.phase==='countdown'){const n=Math.ceil(match.countdown);$('#countdown').classList.remove('hidden');$('#countdown').textContent=n===4?'READY?':n;if(lastCount!==n){lastCount=n;$('#countdown').classList.remove('pop');void $('#countdown').offsetWidth;$('#countdown').classList.add('pop');sound('count');}}
  else if(match.phase==='playing'&&match.time<.7){$('#countdown').classList.remove('hidden');$('#countdown').textContent='GO!';}else $('#countdown').classList.add('hidden');
}
function updateCourse(dt){
  const followed=spectatorTarget();
  if(globalTime-lastDetailAt>.18||previousCameraId!==followed.id){showNearbyDetails(followed.z);lastDetailAt=globalTime;}
  updateRides?.();scenery?.update(match.time);raceProps?.update(match.time,dt);
  for(const p of softProps){p.velocity+=(-90*p.value-10*p.velocity)*dt;p.value+=p.velocity*dt;const squash=clamp(p.value,-.1,.18);p.mesh.scale.set(1+squash*.4,p.bar?1:1-squash,1+squash*.4);}
  if(globalTime-shadowGroupAt>.18 || previousCameraId!==followed.id){
    const range=b=>(b.x-followed.x)**2+(b.z-followed.z)**2;
    const nearby=match.active.filter(b=>b!==followed && range(b)<144).sort((a,b)=>range(a)-range(b));
    detailedShadows=new Set([followed.id,...nearby.slice(0,preferences.quality==='high'?6:2).map(b=>b.id)]);
    shadowGroupAt=globalTime;
  }
  for(const b of match.participants){const m=modelMap.get(b.id);if(!m)continue;m.visible=b.alive&&(match.round!==0||!b.qualified);if(m.visible){poseBean(m,b,globalTime,dt);const close=preferences.quality!=='low'&&(b.x-followed.x)**2+(b.z-followed.z)**2<196;for(const part of m.userData.shadowCasters??[])part.castShadow=close&&(detailedShadows.has(b.id)||part===m.userData.body);}}
  if(match.round===0){sweeperMeshes.forEach((m,i)=>m.rotation.y=-match.time*SWEEPERS[i].speed);}
  if(match.round===1){
    const a=spinAngle(match.time);sweeperMeshes[0].rotation.y=-a;sweeperMeshes[1].rotation.y=a*.72-1;
    for(const m of world.children)if(m.userData.spawnPad)m.visible=match.phase==='intro'||match.phase==='countdown';
    const radius=match.spinRadius();spinSectors.forEach((m,i)=>{const state=spinSectorState(match.time,i),pose=collapsePose(state.life>0?state.life/1.8*1.05:state.life,i);m.visible=pose.visible;m.scale.set(radius/14,1,radius/14);m.position.y=.01+pose.y;m.rotation.set(pose.tiltX,0,pose.tiltZ);m.material.opacity=pose.opacity;m.material.depthWrite=pose.opacity>.95;m.material.emissive.set('#ff6934');m.material.emissiveIntensity=pose.flash*.5;m.userData.warning.visible=state.warning;if(!state.active&&!m.userData.released){m.userData.released=true;sound('crumble',.45);const a=(i+.5)*Math.PI/6;spawnPuff({x:Math.cos(a)*9,y:0,z:Math.sin(a)*9});}});
  }
  arenaProps?.update(match.time,dt);
  if(match.round===2){match.tiles.forEach((t,i)=>{const m=tileMeshes[i],pose=hexCollapsePose(t.life,t.warningDuration,t.id*.71);m.visible=pose.visible;m.position.y=t.y+pose.y;m.rotation.set(pose.tiltX,0,pose.tiltZ);m.material.color.lerpColors(m.material.userData.baseTint,tileWhite,pose.whiten);
    // Only soften tiles actually between the camera and bean; all other upper tiles remain visible.
    let obstructs=false;const dy=camera.position.y-(followed.y+.8);if(t.y>followed.y+1.5&&dy>.01){const along=(t.y-followed.y-.8)/dy;if(along>0&&along<1){const x=followed.x+(camera.position.x-followed.x)*along,z=followed.z+(camera.position.z-followed.z)*along;obstructs=Math.hypot(t.x-x,t.z-z)<2.4;}}
    m.material.opacity=pose.opacity*(obstructs?.16:1);m.material.depthWrite=m.material.opacity>.95;
  });for(const m of world.children)if(m.userData.finalStartPad){const p=m.userData.finalStartPad,age=match.time;m.visible=p.active||age<1;m.position.y=p.y-(p.active?0:age*age*7);m.rotation.z=p.active?0:age*.4;m.material.opacity=p.active?1:1-smoothstep(age);}
  const crown=world.getObjectByName('crown');if(crown)crown.rotation.y=globalTime*.6;}
  const target=followed;
  if(tour||courseCard){applyCourseShot(tour?tour.time/TOUR_DURATION:0);updateHUD();$('#playerMarker').classList.add('hidden');return;}
  if(announcement||match.phase==='results'){updateHUD();$('#playerMarker').classList.add('hidden');return;}
  if(!menuOpen&&!document.pointerLockElement&&captureFailed&&orbitPrimed)cameraYaw+=edgeOrbit(lastPointer.x,innerWidth)*dt;
  if(!menuOpen){if(keys.has('KeyQ'))cameraYaw-=dt*1.8;if(keys.has('KeyR'))cameraYaw+=dt*1.8;}
  const anchor=modelMap.get(target.id).position;
  const pos=orbitPosition(anchor,cameraYaw,cameraPitch,cameraDistance);
  const floor=match.floorAt(pos.x,pos.z,target.y+.2);if(floor)pos.y=Math.max(pos.y,floor.y+.8);
  orbitGoal.set(pos.x,pos.y,pos.z);
  if(previousCameraId!==target.id || anchor.distanceToSquared(previousAnchor)>64){
    camera.position.copy(orbitGoal);
  }else{
    camera.position.add(poseTarget.subVectors(anchor,previousAnchor));
    camera.position.lerp(orbitGoal,1-Math.exp(-dt*16));
  }
  previousCameraId=target.id;previousAnchor.copy(anchor);
  if(match.round===0)clipCameraAtDoors(camera.position,anchor,match.doors);
  camera.lookAt(anchor.x,anchor.y+1.55,anchor.z);
  // Keep the actual crowd; draw a subtle silhouette only when our bean is obscured.
  const tx=target.x-camera.position.x,ty=target.y+.75-camera.position.y,tz=target.z-camera.position.z,rayLength=Math.hypot(tx,ty,tz);
  let obscured=false;
  for(const b of match.participants){if(b.id===target.id||!modelMap.get(b.id)?.visible)continue;const dx=b.x-camera.position.x,dy=b.y+.7-camera.position.y,dz=b.z-camera.position.z,along=(dx*tx+dy*ty+dz*tz)/rayLength;const perpendicular=dx*dx+dy*dy+dz*dz-along*along;if(along>0&&along<rayLength-.5&&perpendicular<.5)obscured=true;}
  if(target.id===0&&globalTime-lastOcclusionCheck>.12){
    lastOcclusionCheck=globalTime;occlusionRay.set(camera.position,occlusionDirection.set(tx,ty,tz).normalize());occlusionRay.far=rayLength-.4;
    sceneryOccluded=occluders.some(o=>{
      for(let parent=o;parent;parent=parent.parent)if(!parent.visible)return false;
      occlusionHits.length=0;o.raycast(occlusionRay,occlusionHits);return occlusionHits.length>0;
    });
  }
  for(const ghost of modelMap.get(0)?.userData.silhouette??[])ghost.visible=target.id===0&&(obscured||sceneryOccluded);
  followSun(anchor);
  const marker=$('#playerMarker');const playerModel=modelMap.get(0);
  if(!playerModel?.visible){marker.classList.add('hidden');updateHUD();return;}
  camera.updateMatrixWorld();
  const v=markerPoint.copy(playerModel.position);v.y+=2.15;v.project(camera);
  marker.classList.toggle('hidden',!playerModel?.visible||!match.survivors.includes(0)||v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1);
  marker.classList.toggle('obscured',obscured||sceneryOccluded);marker.style.left=`${(v.x*.5+.5)*innerWidth}px`;marker.style.top=`${(-v.y*.5+.5)*innerHeight}px`;
  updateHUD();
}
function getInput(){
  if(announcement||tour||courseCard||menuOpen||!$('#dialogBackdrop').classList.contains('hidden'))return {};
  const forward=(autoRun||keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const right=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const viewYaw=Math.atan2(camera.position.x-spectatorTarget().x,spectatorTarget().z-camera.position.z);
  const movement=cameraRelativeInput(right,forward,viewYaw);
  const result={...movement,cameraHeading:-viewYaw,jump:jumpQueued,dive:diveQueued,grab:mouseGrab||keys.has('ShiftLeft')||keys.has('ShiftRight')};jumpQueued=false;diveQueued=false;return result;
}
const particles=[];
const jumpTrails=new Map();
let lastFinishChime=-10;
function finishBurst(b){
 const colors=['#ffe26c','#fff8df',b.look.color,b.look.accent];
 for(let i=0;i<18;i++){const a=i*Math.PI*2/18,life=.45+Math.random()*.25,m=sphere(colors[i%4],b.x,b.y+.65,b.z,.12,.12,.12);m.castShadow=false;particles.push({m,vx:Math.sin(a)*(1.6+Math.random()),vz:Math.cos(a)*(1.6+Math.random()),vy:.8+Math.random()*2,life,ttl:life,size:.12});}
 const mat=new THREE.MeshBasicMaterial({color:'#fff3a0',transparent:true,opacity:.9,depthWrite:false}),m=mesh(geometries.ring,mat,b.x,b.y+.12,b.z,.3,.3,.3);m.rotation.x=-Math.PI/2;m.userData.ownedMaterial=true;particles.push({m,life:.42,ttl:.42,ring:true});
 const listener=spectatorTarget(),distance=Math.hypot(b.x-listener.x,b.z-listener.z);if(b.id!==0&&distance<30&&globalTime-lastFinishChime>.12){sound('finishPop',.45*(1-distance/30));lastFinishChime=globalTime;}
}
function spawnPuff(b,type='dust'){
 const impact=['bonk','bodyBump','doorBreak','bounce'].includes(type),jump=type==='jump'||type==='launch',trail=type==='trail',count=type==='step'?2:trail?3:jump?10:impact?8:6;
 if(particles.length>170&&b.id!==0)return;
 if(jump)jumpTrails.set(b.id,{left:.32,next:.06});
 clouds?.emit(b,type,impact,jump,count);
 if(impact){const mat=new THREE.MeshBasicMaterial({color:type==='doorBreak'?'#ffed92':'#fff5e5',transparent:true,opacity:.8,depthWrite:false}),m=mesh(geometries.ring,mat,b.x,b.y+.08,b.z,.3,.3,.3);m.userData.ownedMaterial=true;m.rotation.x=Math.PI/2;particles.push({m,life:.38,ttl:.38,ring:true});}
}
function updateParticles(dt){
 for(const [id,trail]of jumpTrails){const b=match?.beans[id];trail.left-=dt;trail.next-=dt;if(!b||!b.alive||b.grounded||trail.left<=0){jumpTrails.delete(id);continue;}if(trail.next<=0){spawnPuff(b,'trail');trail.next=.08;}}
 clouds?.update(dt);
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;const u=1-Math.max(0,p.life)/p.ttl;
  if(p.ring){p.m.scale.setScalar(.35+u*1.5);p.m.material.opacity=(1-u)*.75;}
  else{p.m.position.x+=p.vx*dt;p.m.position.z+=p.vz*dt;p.m.position.y+=p.vy*dt;p.vy-=dt*2;p.m.scale.setScalar(p.size*(1-u)*(1+u*2));}
  if(p.life<=0){p.m.removeFromParent();if(p.m.userData.ownedMaterial)p.m.material.dispose();particles.splice(i,1);}
 }
}
function frame(ms){
  requestAnimationFrame(frame);
  const realDt=(ms-lastTime)/1000;
  if(preferences.quality==='auto'&&!inLobby&&!victory&&!document.hidden&&(match?.phase==='playing'||match?.phase==='countdown')&&frameBudget.sample(realDt))syncRenderQuality();
  const dt=Math.min(realDt,.05)||.016;lastTime=ms;globalTime+=dt;
  const musicStatus=$('#musicStatus');if(musicStatus)musicStatus.textContent=audio.sampleStatus==='ready'?'Pinball Relay':audio.sampleStatus==='loading'?'Loading soundtrack…':'Instrumental soundtrack';
  audio.suspended=false;audio.voices=preferences.voices;audio.enabled=preferences.sound;audio.duck=menuOpen?.42:1;audio.energy=inLobby?.4:match?.round===2?1.15:1;
  if(inLobby){
    previewAngle+=(previewTarget-previewAngle)*(1-Math.exp(-dt*18));
    hero.rotation.y=previewAngle;
    animateBeanExtra(hero,globalTime,0,{},dt);
    const breath=Math.sin(globalTime*2)*.009;
    hero.userData.pivot.scale.set(1-breath*.5,1+breath,1-breath*.5);
    hero.userData.arms[1].rotation.z=.53+Math.sin(globalTime*2.1)*.075;
  }else if(match){
    if(tour){tour.time+=dt;if(tour.time>=TOUR_DURATION)finishTour();}
    advanceAnnouncement(ms);
    if(match.phase!=='results'){
      // Keep the show running at real speed through short graphics stalls.
      accumulator+=Math.min(realDt,.12);
      while(accumulator>=1/60){
        for(const b of match.beans){const i=b.id*3;previousPosition[i]=b.x;previousPosition[i+1]=b.y;previousPosition[i+2]=b.z;}
        canInterpolate=true;match.update(1/60,getInput());accumulator-=1/60;
      }
      const listener=spectatorTarget();
      for(const e of match.events){
       const bean=match.beans[e.id];if(e.id===listener.id||e.type==='go'){sound(e.type,1,0);if(['land','jump','launch','bounce','bonk','bodyBump','doorBreak'].includes(e.type))spawnPuff(listener,e.type);}else if(bean&&['bonk','jump','land','bounce','launch','chatter','dive','respawn','bodyBump','doorBreak','doorThud','blockGrab','blockDrop'].includes(e.type)){const distance=Math.hypot(bean.x-listener.x,bean.y-listener.y,bean.z-listener.z);if(distance<12){sound(e.type,.5*(1-distance/12),e.id);if(['jump','launch','bounce'].includes(e.type))spawnPuff(bean,e.type);}}
       if(e.type==='blockDock'){const distance=Math.hypot(e.x-listener.x,e.z-listener.z);if(distance<14){sound('blockDrop',.5*(1-distance/14));sound('checkpoint',.2*(1-distance/14));spawnPuff(e,'land');}}
       if(bean&&e.type==='bonk')for(const p of softProps)if(Math.hypot(p.x-bean.x,p.z-bean.z)<p.r+1.2)p.velocity+=1.5;
       if(e.type==='qualified'&&match.round===0&&bean)finishBurst(bean);
       if(e.type==='qualified'&&e.id===0&&match.round<2){
         showAnnouncement('qualified',match.round===0?'FINISHED #'+e.place:'THROUGH TO THE FINAL');
         if(listener.id!==0)sound('qualified');
       }
       if(e.type==='eliminated'&&e.id===0)showAnnouncement('eliminated',ROUND_INFO[match.round].name);
       if(e.type==='roundEnd'&&match.round===2)showAnnouncement('winner',match.beans[match.winner].name);
       if(e.type==='checkpoint'&&e.id===0)toast('Checkpoint!');
       if(e.type==='respawn'&&e.id===0)toast('Checkpoint');
      }match.events=[];
      if(listener.step<lastFootstep)lastFootstep=0;if(listener.grounded&&listener.step-lastFootstep>.95){sound('step');spawnPuff(listener,'step');lastFootstep=listener.step;}updateParticles(dt);updateCourse(dt);
    }
    if(match.phase==='results'&&!resultShown){updateCourse(dt);updateParticles(dt);if(!announcement)results();}
    else if(match.phase==='results'&&!victory)updateParticles(dt);
    if(victory)animateVictory(dt);
  }
  if(globalTime>toastUntil)$('#toast').classList.remove('show');
  crowdBatch?.sync(camera,modelMap.get(spectatorTarget().id));post.render();
}
function bindEvents(){
  $('#hats').style.setProperty('--hat-sheet',`url("${wardrobeIcons()}")`);
  bindTurntable(renderer.domElement,$('#turntableControls'),()=>inLobby&&$('#dialogBackdrop').classList.contains('hidden'),amount=>{previewTarget+=amount;});
  $('#skipTour').addEventListener('click',finishTour);
  document.addEventListener('pointerdown',()=>{if(!audio.ctx)updateMusic();},{once:true});

  $$('.creator-tabs button').forEach(b=>b.addEventListener('click',()=>{$$('.creator-tabs button').forEach(t=>t.setAttribute('aria-selected',String(t===b)));$$('.creator-panel').forEach(p=>p.classList.toggle('hidden',p.id!=='panel-'+b.dataset.panel));sound('click');}));
  $('#hats').addEventListener('click',e=>{const b=e.target.closest('[data-hat]');if(b){appearance.hat=b.dataset.hat;refreshCreator();sound('click');}});
  $('#playButton').addEventListener('click',startMatch);$('#helpButton').addEventListener('click',help);$('#settingsButton').addEventListener('click',settings);
  $('#beanName').value=load('bean-bash-name','Wobbly legend');$('#beanName').addEventListener('input',e=>save('bean-bash-name',e.target.value));
  $('#palettes').addEventListener('click',e=>{const b=e.target.closest('[data-palette]');if(b){appearance={...appearance,...PRESETS[+b.dataset.palette]};refreshCreator();sound('click');}});
  $('#patterns').addEventListener('click',e=>{const b=e.target.closest('[data-pattern]');if(b){appearance.pattern=b.dataset.pattern;refreshCreator();sound('click');}});
  for(const [id,key] of [['bodyColor','color'],['accentColor','accent']])$('#'+id).addEventListener('input',e=>{appearance[key]=e.target.value;appearance.name='Custom';refreshCreator();});
  for(const button of $$('.randomize-button'))button.addEventListener('click',()=>{appearance={...PRESETS[Math.floor(Math.random()*PRESETS.length)],pattern:PATTERNS[Math.floor(Math.random()*PATTERNS.length)],hat:HATS[Math.floor(Math.random()*HATS.length)]};refreshCreator();sound('click');});
  $$('[data-course]').forEach(b=>b.addEventListener('click',()=>{const r=ROUND_INFO[+b.dataset.course];showDialog(`<button class="dialog-close" data-action="close" aria-label="Close">×</button><div class="dialog-eyebrow">ROUND ${+b.dataset.course+1} · ${r.type}</div><h2>${r.name}</h2><p>${r.subtitle}<br>${r.instruction}</p><div class="round-rule">${r.goal}</div><button class="primary-button" data-action="close">SOUNDS LIKE A GOOD TIME <span>↗</span></button>`);}));
  $('#pauseButton').addEventListener('click',pause);$('#nextSpectator').addEventListener('click',nextSpectator);
  $('#dialog').addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;sound('click');
    if(action==='close')hideDialog();if(action==='start-round')startTour();if(action==='resume'){hideDialog();menuOpen=false;captureMouse();}if(action==='lobby')returnLobby();if(action==='restart')startMatch();if(action==='next-round'){hideDialog();match.next();buildCourse();intro();}
  });
  $('#dialog').addEventListener('change',e=>{if(e.target.id==='volumeSetting'){preferences.musicVolume=+e.target.value;updateMusic();}if(e.target.id==='sensitivitySetting')preferences.sensitivity=+e.target.value;if(e.target.id==='voicesSetting')preferences.voices=e.target.checked;if(e.target.id==='soundSetting')preferences.sound=e.target.checked;if(e.target.id==='musicSetting'){preferences.music=e.target.checked;updateMusic();}if(e.target.id==='qualitySetting'){preferences.quality=e.target.value;syncRenderQuality();renderer.shadowMap.enabled=preferences.quality!=='low';}save('bean-bash-settings-v2',preferences);});
  document.addEventListener('keydown',e=>{
    if(tour){if(e.code==='Escape'||e.code==='Space'){e.preventDefault();finishTour();}return;}
    if(e.code==='Tab'&&!$('#dialogBackdrop').classList.contains('hidden')){const focusables=[...$('#dialog').querySelectorAll('button,input,select')];const first=focusables[0],last=focusables.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}return;}
    if(e.code==='Escape'){if(inLobby){hideDialog();setCustomize(false);}else if(menuOpen){hideDialog();menuOpen=false;captureMouse();}else pause();return;}
    if(inLobby||menuOpen||!$('#dialogBackdrop').classList.contains('hidden'))return;
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ControlLeft','ControlRight','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
    if(!e.repeat){if(e.code==='KeyV'){autoRun=!autoRun;toast(autoRun?'Auto-run ON · steer with the mouse':'Auto-run OFF');}if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code))autoRun=false;if(e.code==='KeyF'){cameraYaw=-spectatorTarget().angle;cameraPitch=.27;}if(e.code==='Space')jumpQueued=true;if(['ControlLeft','ControlRight','KeyE'].includes(e.code))diveQueued=true;}
    keys.add(e.code);
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{mouseGrab=false;keys.clear();jumpQueued=diveQueued=false;if(match&&!menuOpen&&match.phase==='playing')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){mouseGrab=false;keys.clear();if(match&&!menuOpen&&match.phase==='playing')pause();}});
  renderer.domElement.addEventListener('mousedown',e=>{if(inLobby||menuOpen||!$('#dialogBackdrop').classList.contains('hidden'))return;if(e.button===0){diveQueued=true;if(!document.pointerLockElement&&!captureFailed)captureMouse();}if(e.button===2){e.preventDefault();mouseGrab=true;}});
  window.addEventListener('mouseup',e=>{if(e.button===2)mouseGrab=false;});
  document.addEventListener('pointercancel',()=>{mouseGrab=false;});
  document.addEventListener('mousemove',e=>{if(inLobby||tour||menuOpen||!$('#dialogBackdrop').classList.contains('hidden')){lastPointer={x:e.clientX,y:e.clientY};return;}if(!document.pointerLockElement&&!orbitPrimed){orbitPrimed=true;lastPointer={x:e.clientX,y:e.clientY};return;}const dx=document.pointerLockElement?e.movementX:e.clientX-lastPointer.x,dy=document.pointerLockElement?e.movementY:e.clientY-lastPointer.y;lastPointer={x:e.clientX,y:e.clientY};const orbit=mouseOrbit(cameraYaw,cameraPitch,dx,dy,preferences.sensitivity);cameraYaw=orbit.yaw;cameraPitch=orbit.pitch;});
  document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&match&&!menuOpen&&match.phase==='playing'&&$('#dialogBackdrop').classList.contains('hidden'))pause();});
  renderer.domElement.addEventListener('wheel',e=>{if(inLobby||menuOpen)return;e.preventDefault();cameraDistance=clamp(cameraDistance+e.deltaY*.01,8,22);},{passive:false});
  renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();syncRenderQuality();updateLobbyFraming();frameVictory();});window.addEventListener('scroll',updateLobbyFraming,{passive:true});
}
try{
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(renderScale(preferences.quality,true,innerWidth,innerHeight,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=preferences.quality!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=.96;$('#world').appendChild(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.22,420);
  // Warm reflected light lifts the underside; the cool side light separates curved edges.
  scene.add(new THREE.HemisphereLight('#deefff','#ffdbeb',1.09));
  const sun=new THREE.DirectionalLight('#fff9f0',2.85);sunLight=sun;sun.position.set(12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.5,far:95});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.025;sun.shadow.bias=-.00005;sun.shadow.radius=1.1;sun.shadow.intensity=.9;scene.add(sun);scene.add(sun.target);
  const studio=new THREE.Scene();studio.background=new THREE.Color('#c4e2ed');
  for(const [x,y,z,color,sx,sy] of [[-6,8,3,'#fff6df',10,8],[6,5,-4,'#e9f9ff',9,7],[0,10,0,'#ffffff',12,10]]){const panel=new THREE.Mesh(new THREE.PlaneGeometry(sx,sy),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}));panel.position.set(x,y,z);panel.lookAt(0,1,0);studio.add(panel);}
  const pmrem=new THREE.PMREMGenerator(renderer),environment=pmrem.fromScene(studio,.03);scene.environment=environment.texture;scene.environmentIntensity=.22;pmrem.dispose();studio.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  const fill=new THREE.DirectionalLight('#cceaff',.46);fill.position.set(-10,5,-7);scene.add(fill);
  renderer.shadowMap.autoUpdate=true;
  configureCharacterTextures(renderer.capabilities.getMaxAnisotropy());post=createSunshine(renderer,scene,camera);
  buildLobby();refreshCreator();bindEvents();$('#loading').classList.add('hidden');requestAnimationFrame(frame);
  // Read-only diagnostics for local QA, without modifying live game outcomes.
  window.beanBash={get snapshot(){return match?{round:match.round+1,phase:match.phase,participants:match.survivors.length,alive:match.active.length,qualified:match.qualified.length,time:match.time,player:{x:match.player.x,y:match.player.y,z:match.player.z,alive:match.player.alive,qualified:match.player.qualified},drawCalls:renderer.info.render.calls}: {phase:'lobby',appearance:{...appearance},drawCalls:renderer.info.render.calls};}};
}catch(error){console.error(error);$('#loading').classList.add('hidden');$('#errorText').textContent='This game needs WebGL in a modern desktop browser. Enable hardware acceleration and refresh. '+error.message;$('#error').classList.remove('hidden');}
