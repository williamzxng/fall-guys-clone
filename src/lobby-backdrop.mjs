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

export function buildWardrobeStage({world,mesh,cylinder}){
  const shell=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43});
  const plinth=mesh(moldedPodium(),shell,0,0,0);
  plinth.userData.ownedMaterial=true;
  const stage=new THREE.Group();
  stage.rotation.y=.35;
  world.add(stage);
  // Twin sockets mount the marquee into the rear half of the turntable.
  const width=1.93,depth=-.89,spring=3.62;
  for(const side of [-1,1]){
    cylinder('#8062a8',side*width,-.055,depth,.29,.16,stage);
    cylinder('#ffc561',side*width,.07,depth,.265,.15,stage);
  }
  const archPoint=t=>{
    const arc=Math.PI*width,total=spring*2+arc,along=t*total;
    if(along<spring)return new THREE.Vector3(-width,along,depth);
    if(along>spring+arc)return new THREE.Vector3(width,total-along,depth);
    const a=(along-spring)/width;
    return new THREE.Vector3(-width*Math.cos(a),spring+width*Math.sin(a),depth);
  };
  class MarqueeCurve extends THREE.Curve {
    getPoint(t,target=new THREE.Vector3()){return target.copy(archPoint(t));}
  }
  const curve=new MarqueeCurve(), tube=new THREE.TubeGeometry(curve,80,.155,14,false);
  const arch=mesh(tube,'#29bbac',0,0,0,1,1,1,stage);
  arch.castShadow=false;
  const stripe=mesh(new THREE.TubeGeometry(curve,80,.045,8,false),'#b7ffdf',0,0,.134,1,1,1,stage);
  stripe.castShadow=false;
  const star=mesh(plushStar(.32,.11),'#ffce59',0,spring+width,depth+.175,1,1,1,stage);
  star.rotation.z=-.12;star.castShadow=false;
  const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),
    new THREE.MeshStandardMaterial({color:'#fff4cc',roughness:.29,emissive:'#ffc76a',emissiveIntensity:.17}),12);
  const pose=new THREE.Object3D();
  let idx=0;
  for(let i=0;i<13;i++){
    if(i===6)continue;
    pose.position.copy(archPoint(.075+i*.85/12));
    pose.position.z+=.163;
    pose.scale.set(.069,.069,.049);pose.updateMatrix();
    bulbs.setMatrixAt(idx++,pose.matrix);
  }
  bulbs.userData.ownedMaterial=true;
  stage.add(bulbs);
  const shadowInk=new THREE.MeshBasicMaterial({color:'#4c2069',vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
  const softShadow=mesh(groundingShadow(),shadowInk,.16,-.777,-.21,3.75,3.04,1);
  softShadow.rotation.x=-Math.PI/2;
  softShadow.userData.ownedMaterial=true;
  const floor=mesh(new THREE.PlaneGeometry(80,80),new THREE.ShadowMaterial({opacity:.23}),0,-.783,0);
  floor.rotation.x=-Math.PI/2;floor.userData.ownedMaterial=true;
  const rim=new THREE.DirectionalLight('#bdedff',1.05);
  rim.position.set(4,5,-4);stage.add(rim);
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
