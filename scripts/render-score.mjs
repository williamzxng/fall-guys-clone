// Offline arrangement and stereo mix for Bean Bash. Run from project root:
// node scripts/render-score.mjs <output.wav>
import {readFileSync,writeFileSync} from 'node:fs';
const destination=process.argv[2];
if(!destination)throw new Error('Supply a destination WAV path.');
const rate=44100,beat=.4,step=beat/4,bars=32,total=Math.round(rate*bars*beat*4),tau=Math.PI*2;
const left=new Float32Array(total),right=new Float32Array(total),samples=new Map();
const Hz=midi=>440*2**((midi-69)/12);
function wave(file){
 if(samples.has(file))return samples.get(file);
 const bytes=readFileSync(new URL('../src/audio-assets/'+file+'.wav',import.meta.url));
 let pos=12,data;
 while(pos<bytes.length-8){
  const tag=bytes.toString('ascii',pos,pos+4),len=bytes.readUInt32LE(pos+4);
  if(tag==='data'){data=bytes.subarray(pos+8,pos+8+len);break;}
  pos+=8+len+(len%2);
 }
 const pcm=Float32Array.from({length:data.length/2},(_,i)=>data.readInt16LE(i*2)/32768);
 samples.set(file,pcm);return pcm;
}
function mix(at,duration,volume,pan,make){
 const onset=Math.round(at*rate),n=Math.ceil(duration*rate);
 const l=Math.sqrt((1-pan)*.5)*volume,r=Math.sqrt((1+pan)*.5)*volume;
 for(let i=0;i<n;i++){const pos=(onset+i+total)%total,y=make(i/rate,i);
  left[pos]+=l*y;right[pos]+=r*y;}
}
function recorded(file,at,rateMul,gate,vol,pan){
 const pcm=wave(file),len=Math.min(gate,pcm.length/rate/rateMul-.001);
 mix(at,len,vol,pan,(t,i)=>{
  const pos=i*rateMul,j=Math.floor(pos),v=pcm[j]+(pcm[j+1]-pcm[j])*(pos-j);
  return v*Math.min(1,t/.002,(len-t)/Math.min(len*.3,.11));
 });
}
let seed=710431;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function kick(at,v){
 mix(at,.28,v,0,t=>Math.sin(tau*(44*t+1.75*(1-Math.exp(-47*t))))*Math.exp(-18*t)*Math.min(1,t/.002));
 recorded('kick',at,1.18,.18,v*.43,0);
}
function snare(at,v){recorded('snare',at,1.12,.21,v,.06);recorded('rim',at+.011,.86,.10,v*.49,-.23);}
function crash(at,v){
 let low=0;mix(at,.80,v,.29,t=>{const n=rand()*2-1;low+=(n-low)*.49;return(n-low)*Math.exp(-6*t)*Math.min(1,t/.012);});
}
function bass(at,midi,length,v){
 const f=Hz(midi);
 mix(at,length+.05,v,-.025,t=>{
  const p=tau*f*t,edge=Math.exp(-t*10),amp=Math.min(1,t/.008)*Math.exp(-t*2.8)*Math.max(0,Math.min(1,(length+.05-t)/.05));
  return amp*(.73*Math.sin(p)+.32*Math.sin(2*p)+edge*(.21*Math.sin(3*p)+.12*Math.sin(4*p)+.08*Math.sin(6*p)));
 });
}
function keys(at,midi,length,v,pan){
 const f=Hz(midi);
 mix(at,length+.11,v,pan,t=>{
  const p=tau*f*t;
  return Math.min(1,t/.003)*Math.exp(-7*t)*Math.min(1,(length+.11-t)/.11)*
   (.72*Math.sin(p+.72*Math.exp(-10*t)*Math.sin(2*p))+.28*Math.sin(p*1.003+1.2*Math.sin(p*.5)*Math.exp(-19*t)));
 });
}
function lead(at,midi,length,v,pan,warm=false){
 const f=Hz(midi),release=.075;
 mix(at,length+release,v,pan,t=>{
  const p=tau*f*t-.24*(1-Math.exp(-35*t))+.034*Math.sin(tau*5.7*t)*Math.min(1,t*6);
  const env=Math.min(1,t/.018)*Math.min(1,(length+release-t)/release)*(.80+.20*Math.exp(-8*t));
  return env*(.56*Math.sin(p+.21*Math.sin(2*p))+.25*Math.sin(2*p+.18*Math.sin(p))+
    (warm?.08:.17)*Math.sin(3*p)+.08*Math.sin(p*1.005+.35)+.06*Math.sin(4*p)*Math.exp(-5*t));
 });
}
const hornBank=[['trumpet-c3',60.031],['trumpet-g3',67.132],['trumpet-d4',74.058]];
function horn(at,midi,length,v,pan){
 const [file,root]=hornBank.reduce((a,b)=>Math.abs(a[1]-midi)<Math.abs(b[1]-midi)?a:b);
 recorded(file,at,2**((midi-root)/12),length+.07,v,pan);
}
function stack(at,chord,v,gate){
 chord.forEach((n,i)=>keys(at+i*.008,n,gate,v,[.48,-.56,.3][i]));
}
const chords={
 D:[38,[62,65,69]],G:[43,[59,62,67]],Bb:[34,[62,65,70]],C:[36,[60,64,67]],
 F:[41,[60,65,69]],A:[33,[61,64,69]],E:[40,[59,64,67]]
};
const changes=('D G Bb C D G Bb A F C G D Bb F E A D D G A Bb C D A D G Bb C F G Bb A').split(' ');
// Four distinct eight-bar strains. Each tuple gives a sixteenth, MIDI note and held sixteenths.
const theme=[
 [[0,74,2],[3,69,1],[6,72,2],[10,77,3],[15,76,1]],
 [[0,74,3],[5,71,2],[9,67,2],[12,69,2]],
 [[1,70,2],[4,74,1.5],[7,77,4],[13,74,2]],
 [[0,76,3],[5,72,2],[10,67,1],[12,72,2]],
 [[0,74,2],[3,69,1],[6,72,2],[10,77,2],[13,81,2]],
 [[0,79,4],[6,74,1.5],[9,71,2],[13,74,2]],
 [[0,77,3],[5,74,2],[8,70,2],[12,65,2]],
 [[1,69,2],[5,73,2],[9,76,3],[14,73,1]]];
const lift=[
 [[0,77,5],[7,81,3],[12,79,2]],[[0,76,4],[6,72,3],[12,74,2]],
 [[0,71,3],[4,74,3],[10,79,4]],[[0,77,2],[4,74,5],[12,69,2]],
 [[0,70,5],[8,74,2],[12,77,2]],[[0,81,4],[6,79,2],[10,77,3]],
 [[0,76,2],[4,71,4],[10,67,3]],[[0,69,3],[6,73,2],[10,76,2],[14,79,1]]];
const kicks=[[0,6,8,14],[0,3,8,10],[0,6,8,11],[0,7,10]];
for(let bar=0;bar<bars;bar++){
 const start=bar*16*step,[root,triad]=chords[changes[bar]],n=bar%8,part=Math.floor(bar/8),breakdown=bar>=16&&bar<20,hook=part===1||part===3;
 const at=s=>start+s*step+((s%2)?.008:0);
 if([0,8,20,24].includes(bar))crash(start,.19);
 for(const s of (breakdown?[0,10]:(hook&&bar%4!==3?[0,4,8,12]:kicks[bar%4])))kick(at(s),.67);
 for(const s of breakdown?[8]:[4,12])snare(at(s)+.008,.45);
 for(let s=0;s<16;s+=(breakdown?4:2))recorded('shaker',at(s)+.008,(s%4?1.08:1.25),s%4?.095:.06,s%4?.17:.095,s%4?.36:-.19);
 if(!breakdown){for(const s of [3,10,15])if(n%2||s===10)recorded('bongo',at(s),s%3?.95:1.23,.13,.14,-.38);}
 if(n===7||bar===19){
  for(const s of [11,13,14,15]){snare(at(s),.18+.03*(s-11));}
  for(const [s,pitch] of [[12,1.12],[14,.86],[15,.67]])recorded('bongo',at(s),pitch,.18,.29,-.3+(s-12)*.17);
 }
 const next=chords[changes[(bar+1)%bars]][0];
 const line=breakdown?[[0,root,5],[7,root+12,1.5],[10,root+7,3],[15,next-1,1]]:
 [[0,root,2.7],[3,root+12,1],[6,root+7,1.6],[8,root,2.4],[11,root+12,1.4],[14,next+(bar%2?-1:2),1.5]];
 for(const [s,p,l] of line)bass(at(s),p,l*step,.42);
 if(!breakdown)for(const s of (hook?[2,6,10,14]:[2,7,11]))stack(at(s),triad,.089,step*(hook?.8:1.2));
 if(part===1||part===3){
  for(const s of [0,8]){horn(at(s),triad[1],.23,.16,-.37);horn(at(s)+.014,triad[0],.22,.12,.32);}
 }
 if(breakdown){
  for(const [i,s] of [0,3,7,10,14].entries())keys(at(s),triad[(i+n)%3]+(i%2?12:0),.22,.29,.17);
  if(bar===18||bar===19){horn(at(5),triad[2],.28,.29,-.2);horn(at(11),triad[1],.31,.31,-.2);}
 }else{
  const phrase=part===1||bar>=28?lift[n]:theme[n];
  for(const [s,p,l] of phrase){
   let pitch=p;
   if(part===2)pitch=triad[(s+n)%3]+12;
   const t=at(s),len=l*step*.91;
   if(part===1){horn(t,pitch,len,.39,.05);lead(t+.004,pitch-12,len,.105,-.17,true);}
   else {lead(t,pitch,len,.248,-.08);if(part===3)horn(t+.014,pitch-12,len,.25,.19);}
   if(l>=3)lead(t+.3,pitch,len*.72,.045,.55,true);
  }
  if(n%2===1&&part!==1)for(const [i,s] of [6,10,13].entries())keys(at(s),triad[i]+12,.18,.11,.46);
 }
}
let peak=0,sum=0,maxJump=0;
// Subtle stereo room reflections wrap with the score rather than cutting off at the repeat.
const dryL=left.slice(),dryR=right.slice();
for(let i=0;i<total;i++){
 for(const [bus,other,src] of [[left,dryR,dryL],[right,dryL,dryR]]){
  const tail=other[(i+total-2081)%total]*.07+src[(i+total-3517)%total]*.052+other[(i+total-5923)%total]*.028;
  bus[i]=Math.tanh((src[i]+tail)*1.43);peak=Math.max(peak,Math.abs(bus[i]));
 }
}
const gain=.81/peak,bytes=Buffer.alloc(44+total*4);
bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);
bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*4,28);bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(total*4,40);
for(let i=0;i<total;i++){
 const l=left[i]*gain,r=right[i]*gain;sum+=l*l+r*r;bytes.writeInt16LE(Math.round(l*32767),44+i*4);bytes.writeInt16LE(Math.round(r*32767),46+i*4);
}
maxJump=Math.max(Math.abs(left[0]-left[total-1]),Math.abs(right[0]-right[total-1]))*gain;
writeFileSync(destination,bytes);
console.log({duration:total/rate,peak:.81,rms:Math.sqrt(sum/(total*2)),loopBoundaryDelta:maxJump});
