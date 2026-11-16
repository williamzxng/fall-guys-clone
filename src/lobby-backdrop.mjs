import * as THREE from './vendor/three.module.js';

let backdrop;
// A graphic studio backdrop, kept separate from the sunlit courses.
export function lobbyBackdrop(){
 if(backdrop)return backdrop;
 const canvas=document.createElement('canvas');canvas.width=4096;canvas.height=2304;
 const c=canvas.getContext('2d');c.scale(2,2);const base=c.createLinearGradient(0,0,1700,1152);
 base.addColorStop(0,'#aa7bea');base.addColorStop(.48,'#8460f2');base.addColorStop(1,'#6745d8');
 c.fillStyle=base;c.fillRect(0,0,2048,1152);
 const glow=c.createRadialGradient(120,0,10,120,0,1120);glow.addColorStop(0,'#ffdec4bb');glow.addColorStop(.4,'#ffc6ec44');glow.addColorStop(1,'#edb9ff00');c.fillStyle=glow;c.fillRect(0,0,2048,1152);
 c.fillStyle='#e0c7ff24';c.beginPath();c.moveTo(-100,900);c.bezierCurveTo(680,840,680,330,2140,-70);c.lineTo(2140,50);c.bezierCurveTo(770,450,800,960,-100,1060);c.closePath();c.fill();
 c.fillStyle='#d5b5ff2e';c.beginPath();c.moveTo(-100,1210);c.bezierCurveTo(520,970,1060,980,2150,700);c.lineTo(2150,810);c.bezierCurveTo(1190,1080,820,1090,400,1260);c.closePath();c.fill();
 c.fillStyle='#b998ff27';c.beginPath();c.moveTo(900,-100);c.bezierCurveTo(760,300,1390,310,2140,180);c.lineTo(2140,240);c.bezierCurveTo(1220,420,610,320,690,-100);c.closePath();c.fill();
 backdrop=new THREE.CanvasTexture(canvas);backdrop.colorSpace=THREE.SRGBColorSpace;return backdrop;
}
