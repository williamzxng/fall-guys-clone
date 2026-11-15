import * as THREE from './vendor/three.module.js';
import { Match, PRESETS, ROUND_INFO, TRACKS, SWEEPERS, BUMPERS } from './simulation.mjs';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const saved=load('bean-bash-look',{});
let appearance={...PRESETS[0],...saved};
if(!/^#[0-9a-f]{6}$/i.test(appearance.color))appearance.color=PRESETS[0].color;
if(!/^#[0-9a-f]{6}$/i.test(appearance.accent))appearance.accent=PRESETS[0].accent;
if(!['solid','stripes','spots','split'].includes(appearance.pattern))appearance.pattern='solid';
let preferences={sound:true,music:false,quality:'high',...load('bean-bash-settings',{})};
let renderer,scene,camera,world,beanGroup,decor,hero,match=null,paused=false,inLobby=true;
let modelMap=new Map(),tileMeshes=[],spinSectors=[],sweeperMeshes=[],shuttle=null;
let lastTime=0,accumulator=0,globalTime=0,cameraYaw=0,cameraPitch=0.48,dragging=false,lastPointer={x:0,y:0};
let spectatorId=0,lastCount=-1,toastUntil=0,resultShown=false,audioContext,musicTimer,lastDialogFocus;
const keys=new Set();let jumpQueued=false,diveQueued=false;
const matCache=new Map(),lookCache=new Map();
const geometries={sphere:new THREE.SphereGeometry(1,16,12),body:new THREE.CapsuleGeometry(.58,.65,6,12),box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,32),hex:new THREE.CylinderGeometry(1.3,1.3,.4,6),ring:new THREE.TorusGeometry(1,.12,8,36),circle:new THREE.CircleGeometry(1,20)};
const mats={};
function material(color,roughness=.72){const key=color+':'+roughness;if(!matCache.has(key))matCache.set(key,new THREE.MeshStandardMaterial({color,roughness}));return matCache.get(key);}
function mesh(geometry,color,x,y,z,sx=1,sy=1,sz=1,parent=world){const m=new THREE.Mesh(geometry,typeof color==='string'||typeof color==='number'?material(color):color);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.receiveShadow=true;parent.add(m);return m;}
function box(color,x,y,z,sx,sy,sz,parent=world){return mesh(geometries.box,color,x,y,z,sx,sy,sz,parent);}
function sphere(color,x,y,z,sx,sy,sz,parent=world){return mesh(geometries.sphere,color,x,y,z,sx,sy,sz,parent);}
function cylinder(color,x,y,z,r,h,parent=world){return mesh(geometries.cylinder,color,x,y,z,r,h,r,parent);}
function patternMaterial(look){
  const key=[look.color,look.accent,look.pattern].join();
  if(lookCache.has(key))return lookCache.get(key);
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const c=canvas.getContext('2d');
  c.fillStyle=look.color;c.fillRect(0,0,128,128);c.fillStyle=look.accent;
  if(look.pattern==='stripes'){for(let y=-40;y<180;y+=26){c.beginPath();c.moveTo(0,y);c.lineTo(128,y+32);c.lineTo(128,y+43);c.lineTo(0,y+11);c.fill();}}
  if(look.pattern==='spots'){for(let y=12;y<128;y+=28)for(let x=0;x<140;x+=28){c.beginPath();c.arc(x+(y%56<28?0:14),y,7,0,Math.PI*2);c.fill();}}
  if(look.pattern==='split')c.fillRect(64,0,64,128);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.MeshStandardMaterial({map,roughness:.55});lookCache.set(key,m);return m;
}
function createBean(look,isHero=false){
  const group=new THREE.Group();const pivot=new THREE.Group();group.add(pivot);
  const body=mesh(geometries.body,patternMaterial(look),0,1.12,0,1,1,0.9,pivot);
  const face=sphere('#fff9eb',0,1.36,.48,.43,.38,.15,pivot);
  const eyeMat=material('#28313c');
  sphere(eyeMat,-.145,1.39,.615,.055,.105,.035,pivot);sphere(eyeMat,.145,1.39,.615,.055,.105,.035,pivot);
  const arms=[];const feet=[];
  for(const sign of [-1,1]){
    const armPivot=new THREE.Group();armPivot.position.set(sign*.55,1.26,0);pivot.add(armPivot);
    sphere(look.color,sign*.08,-.23,0,.18,.39,.21,armPivot);armPivot.rotation.z=sign*.3;arms.push(armPivot);
    feet.push(sphere(look.accent,sign*.25,.17,.12,.24,.18,.32,pivot));
  }
  const shadowMat=new THREE.MeshBasicMaterial({color:'#284c4d',transparent:true,opacity:.16,depthWrite:false});
  const shadow=mesh(geometries.circle,shadowMat,0,.015,0,.73,.73,.73,group);shadow.rotation.x=-Math.PI/2;
  if(isHero)pivot.traverse(m=>{if(m.isMesh)m.castShadow=true;});
  group.userData={pivot,arms,feet,shadow,body,face};return group;
}
function poseBean(model,b,time){
  const d=model.userData;model.position.set(b.x,b.y,b.z);model.rotation.y=b.angle;
  const running=Math.hypot(b.vx,b.vz)>0.5;const phase=b.step*2.8;
  d.pivot.rotation.x=b.dive>0?1.25:(b.stun>0?Math.sin(time*18)*.35:running?.09:0);
  d.pivot.rotation.z=b.stun>0?Math.sin(time*21)*.3:running?Math.sin(phase)*.07:0;
  d.pivot.position.y=running&&b.grounded?Math.abs(Math.sin(phase))*.075:0;
  d.arms.forEach((a,i)=>{a.rotation.x=running?Math.sin(phase+i*Math.PI)*.5:Math.sin(time*2+i)*.08;a.rotation.z=(i===0?-1:1)*(b.grabbed>0?1.3:b.grounded?.3:1.2);});
  d.feet.forEach((f,i)=>{f.position.y=.17+(running&&b.grounded?Math.max(0,Math.sin(phase+i*Math.PI))*.2:0);});
  d.shadow.visible=b.grounded;
}
function makeText(text,color='#253b3b',bg=null,w=512,h=128){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
  if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h);}c.fillStyle=color;c.font=`900 ${Math.floor(h*.56)}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(text,w/2,h/2);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.MeshBasicMaterial({map,transparent:!bg,side:THREE.DoubleSide});return m;
}
function addCloud(x,y,z,scale=1){const g=new THREE.Group();world.add(g);g.position.set(x,y,z);g.scale.setScalar(scale);for(let i=0;i<4;i++)sphere('#f3fff6',(i-1.5)*1.9,Math.sin(i)*.6,0,1.7,1,1.2,g);return g;}
function clearWorld(){
  if(world){world.traverse(o=>{if(o.geometry&&!Object.values(geometries).includes(o.geometry))o.geometry.dispose();if(o.material?.map&&o.material.map.isCanvasTexture&&!lookCacheHas(o.material)){o.material.map.dispose();o.material.dispose();}if(o.userData.shadow)o.userData.shadow.material.dispose();});scene.remove(world);}
  world=new THREE.Group();scene.add(world);beanGroup=new THREE.Group();world.add(beanGroup);modelMap.clear();tileMeshes=[];spinSectors=[];sweeperMeshes=[];shuttle=null;
}
function lookCacheHas(material){return [...lookCache.values()].includes(material);}
function buildLobby(){
  clearWorld();scene.background=new THREE.Color('#c8f1e4');scene.fog=new THREE.Fog('#c8f1e4',22,60);
  cylinder('#acdcca',0,-.7,0,3.2,.65);cylinder('#f5ffec',0,-.32,0,3.05,.2);cylinder('#d5edce',0,-.19,0,2.9,.07);
  const rim=mesh(geometries.ring,'#fffdf1',0,-.11,0,2.8,2.8,2.8);rim.rotation.x=Math.PI/2;
  hero=createBean(appearance,true);hero.scale.setScalar(1.75);hero.position.y=-.11;beanGroup.add(hero);
  decor=new THREE.Group();world.add(decor);
  const ring=mesh(geometries.ring,'#f3b9d3',-3.9,1.3,-1,1.1,1.1,1.1,decor);ring.rotation.set(.3,.5,.5);
  const ring2=mesh(geometries.ring,'#ffd977',3.2,3.6,-1,.5,.5,.5,decor);ring2.rotation.y=.7;
  const ball=sphere('#ad99dc',3.5,.4,1,.38,.38,.38,decor);
  const cube=box('#ff9877',-2.7,3.1,-1,.35,.35,.35,decor);cube.rotation.set(.5,.2,.6);
  for(let i=0;i<9;i++){const color=['#f2aaca','#ffe2a1','#97c7b7'][i%3];const conf=box(color,Math.sin(i*3.1)*4,1+Math.cos(i)*2,-1-i%3,.11,.22,.08,decor);conf.rotation.set(i,i*.5,i*.2);}
  const ground=box('#c1ebd9',0,-1.08,0,200,.1,200);ground.receiveShadow=true;
  camera.position.set(5.7,4.6,10.6);camera.lookAt(0,1.3,0);camera.fov=37;camera.updateProjectionMatrix();
  updateLobbyFraming();
}
function updateLobbyFraming(){
  if(!inLobby)return;
  camera.clearViewOffset();
  const w=innerWidth,h=innerHeight;
  camera.fov=w<=800?THREE.MathUtils.radToDeg(2*Math.atan(h/1300)):37;camera.updateProjectionMatrix();
  if(w<=800)camera.setViewOffset(w,h,0,h/2-(550-scrollY),w,h);
  else camera.setViewOffset(w,h,w*.01,h*.055,w,h);
}
function makeArch(z,label,color='#f85ca8'){
  box(color,-10,3,z,1,6,1);box(color,10,3,z,1,6,1);box(color,0,6,z,21,1.3,1);
  const sign=mesh(new THREE.PlaneGeometry(13,1.2),makeText(label,'#fffdf7'),0,6,z-.52);sign.rotation.y=Math.PI;
}
function addSweeper(x,z,length,y=0.65,color='#f675af'){
  const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  const bar=box(color,0,y,0,length,.48,.48,g);bar.castShadow=true;
  sphere(color,-length/2,y,0,.24,.24,.24,g);sphere(color,length/2,y,0,.24,.24,.24,g);
  cylinder('#fff5df',0,.5,0,.62,1,g);cylinder('#ffce58',0,1.12,0,.85,.22,g);
  sweeperMeshes.push(g);return g;
}
function buildCourse(){
  clearWorld();camera.clearViewOffset();camera.fov=58;camera.updateProjectionMatrix();cameraYaw=0;cameraPitch=.5;
  const r=match.round;scene.background=new THREE.Color(r===2?'#d0c1ef':'#a8e6e7');scene.fog=new THREE.Fog(scene.background,55,165);
  if(r===0){
    TRACKS.forEach(([a,b],i)=>{
      box(['#8bdbcb','#b9a2f3','#ffc77a','#94dcd4'][i],0,-.6,(a+b)/2,22,1.2,b-a);
      for(const x of [-11,11]){box('#fff1bd',x,-.05,(a+b)/2,.35,.22,b-a);}
      for(let z=a+4;z<b-2;z+=9){
        for(const x of [-8,8]){const arrow=mesh(new THREE.ConeGeometry(.4,.9,3), '#ffffff',x,.015,z,1,.05,1);arrow.rotation.x=Math.PI/2;}
      }
    });
    makeArch(-13,'LET’S WOBBLE!','#9070d8');makeArch(165,'FINISH!');
    for(let z=162;z<165;z+=1.1)for(let x=-10.5;x<11;x+=1.1)box(((Math.round((z-162)/1.1)+Math.round((x+10.5)/1.1))%2)?'#fff8e6':'#344e60',x,.015,z,1.1,.04,1.1);
    for(const s of SWEEPERS)addSweeper(s.x,s.z,s.length);
    for(const o of BUMPERS){cylinder('#ffe9a0',o.x,.2,o.z,o.r+.17,.4);cylinder('#ee78b2',o.x,1.15,o.z,o.r,1.7);cylinder('#ffb9da',o.x,2.05,o.z,o.r,.22);}
    shuttle=box('#ffdc71',0,-.2,74,4.6,.4,4.2);
    for(const z of [40,79,119]){box('#f9f6d8',0,.02,z,22,.04,.28);for(const x of [-10,10]){cylinder('#fff7de',x,1.9,z,.07,3.8);const flag=box('#f6ad62',x+.55,3.4,z,1.1,.7,.05);}}
    for(let i=0;i<14;i++){addCloud((i%2?1:-1)*(20+i%3*5),-4+i%3*2,i*15-10,1.5);}
    const slime=box('#73cfdc',0,-11,80,250,.4,350);
  }else if(r===1){
    for(let i=0;i<12;i++){
      const shape=new THREE.Shape();shape.moveTo(0,0);for(let j=0;j<=10;j++){const a=(i+j/10)*Math.PI/6;shape.lineTo(Math.cos(a)*14,Math.sin(a)*14);}shape.lineTo(0,0);
      const geo=new THREE.ExtrudeGeometry(shape,{depth:.8,bevelEnabled:false});geo.rotateX(Math.PI/2);
      const m=mesh(geo,i%2?'#ffe1a1':'#fff0c6',0,.01,0);m.material.side=THREE.DoubleSide;spinSectors.push(m);
    }
    cylinder('#9c7be3',0,-.02,0,3,.1);
    addSweeper(0,0,30,.65,'#f368aa');addSweeper(0,0,30,.72,'#9272e3');
    const slime=cylinder('#79d9df',0,-10,0,120,.5);
    for(let i=0;i<12;i++)addCloud(Math.sin(i)*30,-3,Math.cos(i)*30,2);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;const c=cylinder('#f2f4e3',Math.sin(a)*19,-2,Math.cos(a)*19,.35,7);const ball=sphere(i%2?'#f7a4c6':'#ffd179',Math.sin(a)*19,2,Math.cos(a)*19,1.1,1.1,1.1);}
  }else{
    const colors=['#f6ca65','#b693ee','#72d9d1'];
    for(const tile of match.tiles){const m=mesh(geometries.hex,colors[tile.layer],tile.x,tile.y-.2,tile.z);tileMeshes.push(m);}
    const base=cylinder('#8c72ba',0,-10,0,80,1);
    for(let i=0;i<10;i++)addCloud(Math.sin(i)*25,1,Math.cos(i)*25,1.5);
    const crown=new THREE.Group();world.add(crown);crown.position.set(0,15,0);crown.name='crown';
    cylinder('#ffcf56',0,0,0,1.1,.4,crown);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const tip=mesh(new THREE.ConeGeometry(.35,1.2,4),'#ffe08a',Math.sin(a)*.8,.7,Math.cos(a)*.8,1,1,1,crown);sphere('#fff1bf',Math.sin(a)*.8,1.3,Math.cos(a)*.8,.13,.13,.13,crown);}
  }
  for(const b of match.participants){const model=createBean(b.look,b.id===0);beanGroup.add(model);modelMap.set(b.id,model);poseBean(model,b,0);}
  const p=match.player.alive&&match.survivors.includes(0)?match.player:match.participants[0];spectatorId=p.id;
  camera.position.set(p.x,p.y+8,p.z-12);camera.lookAt(p.x,p.y+1,p.z+3);
  $('#roundNumber').textContent=`ROUND ${r+1} / 3`;$('#roundName').textContent=ROUND_INFO[r].name;$('#roundGoal').textContent=ROUND_INFO[r].goal;
  $$('.round-progress i').forEach((e,i)=>e.classList.toggle('on',i<=r));
  $('#scoreLabel').textContent=r===0?'QUALIFIED':'REMAINING';resultShown=false;lastCount=-1;updateHUD();
}

function refreshCreator(){
  $('#palettes').innerHTML=PRESETS.map((p,i)=>`<button class="swatch ${appearance.name===p.name?'selected':''}" style="--swatch:${p.color}" aria-label="${p.name} palette" aria-pressed="${appearance.name===p.name}" title="${p.name}" data-palette="${i}">${appearance.name===p.name?'✓':''}</button>`).join('');
  $('#patterns').innerHTML=['solid','stripes','spots','split'].map(p=>`<button class="pattern-button ${appearance.pattern===p?'selected':''}" data-pattern="${p}" aria-pressed="${appearance.pattern===p}"><i class="pattern-sample ${p}"></i>${p[0].toUpperCase()+p.slice(1)}</button>`).join('');
  $('#paletteLabel').textContent=appearance.name;$('#bodyColor').value=appearance.color;$('#accentColor').value=appearance.accent;
  $('#avatarName').textContent=`${appearance.name} buddy`;
  save('bean-bash-look',appearance);
  if(inLobby&&hero){beanGroup.remove(hero);hero.userData.shadow.material.dispose();hero=createBean(appearance,true);hero.scale.setScalar(1.75);hero.position.y=-.11;beanGroup.add(hero);}
}
function sound(type){
  if(!preferences.sound)return;
  try{audioContext??=new AudioContext();if(audioContext.state==='suspended')audioContext.resume();
    const now=audioContext.currentTime;const notes={jump:[360,630,.13],dive:[240,100,.2],bonk:[160,65,.13],count:[540,540,.12],go:[540,1080,.3],qualified:[520,1040,.5],eliminated:[280,110,.4],click:[500,680,.06],win:[660,1320,.7]};const [a,b,d]=notes[type]??notes.click;
    const o=audioContext.createOscillator(),g=audioContext.createGain();o.type=type==='bonk'?'triangle':'sine';o.frequency.setValueAtTime(a,now);o.frequency.exponentialRampToValueAtTime(b,now+d);g.gain.setValueAtTime(.055,now);g.gain.exponentialRampToValueAtTime(.001,now+d);o.connect(g);g.connect(audioContext.destination);o.start(now);o.stop(now+d);
  }catch{}}
function updateMusic(){
  clearInterval(musicTimer);if(!preferences.music)return;
  let beat=0;const melody=[261.63,329.63,392,523.25,392,329.63,293.66,349.23];
  musicTimer=setInterval(()=>{if(!preferences.music||document.hidden||paused)return;try{audioContext??=new AudioContext();audioContext.resume();const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='triangle';o.frequency.value=melody[beat++%melody.length];g.gain.setValueAtTime(.022,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.22);o.connect(g);g.connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+.23);}catch{}},270);
}
function showDialog(html){lastDialogFocus=document.activeElement;$('#dialog').innerHTML=html;const heading=$('#dialog').querySelector('h2');if(heading)heading.id='dialogTitle';$('#dialogBackdrop').classList.remove('hidden');$('#dialog').querySelector('button,input,select')?.focus();}
function hideDialog(){ $('#dialogBackdrop').classList.add('hidden');$('#dialogBackdrop').classList.remove('finale');$('#dialog').innerHTML='';keys.clear();jumpQueued=diveQueued=false;lastDialogFocus?.focus?.();}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');toastUntil=globalTime+3;}
function help(){
  showDialog(`<button class="dialog-close" data-action="close" aria-label="Close">×</button><div class="dialog-eyebrow">A QUICK BEAN BRIEFING</div><h2>Born to wobble.</h2><p>Race through three rounds with 59 bots. Keep your feet under you, make a few brave jumps, and be the last bean standing.</p><div class="help-grid"><div><kbd>W A S D</kbd> Move</div><div><kbd>SPACE</kbd> Jump</div><div><kbd>E / CTRL</kbd> Dive</div><div><kbd>SHIFT</kbd> Grab</div><div><kbd>DRAG</kbd> Look around</div><div><kbd>ESC</kbd> Pause</div></div><p class="dialog-note">Arrow keys work too. Jump then dive to cross bigger gaps. Grab briefly slows a nearby bean. Release the mouse to use menus. Desktop keyboard + mouse recommended.</p><button class="primary-button" data-action="close">GOT IT. LET’S WOBBLE. <span>↗</span></button>`);
}
function settings(){
  showDialog(`<button class="dialog-close" data-action="close" aria-label="Close">×</button><div class="dialog-eyebrow">TUNE YOUR GOOD TIME</div><h2>The little things.</h2><label class="setting-row"><span>Sound effects</span><input type="checkbox" id="soundSetting" ${preferences.sound?'checked':''}></label><label class="setting-row"><span>Playful background music</span><input type="checkbox" id="musicSetting" ${preferences.music?'checked':''}></label><label class="setting-row"><span>Graphics quality</span><select id="qualitySetting"><option value="high" ${preferences.quality==='high'?'selected':''}>High</option><option value="low" ${preferences.quality==='low'?'selected':''}>Performance</option></select></label><p class="dialog-note">Everything runs on your device. Performance mode lowers resolution and turns off shadows.</p><button class="primary-button" data-action="close">ALL SET <span>✓</span></button>`);
}
function intro(){
  const r=ROUND_INFO[match.round];
  showDialog(`<div class="dialog-eyebrow">ROUND 0${match.round+1} / 03 · ${r.type}</div><h2>${r.name}</h2><p>${r.subtitle}<br>${r.instruction}</p><div class="round-rule">${r.count} BEANS → ${r.target===1?'ONE CROWN':r.target+' QUALIFIERS'}</div><p class="dialog-note">${match.round===0?'If the 2-minute timer runs out, the remaining spots go to the beans that reached furthest. Checkpoint flags mark your respawn points.':match.round===1?'The pink and purple beams sweep in opposite directions. The outer edge shrinks and one floor wedge is missing at a time. At the time limit, beans nearest the center qualify.':'Yellow → purple → mint. Each tile lasts less than a second after a bean touches it. Upper layers eventually drop away. A time-limit tie goes to the highest bean, then nearest the center.'}</p><button class="primary-button" data-action="start-round">${match.survivors.includes(0)?'I’M READY':'WATCH THIS ROUND'} <span>↗</span></button>`);
}
function startMatch(){
  sound('click');updateMusic();hideDialog();accumulator=0;match=new Match({look:appearance,name:$('#beanName').value.trim()||'Wobbly legend'});inLobby=false;paused=false;document.body.classList.add('playing');$('#hud').classList.remove('hidden');$('#spectator').classList.add('hidden');buildCourse();intro();
}
function returnLobby(){
  hideDialog();inLobby=true;paused=false;match=null;keys.clear();$('#hud').classList.add('hidden');document.body.classList.remove('playing');buildLobby();window.scrollTo(0,0);
}
function pause(){if(!match||match.phase==='intro'||match.phase==='results')return;paused=true;keys.clear();showDialog(`<div class="dialog-eyebrow">TAKE A LITTLE BREATHER</div><h2>Wobble on hold.</h2><p>Your match is paused. The other beans can wait.</p><button class="primary-button" data-action="resume">BACK TO THE CHAOS <span>↗</span></button><button class="secondary-button" data-action="restart">Start a fresh match</button><button class="secondary-button" data-action="lobby">Return to character creator</button>`);}
function results(){
  if(resultShown)return;resultShown=true;const r=match.round;const won=r===2&&match.winner===0;const qualified=match.qualified.includes(0);const played=match.survivors.includes(0);const position=match.qualified.indexOf(0)+1;
  if(qualified)sound(r===2?'win':'qualified');
  if(r===2)showWinner();
  const title=r===2?(won?'A crown well wobbled!':'What a little legend.'):(qualified?'You made the cut!':played?'A glorious tumble.':'On to the next one.');
  const desc=r===2?(won?'Sixty beans entered. You outwobbled them all.':`${escapeHTML(match.beans[match.winner]?.name??'A very wobbly bean')} takes the crown! Your next good run is just a click away.`):(qualified?`You’re one of ${match.qualified.length} beans heading to ${ROUND_INFO[r+1].name}. Shake it off. There’s more chaos ahead.`:played?'You’re out of this show, but the good times don’t have to stop. Watch the remaining beans or jump into a fresh match.':`${match.qualified.length} beans survived. Let’s see who can go all the way.`);
  showDialog(`<div class="result"><div class="dialog-icon">${r===2?'♛':qualified?'✦':'↯'}</div><div class="dialog-eyebrow">${r===2?'THAT’S A WRAP':qualified?'QUALIFIED!':'ROUND OVER'}</div><h2>${title}</h2><p>${desc}</p><div class="result-stats"><div class="result-stat"><strong>${r===2?'1':match.qualified.length}</strong><small>${r===2?'WINNER':'QUALIFIED'}</small></div><div class="result-stat"><strong>${Math.floor(match.time)}s</strong><small>ROUND TIME</small></div>${r===0&&qualified?`<div class="result-stat"><strong>#${position}</strong><small>YOUR PLACE</small></div>`:''}</div><button class="primary-button" data-action="${r<2?'next-round':'restart'}">${r<2?(qualified?'NEXT ROUND':'KEEP SPECTATING'):'ONE MORE SHOW'} <span>↗</span></button>${!qualified&&r<2?'<button class="secondary-button" data-action="restart">Try again · New match</button>':''}<button class="secondary-button" data-action="lobby">Back to the bean creator</button></div>`);
  if(r===2)$('#dialogBackdrop').classList.add('finale');
}
let confetti=[];
function showWinner(){
  const winner=match.beans[match.winner];if(!winner)return;
  for(const model of modelMap.values())model.visible=false;
  const podium=cylinder('#fce7a1',winner.x,winner.y-.6,winner.z,2,.8);
  const model=modelMap.get(winner.id);if(model){model.visible=true;model.position.y=winner.y;model.rotation.y=.3;model.scale.setScalar(1.6);model.userData.pivot.rotation.set(0,0,0);}
  camera.position.set(winner.x+5,winner.y+5,winner.z+10);camera.lookAt(winner.x+(innerWidth>1000?3:0),winner.y+1.6,winner.z);
  confetti=[];for(let i=0;i<80;i++){const m=box(['#ff77af','#ffdd69','#a68ce4','#73dccc'][i%4],winner.x+(Math.random()-.5)*14,winner.y+5+Math.random()*8,winner.z+(Math.random()-.5)*10,.12,.25,.05);confetti.push(m);}
}
function spectatorTarget(){
  if(match.round===2&&match.phase==='results'&&match.winner!==null)return match.beans[match.winner];
  if(match.player.alive&&!match.player.qualified&&match.survivors.includes(0))return match.player;
  let b=match.beans[spectatorId];if(!b?.alive||b.qualified||!match.survivors.includes(b.id)){b=match.active[0]??match.participants[0];spectatorId=b.id;}
  return b;
}
function nextSpectator(){const a=match.active;if(!a.length)return;const index=a.findIndex(b=>b.id===spectatorId);spectatorId=a[(index+1)%a.length].id;}
function updateHUD(){
  if(!match)return;const r=match.round;const count=r===0||match.phase==='results'?match.qualified.length:match.active.length;
  $('#scoreValue').innerHTML=r===0?`${count} <span>/ 40</span>`:`${count} <span>/ ${match.survivors.length}</span>`;
  const seconds=Math.max(0,Math.ceil(ROUND_INFO[r].limit-match.time));$('#timer').textContent=`${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;
  const spectating=(!match.player.alive||match.player.qualified||!match.survivors.includes(0))&&match.phase!=='results';
  $('#spectator').classList.toggle('hidden',!spectating);if(spectating)$('#spectatorName').textContent=spectatorTarget().name;
  if(match.phase==='countdown'){const n=Math.ceil(match.countdown);$('#countdown').classList.remove('hidden');$('#countdown').textContent=n===4?'READY?':n;if(lastCount!==n){lastCount=n;sound('count');}}
  else if(match.phase==='playing'&&match.time<.7){$('#countdown').classList.remove('hidden');$('#countdown').textContent='GO!';}else $('#countdown').classList.add('hidden');
}
function updateCourse(dt){
  const followed=spectatorTarget();
  for(const b of match.participants){const m=modelMap.get(b.id);if(!m)continue;m.visible=b.alive&&!b.qualified;if(m.visible)poseBean(m,b,globalTime);}
  if(match.round===0){sweeperMeshes.forEach((m,i)=>m.rotation.y=-match.time*SWEEPERS[i].speed);shuttle.position.x=Math.sin(match.time*1.4)*7;}
  if(match.round===1){
    const a=match.time*(1.05+match.time*.008);sweeperMeshes[0].rotation.y=-a;sweeperMeshes[1].rotation.y=a*.72-1;
    const radius=match.spinRadius(),gone=match.spinMissingSector();spinSectors.forEach((m,i)=>{m.visible=i!==gone;m.scale.setScalar(radius/14);});
  }
  if(match.round===2){match.tiles.forEach((t,i)=>{const m=tileMeshes[i];m.visible=t.active&&t.y<=followed.y+1.6;if(Number.isFinite(t.life)&&t.active){m.scale.setScalar(Math.max(.3,Math.min(1,t.life/.9)));m.position.y=t.y-.2-Math.max(0,.9-t.life)*.4;}});const crown=world.getObjectByName('crown');if(crown)crown.rotation.y=globalTime*.6;}
  const target=followed;const distance=match.round===2?14:12;
  const yOffset=6+cameraPitch*8;
  const desired=new THREE.Vector3(target.x+Math.sin(cameraYaw)*distance,target.y+yOffset,target.z-Math.cos(cameraYaw)*distance);
  camera.position.lerp(desired,1-Math.exp(-dt*5));camera.lookAt(target.x,target.y+1,target.z+1.5);
  const marker=$('#playerMarker');const playerModel=modelMap.get(0);
  marker.classList.toggle('hidden',!playerModel?.visible||!match.survivors.includes(0));
  if(playerModel?.visible){const v=new THREE.Vector3(match.player.x,match.player.y+2.6,match.player.z).project(camera);marker.style.left=`${(v.x*.5+.5)*innerWidth}px`;marker.style.top=`${(-v.y*.5+.5)*innerHeight}px`;}
  updateHUD();
}
function getInput(){
  const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
  const right=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  const result={x:-Math.sin(cameraYaw)*forward-Math.cos(cameraYaw)*right,z:Math.cos(cameraYaw)*forward-Math.sin(cameraYaw)*right,jump:jumpQueued,dive:diveQueued,grab:keys.has('ShiftLeft')||keys.has('ShiftRight')};jumpQueued=false;diveQueued=false;return result;
}
function frame(ms){
  requestAnimationFrame(frame);const dt=Math.min((ms-lastTime)/1000,.05)||.016;lastTime=ms;globalTime+=dt;
  if(inLobby){
    hero.rotation.y=Math.sin(globalTime*.45)*.3+.15;hero.position.y=-.11+Math.sin(globalTime*2)*.06;hero.userData.arms[1].rotation.z=.6+Math.sin(globalTime*2.2)*.15;hero.userData.pivot.rotation.z=Math.sin(globalTime*1.3)*.03;
    decor.children.forEach((o,i)=>{o.rotation.z+=dt*.12*(i%2?1:-1);});
  }else if(match){
    if(!paused&&match.phase!=='results'){
      accumulator+=dt;let input=null;
      while(accumulator>=1/60){input??=getInput();match.update(1/60,input);input={...input,jump:false,dive:false};accumulator-=1/60;}
      for(const e of match.events){if(e.id===0||e.type==='go')sound(e.type);if(e.type==='qualified'&&e.id===0)toast(`Qualified! #${e.place} — watching the rest of the race.`);if(e.type==='eliminated'&&e.id===0)toast('A glorious tumble! You can watch or restart from the pause menu.');if(e.type==='respawn'&&e.id===0)toast('Back on your feet. Checkpoint respawn!');}match.events=[];
      updateCourse(dt);
    }
    if(match.phase==='results'&&!resultShown){updateCourse(dt);results();}
    if(match.phase==='results'&&match.round===2){for(const c of confetti){c.position.y-=dt*1.4;c.rotation.x+=dt*2;if(c.position.y<match.beans[match.winner].y)c.position.y+=9;}}
  }
  if(globalTime>toastUntil)$('#toast').classList.remove('show');
  renderer.render(scene,camera);
}
function bindEvents(){
  $('#playButton').addEventListener('click',startMatch);$('#helpButton').addEventListener('click',help);$('#settingsButton').addEventListener('click',settings);
  $('#beanName').value=load('bean-bash-name','Wobbly legend');$('#beanName').addEventListener('input',e=>save('bean-bash-name',e.target.value));
  $('#palettes').addEventListener('click',e=>{const b=e.target.closest('[data-palette]');if(b){appearance={...appearance,...PRESETS[+b.dataset.palette]};refreshCreator();sound('click');}});
  $('#patterns').addEventListener('click',e=>{const b=e.target.closest('[data-pattern]');if(b){appearance.pattern=b.dataset.pattern;refreshCreator();sound('click');}});
  for(const [id,key] of [['bodyColor','color'],['accentColor','accent']])$('#'+id).addEventListener('input',e=>{appearance[key]=e.target.value;appearance.name='Custom';refreshCreator();});
  $('#randomize').addEventListener('click',()=>{appearance={...PRESETS[Math.floor(Math.random()*6)],pattern:['solid','stripes','spots','split'][Math.floor(Math.random()*4)]};refreshCreator();sound('click');});
  $$('[data-course]').forEach(b=>b.addEventListener('click',()=>{const r=ROUND_INFO[+b.dataset.course];showDialog(`<button class="dialog-close" data-action="close" aria-label="Close">×</button><div class="dialog-eyebrow">ROUND ${+b.dataset.course+1} · ${r.type}</div><h2>${r.name}</h2><p>${r.subtitle}<br>${r.instruction}</p><div class="round-rule">${r.goal}</div><button class="primary-button" data-action="close">SOUNDS LIKE A GOOD TIME <span>↗</span></button>`);}));
  $('#pauseButton').addEventListener('click',pause);$('#nextSpectator').addEventListener('click',nextSpectator);
  $('#dialog').addEventListener('click',e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(!action)return;sound('click');
    if(action==='close')hideDialog();if(action==='start-round'){hideDialog();match.start();}if(action==='resume'){hideDialog();paused=false;}if(action==='lobby')returnLobby();if(action==='restart')startMatch();if(action==='next-round'){hideDialog();match.next();buildCourse();intro();}
  });
  $('#dialog').addEventListener('change',e=>{if(e.target.id==='soundSetting')preferences.sound=e.target.checked;if(e.target.id==='musicSetting'){preferences.music=e.target.checked;updateMusic();}if(e.target.id==='qualitySetting'){preferences.quality=e.target.value;renderer.setPixelRatio(preferences.quality==='high'?Math.min(devicePixelRatio,1.5):1);renderer.shadowMap.enabled=preferences.quality==='high';}save('bean-bash-settings',preferences);});
  document.addEventListener('keydown',e=>{
    if(e.code==='Tab'&&!$('#dialogBackdrop').classList.contains('hidden')){const focusables=[...$('#dialog').querySelectorAll('button,input,select')];const first=focusables[0],last=focusables.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}return;}
    if(e.code==='Escape'){if(inLobby)hideDialog();else if(paused){hideDialog();paused=false;}else pause();return;}
    if(inLobby||paused||!$('#dialogBackdrop').classList.contains('hidden'))return;
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ControlLeft','ControlRight','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
    if(!e.repeat){if(e.code==='Space')jumpQueued=true;if(['ControlLeft','ControlRight','KeyE'].includes(e.code))diveQueued=true;}
    keys.add(e.code);
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();jumpQueued=diveQueued=false;if(match&&!paused&&match.phase==='playing')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();if(match&&!paused&&match.phase==='playing')pause();}});
  renderer.domElement.addEventListener('pointerdown',e=>{if(inLobby||paused)return;dragging=true;lastPointer={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);});
  renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;cameraYaw-=(e.clientX-lastPointer.x)*.006;cameraPitch=clamp(cameraPitch+(e.clientY-lastPointer.y)*.003,.05,1);lastPointer={x:e.clientX,y:e.clientY};});
  renderer.domElement.addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);updateLobbyFraming();});window.addEventListener('scroll',updateLobbyFraming,{passive:true});
}
try{
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(preferences.quality==='high'?Math.min(devicePixelRatio,1.5):1);renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=preferences.quality==='high';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;$('#world').appendChild(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.1,250);
  scene.add(new THREE.HemisphereLight('#fffdf2','#81aba1',2.5));const sun=new THREE.DirectionalLight('#fff5de',3.2);sun.position.set(12,22,10);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-20;sun.shadow.camera.right=20;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
  buildLobby();refreshCreator();bindEvents();$('#loading').classList.add('hidden');requestAnimationFrame(frame);
  // Read-only diagnostics for local QA, without modifying live game outcomes.
  window.beanBash={get snapshot(){return match?{round:match.round+1,phase:match.phase,participants:match.survivors.length,alive:match.active.length,qualified:match.qualified.length,time:match.time,player:{x:match.player.x,y:match.player.y,z:match.player.z,alive:match.player.alive,qualified:match.player.qualified},drawCalls:renderer.info.render.calls}: {phase:'lobby',appearance:{...appearance},drawCalls:renderer.info.render.calls};}};
}catch(error){console.error(error);$('#loading').classList.add('hidden');$('#errorText').textContent='This game needs WebGL in a modern desktop browser. Enable hardware acceleration and refresh. '+error.message;$('#error').classList.remove('hidden');}
