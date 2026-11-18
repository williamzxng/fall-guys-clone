import * as THREE from './vendor/three.module.js';
import {plushStar} from './soft-shapes.mjs';

let backdrop;
export function lobbyBackdrop(){
  if(backdrop)return backdrop;
  const canvas=document.createElement('canvas');
  canvas.width=1600;
  canvas.height=1000;
  const ink=canvas.getContext('2d');
  const sweep=ink.createLinearGradient(150,0,1280,1000);
  sweep.addColorStop(0,'#6741a8');
  sweep.addColorStop(.38,'#a676da');
  sweep.addColorStop(.73,'#8052c7');
  sweep.addColorStop(1,'#533796');
  ink.fillStyle=sweep;
  ink.fillRect(0,0,1600,1000);
  // A broad softbox illuminates the back wall and wraps down onto the floor.
  ink.save();
  ink.translate(805,385);
  ink.scale(1.25,1);
  const light=ink.createRadialGradient(0,0,15,0,0,650);
  light.addColorStop(0,'#ffcfda');
  light.addColorStop(.42,'#f2b2e48f');
  light.addColorStop(1,'#ef96ee00');
  ink.fillStyle=light;
  ink.fillRect(-750,-650,1500,1350);
  ink.restore();
  const floor=ink.createLinearGradient(0,580,0,1000);
  floor.addColorStop(0,'#e9b1ed00');
  floor.addColorStop(.35,'#e9b1ed55');
  floor.addColorStop(1,'#bb81d7ac');
  ink.fillStyle=floor;
  ink.fillRect(0,580,1600,420);
  // Wide molded ribbons recede into the side walls, clear of the silhouette.
  for(const [x,y,angle] of [[-330,610,-.49],[1810,18,.2]]){
    ink.save();ink.translate(x,y);ink.rotate(angle);ink.scale(1.12,1);
    for(let i=0;i<3;i++){
      const radius=400+i*76;
      ink.beginPath();ink.arc(0,0,radius,0,Math.PI*2);
      ink.lineWidth=26;ink.strokeStyle='rgba(65,31,126,.095)';ink.stroke();
      ink.beginPath();ink.arc(0,-5,radius,0,Math.PI*2);
      ink.lineWidth=18;ink.strokeStyle='rgba(255,224,253,.12)';ink.stroke();
    }
    ink.restore();
  }
  backdrop=new THREE.CanvasTexture(canvas);
  backdrop.colorSpace=THREE.SRGBColorSpace;
  backdrop.generateMipmaps=false;
  backdrop.minFilter=THREE.LinearFilter;
  return backdrop;
}

function moldedPodium(){
  // A single revolved shell includes the chamfer, striped skirt and padded lip.
  const profile=[
    [0,-.78,'#46317d'],[1.99,-.78,'#46317d'],[2.08,-.75,'#564192'],
    [2.12,-.69,'#7649a7'],[2.12,-.65,'#9f68c4'],[2.23,-.64,'#7e54b0'],
    [2.30,-.59,'#bf81d0'],[2.31,-.52,'#bd88d4'],[2.31,-.40,'#e3a8d6'],
    [2.30,-.36,'#f4b5ce'],[2.32,-.34,'#ed9e59'],[2.36,-.31,'#ffca67'],
    [2.37,-.27,'#ffdb81'],[2.35,-.23,'#ffdc96'],[2.29,-.22,'#e3b79c'],
    [2.28,-.18,'#b79bc5'],[2.26,-.14,'#e8d3ed'],[2.17,-.11,'#fff0ef'],
    [2.06,-.105,'#fff7eb'],[2.00,-.105,'#d9bbdf'],[1.94,-.105,'#e4cbe5'],
    [.85,-.105,'#f5dbeb'],[0,-.105,'#f5dbeb']
  ];
  const segments=96;
  const geometry=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
  const colors=[],tint=new THREE.Color();
  for(let segment=0;segment<=segments;segment++){
    for(let ring=0;ring<profile.length;ring++){
      tint.set(profile[ring][2]);
      if(ring>=6&&ring<=9&&segment%8<=3)tint.multiplyScalar(.68);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geometry;
}

function groundingShadow(){
  const geometry=new THREE.RingGeometry(.001,1,64,6);
  const positions=geometry.attributes.position,colors=[];
  for(let i=0;i<positions.count;i++){
    const r=Math.hypot(positions.getX(i),positions.getY(i));
    colors.push(1,1,1,.34*(1-r*r)**2);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  return geometry;
}

function addMintLoop(world,mesh){
  const mount=new THREE.Group();
  mount.rotation.y=.32;
  mount.position.z=-.04;
  world.add(mount);
  const halfWidth=1.92,straight=3.53,back=-.87;
  const length=straight*2+Math.PI*halfWidth;
  class LoopCurve extends THREE.Curve {
    getPoint(t,out=new THREE.Vector3()){
      const s=t*length;
      if(s<straight)return out.set(-halfWidth,s,back);
      if(s>length-straight)return out.set(halfWidth,length-s,back);
      const angle=(s-straight)/halfWidth;
      return out.set(-Math.cos(angle)*halfWidth,straight+Math.sin(angle)*halfWidth,back);
    }
  }
  const path=new LoopCurve();
  const tube=new THREE.TubeGeometry(path,72,.14,24,false);
  const tint=new THREE.Color(),mint=new THREE.Color('#41cbb5'),piping=new THREE.Color('#c5ffdf');
  const colors=[],normals=tube.attributes.normal;
  for(let i=0;i<normals.count;i++){
    // A narrow inset stripe follows the front of the molded loop in one surface.
    const stripe=THREE.MathUtils.smoothstep(normals.getZ(i),.95,.991);
    tint.copy(mint).lerp(piping,stripe);
    colors.push(tint.r,tint.g,tint.b);
  }
  tube.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const finish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35});
  const loop=mesh(tube,finish,0,0,0,1,1,1,mount);
  loop.userData.ownedMaterial=true;
  loop.castShadow=false;

  const star=mesh(plushStar(.345,.13),'#ffcf56',0,straight+halfWidth,back+.155,1,1,1,mount);
  star.rotation.z=-.12;
  star.castShadow=false;

  // One batch of domed bulbs, with the face and gold collar molded together.
  const bulb=new THREE.SphereGeometry(1,16,12);
  const bulbColors=[],shellGold=new THREE.Color('#dcaa54'),lensCream=new THREE.Color('#fff5c9');
  for(let i=0;i<bulb.attributes.position.count;i++){
    tint.copy(shellGold).lerp(lensCream,THREE.MathUtils.smoothstep(bulb.attributes.position.getZ(i),.24,.48));
    bulbColors.push(tint.r,tint.g,tint.b);
  }
  bulb.setAttribute('color',new THREE.Float32BufferAttribute(bulbColors,3));
  const lamps=new THREE.InstancedMesh(bulb,finish,12),lamp=new THREE.Object3D();
  lamp.scale.set(.073,.073,.053);
  for(let i=0;i<lamps.count;i++){
    const slot=i<6?i:i+1; // The star occupies the middle socket.
    path.getPoint(.072+slot*.856/12,lamp.position);
    lamp.position.z+=.14;
    lamp.updateMatrix();lamps.setMatrixAt(i,lamp.matrix);
  }
  mount.add(lamps);

  const profile=[
    [.28,-.112,'#865692'],[.29,-.069,'#865692'],[.28,-.036,'#ffc56c'],
    [.20,-.02,'#ffd991'],[.195,.16,'#e6a54d'],[.19,.194,'#ffe29f'],[.13,.194,'#ffd065']
  ];
  const segments=24;
  const sockets=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
  const socketColors=[];
  for(let i=0;i<=segments;i++)for(const [, ,color] of profile){
    tint.set(color);socketColors.push(tint.r,tint.g,tint.b);
  }
  sockets.setAttribute('color',new THREE.Float32BufferAttribute(socketColors,3));
  const collars=new THREE.InstancedMesh(sockets,finish,2);
  const fasteners=new THREE.InstancedMesh(new THREE.CylinderGeometry(.047,.047,.03,6),
    new THREE.MeshStandardMaterial({color:'#fff2c1',metalness:.3,roughness:.38}),2);
  fasteners.userData.ownedMaterial=true;
  const bolt=new THREE.Object3D();
  bolt.rotation.x=Math.PI/2;
  for(let i=0;i<2;i++){
    const x=i===0?-halfWidth:halfWidth;
    collars.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,0,back));
    bolt.position.set(x,.077,back+.19);bolt.updateMatrix();
    fasteners.setMatrixAt(i,bolt.matrix);
  }
  mount.add(collars,fasteners);
}

export function buildWardrobeStage({world,mesh}){
  const shell=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43});
  const plinth=mesh(moldedPodium(),shell,0,0,0);
  plinth.userData.ownedMaterial=true;
  addMintLoop(world,mesh);
  const shadowInk=new THREE.MeshBasicMaterial({color:'#4c2069',vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
  const softShadow=mesh(groundingShadow(),shadowInk,.16,-.777,-.21,3.75,3.04,1);
  softShadow.rotation.x=-Math.PI/2;
  softShadow.userData.ownedMaterial=true;
  const floor=mesh(new THREE.PlaneGeometry(80,80),new THREE.ShadowMaterial({opacity:.23}),0,-.783,0);
  floor.rotation.x=-Math.PI/2;floor.userData.ownedMaterial=true;
  const rim=new THREE.DirectionalLight('#bdedff',1.05);
  rim.position.set(4,5,-4);world.add(rim);
}

export function bindTurntable(canvas,controls,canRotate,turn){
  let pointer=null,lastX=0;
  canvas.addEventListener('pointerdown',event=>{
    if(!canRotate()||pointer!==null||event.button!==0)return;
    pointer=event.pointerId;
    lastX=event.clientX;
    canvas.setPointerCapture(pointer);
    canvas.classList.add('turning');
  });
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer)return;
    turn((event.clientX-lastX)*.012);
    lastX=event.clientX;
  });
  canvas.addEventListener('lostpointercapture',()=>{
    pointer=null;
    canvas.classList.remove('turning');
  });
  for(const button of controls.querySelectorAll('button')){
    button.addEventListener('click',()=>turn(Number(button.dataset.turn)*Math.PI/4));
  }
}
