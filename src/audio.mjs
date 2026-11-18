// Original party score using CC0 recorded instruments; bean voices remain synthesized.
// Sample provenance and the public-domain dedication are in audio-assets/CREDITS.md.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(n)?n:a));
const note=n=>440*2**((n-69)/12);

const SAMPLE_BANK={
 marimba:[['marimba-f3',64.992],['marimba-c4',72.042],['marimba-g4',78.977],['marimba-c6',96.005]],
 brass:[['trumpet-c3',60.031],['trumpet-g3',67.132],['trumpet-d4',74.058]],
 bass:[['bass-c1',35.785],['bass-cs2',49.025]],
 strings:[['strings-a2',56.95],['strings-a3',69.017],['strings-c4',72.12]],harp:[['harp-d4',61.874],['harp-c5',71.881]],
 kick:[['kick',60]],snare:[['snare',60]],rim:[['rim',60]],shaker:[['shaker',60]],bongo:[['bongo',60]],
};
// "Roundabout Rag": two eight-bar strains in F, with a descending horn reply.
const HARMONY = [
  [41,4,7,9], [38,3,7,10], [43,3,7,10], [36,4,7,10],
  [41,4,7,9], [45,4,7,10], [38,3,7,10], [36,4,7,10],
  [46,4,7,9], [47,3,6,9], [41,4,7,9], [38,4,7,10],
  [43,3,7,10], [36,4,7,10], [41,4,7,9], [36,4,7,10]
];
const MELODY = [
  [[0,72,2],[3,77,2],[6,81,3],[11,79,1],[12,77,3]],
  [[1,74,2],[4,77,3],[10,81,2],[14,79,2]],
  [[0,79,3],[5,82,2],[8,81,2],[12,77,3]],
  [[0,76,3],[6,72,2],[10,74,2],[14,76,1]],
  [[0,77,2],[3,81,2],[6,84,4],[12,81,2]],
  [[0,85,3],[5,83,2],[9,81,2],[12,79,3]],
  [[1,77,3],[6,74,4],[12,72,2]],
  [[0,76,3],[5,79,2],[9,76,3],[14,77,1]],
  [[0,77,5],[7,74,2],[10,70,3]],
  [[0,74,3],[6,77,2],[10,80,4]],
  [[0,81,4],[6,79,2],[10,77,3]],
  [[0,78,3],[6,74,2],[10,72,4]],
  [[0,70,3],[4,74,2],[8,77,5]],
  [[0,76,4],[6,72,2],[9,79,3],[14,76,2]],
  [[0,77,6],[8,81,2],[12,77,3]],
  [[2,72,2],[6,74,2],[10,76,2],[14,79,2]]
];
const FOOTING = new Set(['land','bounce','bonk','bodyBump','doorThud']);
const CROWD_FOLEY = new Set([...FOOTING,'jump','launch','dive','respawn','doorBreak','blockGrab','blockDrop','chatter']);

function peakCeiling() {
  const curve = new Float32Array(4097);
  for(let i=0;i<curve.length;i++){
    const x = 2*i/(curve.length-1)-1;
    const excess = Math.max(0,Math.abs(x)-.59);
    const level = Math.min(.59,Math.abs(x))+.26*Math.tanh(excess/.26);
    curve[i] = Math.sign(x)*level;
  }
  return curve;
}

const VOICES={
 jump:{duration:.27,pitch:[.9,1.38,1.15],priority:2},
 bonk:{duration:.29,pitch:[1.1,.78,.92],priority:3},
 bounce:{duration:.38,pitch:[.85,1.6,1.1],priority:3,syllables:2},
 land:{duration:.18,pitch:[1,.86,.94],priority:1},
 dive:{duration:.32,pitch:[1.2,1.04,.82],priority:2},
 launch:{duration:.5,pitch:[.95,1.85,1.4],priority:3,syllables:2},
 respawn:{duration:.42,pitch:[.88,1.35,1.08],priority:2,syllables:2},
 chatter:{duration:.17,pitch:[1,1.16,1.05],priority:0},
 qualified:{duration:.54,pitch:[1.1,1.55,1.25],priority:3,syllables:3},
 win:{duration:.68,pitch:[1.12,1.65,1.35],priority:3,syllables:3},
 eliminated:{duration:.48,pitch:[1.25,.92,.82],priority:3},
};

export class PartyAudio{
 constructor(){
  this.ctx=null;this.enabled=true;this.voices=true;this.music=true;this.volume=.35;this.duck=1;this.energy=1;this.suspended=false;
  this.samples=new Map();this.loadPromise=null;this.sampleStatus='idle';this.loadedSampleCount=0;this.step=0;this.nextBeat=0;this.timer=null;this.recent=new Map();this.activeVoices=new Map();this.lastBotVoice=-10;this.lastCrowdFoley=-10;this.musicDipUntil=-10;
 }
 unlock(){
  try{
   if(!this.ctx){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)return;
    this.ctx=new Context();const c=this.ctx;
    this.output=c.createGain();this.output.gain.value=.78;
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=6;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.12;
    const ceiling=c.createWaveShaper();ceiling.curve=peakCeiling();ceiling.oversample='2x';
    this.output.connect(limiter);limiter.connect(ceiling);ceiling.connect(c.destination);
    this.musicBus=c.createGain();this.effectsBus=c.createGain();this.voiceBus=c.createGain();
    this.musicBus.gain.value=0;this.effectsBus.gain.value=.8;this.voiceBus.gain.value=.83;
    for(const bus of [this.musicBus,this.effectsBus,this.voiceBus])bus.connect(this.output);
    // A small filtered echo adds space without washing out gameplay voices.
    this.echo=c.createDelay(.6);this.echo.delayTime.value=.145;const feedback=c.createGain(),filter=c.createBiquadFilter(),wet=c.createGain();
    feedback.gain.value=.1;filter.type='lowpass';filter.frequency.value=2400;wet.gain.value=.11;
    this.echo.connect(filter);filter.connect(feedback);feedback.connect(this.echo);filter.connect(wet);wet.connect(this.musicBus);
    this.noiseBuffer=c.createBuffer(1,c.sampleRate,c.sampleRate);const data=this.noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   }
   if(!this.reverb){
    const c=this.ctx,ir=c.createBuffer(2,Math.floor(c.sampleRate*.95),c.sampleRate),convolver=c.createConvolver(),wet=c.createGain(),filter=c.createBiquadFilter();
    for(let channel=0;channel<2;channel++){const data=ir.getChannelData(channel);for(let i=0;i<data.length;i++){const age=i/c.sampleRate;data[i]=age<.014?0:(Math.random()*2-1)*Math.exp(-age*7.2)*.3;}}
    convolver.buffer=ir;filter.type='lowpass';filter.frequency.value=5400;wet.gain.value=.19;convolver.connect(filter);filter.connect(wet);wet.connect(this.musicBus);this.reverb=convolver;
   }
   this.ctx.resume()?.catch(()=>{});if(!this.loadPromise)this.loadPromise=this.loadSamples();this.updateMix();if(!this.timer)this.timer=setInterval(()=>this.schedule(),25);
  }catch{}
 }
 updateMix(){
  if(!this.ctx)return;const t=this.ctx.currentTime,hidden=typeof document!=='undefined'&&document.hidden;
  const level=this.music&&!this.suspended&&!hidden?clamp(this.volume,0,1)*.86*clamp(this.duck,0,1)*(t<this.musicDipUntil?.66:1):0;
  this.musicBus.gain.setTargetAtTime(level,t,.04);this.effectsBus.gain.setTargetAtTime(this.enabled?.8:0,t,.02);this.voiceBus.gain.setTargetAtTime(this.voices?.83:0,t,.02);
 }
 time(when){return Math.max(this.ctx.currentTime+.002,Number.isFinite(when)?when:this.ctx.currentTime+.002);}
 clean(source,nodes){source.onended=()=>{for(const node of nodes)node.disconnect();};}
 tone(freq,end,duration,volume=.08,type='sine',when=null,bus=this.effectsBus){
  if(!this.ctx||!(volume>0)||!(duration>0))return;const t=this.time(when),o=this.ctx.createOscillator(),g=this.ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(Math.max(20,freq),t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0001,volume),t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g);g.connect(bus);o.start(t);o.stop(t+duration+.015);this.clean(o,[o,g]);
 }
 noise(duration,volume,when=null,high=1800,bus=this.effectsBus,kind='highpass'){
  if(!this.ctx||!(volume>0)||!(duration>0))return;const t=this.time(when),s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();
  s.buffer=this.noiseBuffer;f.type=kind;f.frequency.value=high;f.Q.value=.6;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  s.connect(f);f.connect(g);g.connect(bus);s.start(t,Math.random()*.2);s.stop(t+duration+.01);this.clean(s,[s,f,g]);
 }
 async loadSamples(){
  this.sampleStatus='loading';const entries=Object.values(SAMPLE_BANK).flat();
  const results=await Promise.allSettled(entries.map(async([file])=>{
   const response=await fetch(new URL(`./audio-assets/${file}.wav`,import.meta.url));if(!response.ok)throw new Error(`Audio asset ${response.status}`);
   const buffer=await this.ctx.decodeAudioData(await response.arrayBuffer());this.samples.set(file,buffer);this.loadedSampleCount=this.samples.size;
  }));
  this.sampleStatus=results.every(r=>r.status==='fulfilled')?'ready':this.samples.size?'partial':'fallback';
 }
 sample(family,midi,t,duration,volume,pan=0,bus=this.musicBus){
  if(!(volume>0)||!this.ctx)return false;
  const available=(SAMPLE_BANK[family]??[]).filter(([file])=>this.samples.has(file));if(!available.length)return false;
  const [file,root]=available.reduce((a,b)=>Math.abs(a[1]-midi)<=Math.abs(b[1]-midi)?a:b),c=this.ctx,buffer=this.samples.get(file);
  t=this.time(t);const source=c.createBufferSource(),gain=c.createGain(),panner=c.createStereoPanner(),filter=c.createBiquadFilter();
  const drum=['kick','snare','rim','shaker','bongo'].includes(family),rate=2**((midi-root)/12),release=family==='harp'?.52:family==='marimba'?.3:drum?.09:.16;
  const length=Math.min(buffer.duration/rate,Math.max(duration,drum?.04:.14)+release),hold=Math.max(.012,length-release);
  source.buffer=buffer;source.playbackRate.value=rate;filter.type=family==='shaker'?'highpass':'lowpass';filter.frequency.value=family==='bass'?2400:family==='kick'?1600:family==='shaker'?1800:11000;filter.Q.value=.45;
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume,t+.004);gain.gain.setValueAtTime(volume,t+hold);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  panner.pan.value=pan;source.connect(filter);filter.connect(gain);gain.connect(panner);panner.connect(bus);
  if(bus===this.musicBus&&!['bass','kick','shaker'].includes(family))panner.connect(this.reverb);
  source.start(t);source.stop(t+length+.015);this.clean(source,[source,filter,gain,panner]);return true;
 }
 instrument(midi,t,duration,volume,patch='marimba',pan=0){
  const family={lead:'brass',pluck:'marimba',chord:'strings'}[patch]??patch;
  if(this.sample(family,midi,t,duration,volume,pan)||!(volume>0))return;
  // A soft, layered electric-piano fallback lasts only until recordings decode.
  // It also keeps the composition playable if a device cannot fetch a sample.
  t=this.time(t);const f=note(midi),gain=this.ctx.createGain(),panner=this.ctx.createStereoPanner(),nodes=[gain,panner],sources=[];
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume*.4,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+duration+.2);
  panner.pan.value=pan;gain.connect(panner);panner.connect(this.musicBus);panner.connect(this.reverb);
  for(const [ratio,weight] of [[1,1],[2,.25],[3,.1]]){const osc=this.ctx.createOscillator(),part=this.ctx.createGain();osc.type='sine';osc.frequency.value=f*ratio;part.gain.value=weight;osc.connect(part);part.connect(gain);osc.start(t);osc.stop(t+duration+.22);sources.push(osc);nodes.push(osc,part);}
  this.clean(sources[0],nodes);
 }
 drum(kind,t,volume=1,pitch=60){
  const duration={kick:.24,snare:.16,rim:.12,shaker:.08,bongo:.2}[kind]??.12;
  if(this.sample(kind,pitch,t,duration,volume,kind==='shaker'?.38:kind==='bongo'?-.3:0))return;
  if(kind==='kick')this.tone(130,45,.17,volume*.45,'sine',t,this.musicBus);
  else if(kind==='bongo')this.tone(240,145,.13,volume*.28,'sine',t,this.musicBus);
  else this.noise(duration,volume*.22,t,kind==='shaker'?6000:1500,this.musicBus);
 }
 voice(type,id,volume){
  const spec=VOICES[type];if(!spec||!this.ctx||!this.voices||!(volume>0))return;
  const c=this.ctx,t=this.time(),player=id===0,key=`voice:${id}:${type}`,last=this.recent.get(key)??-10;
  const gate=type==='chatter'?2.4:type==='land'?.18:.075;
  if(t-last<gate)return;
  // Idle chatter never consumes a jump/impact cooldown. Player reactions take priority.
  if(type==='chatter'&&t-(this.recent.get(`reaction:${id}`)??-10)<.7)return;
  if(!player&&(t-this.lastBotVoice<.18||this.activeVoices.size>=4))return;
  const previous=this.activeVoices.get(id);if(previous&&previous.until>t){
   if(spec.priority<=previous.priority)return;
   // The release gate has no pending automation. Retriggering cannot snap
   // an in-progress exponential voice envelope back to its initial value.
   previous.release.gain.setTargetAtTime(.0001,t,.018);
  }
  this.recent.set(key,t);if(spec.priority>0)this.recent.set(`reaction:${id}`,t);if(!player)this.lastBotVoice=t;
  if(player&&spec.priority>0){this.musicDipUntil=t+spec.duration+.08;this.updateMix();}
  // Smooth whistle-like voices: a rounded fundamental, a quiet harmonic, and
  // a little breath-shaped vibrato. No buzzy waveforms or crushed samples.
  const base=510+((id*31+47)%125),duration=spec.duration,osc=c.createOscillator(),harmonic=c.createOscillator(),harmonicGain=c.createGain(),filter=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner();
  const vibrato=c.createOscillator(),vibratoDepth=c.createGain(),nodes=[osc,harmonic,harmonicGain,filter,gain,pan,vibrato,vibratoDepth];
  osc.type=harmonic.type=vibrato.type='sine';harmonicGain.gain.value=.08;filter.type='lowpass';filter.frequency.value=3400;filter.Q.value=.35;
  for(const [o,multiple] of [[osc,1],[harmonic,2]]){
   o.frequency.setValueAtTime(base*multiple*spec.pitch[0],t);
   o.frequency.exponentialRampToValueAtTime(base*multiple*spec.pitch[1],t+duration*.43);
   o.frequency.exponentialRampToValueAtTime(base*multiple*spec.pitch[2],t+duration);
   vibratoDepth.connect(o.detune);
  }
  vibrato.frequency.value=6.5+(id%5)*.27;vibratoDepth.gain.setValueAtTime(0,t);vibratoDepth.gain.linearRampToValueAtTime(9,t+Math.min(.09,duration*.35));vibratoDepth.gain.linearRampToValueAtTime(3,t+duration);
  vibrato.connect(vibratoDepth);osc.connect(filter);harmonic.connect(harmonicGain);harmonicGain.connect(filter);filter.connect(gain);
  const peak=clamp(volume,0,1)*.24*(type==='chatter'?.45:type==='land'?.7:1),syllables=spec.syllables??1;
  gain.gain.setValueAtTime(.0001,t);
  for(let s=0;s<syllables;s++){const at=t+s*duration/syllables,len=duration/syllables;gain.gain.exponentialRampToValueAtTime(Math.max(.0001,peak*(s===0?1:.78)),at+Math.min(.025,len*.22));gain.gain.exponentialRampToValueAtTime(.0001,at+len*.97);}
  pan.pan.value=player?0:((id%9)-4)/6;const release=c.createGain();nodes.push(release);gain.connect(release);release.connect(pan);pan.connect(this.voiceBus);
  const record={release,until:t+duration,priority:spec.priority};this.activeVoices.set(id,record);
  for(const source of [osc,harmonic,vibrato]){source.start(t);source.stop(t+duration+.025);}
  osc.onended=()=>{nodes.forEach(n=>n.disconnect());if(this.activeVoices.get(id)===record)this.activeVoices.delete(id);};
 }
 play(type,volume=1,id=0){
  if(!this.ctx)return;volume=clamp(volume,0,1);if(volume<=0)return;
  const t=this.time();
  const group=FOOTING.has(type)?'contact':type;
  const key='effect:'+id+':'+group;
  const gate=group==='contact'?.115:type==='step'?.145:.04;
  if(t-(this.recent.get(key)??-10)<gate)return;
  if(id!==0&&CROWD_FOLEY.has(type)){
    if(volume<.065||t-this.lastCrowdFoley<.055)return;
    this.lastCrowdFoley=t;
  }
  this.recent.set(key,t);
  this.voice(type,id,volume);
  if(!this.enabled||type==='chatter')return;
  const v=.09*volume;
  if(type==='bodyBump'){this.tone(125,63,.13,v*.5,'sine');this.noise(.065,v*.12,null,900,this.effectsBus,'lowpass');return;}
  if(type==='doorThud'){this.tone(170,70,.19,v*.75,'sine');this.noise(.08,v*.28,null,850);return;}
  if(type==='doorBreak'){this.noise(.19,v*.65,null,1400);this.tone(210,80,.17,v*.7,'triangle');this.tone(630,390,.075,v*.3,'sine',t+.035);return;}
  if(type==='blockGrab'){this.noise(.1,v*.25,null,750);this.tone(220,270,.1,v*.3,'sine');return;}
  if(type==='blockDrop'){this.tone(150,55,.2,v*.85,'sine');this.noise(.065,v*.3,null,900);return;}
  if(type==='mantle'){this.tone(310,570,.18,v*.3,'sine');this.noise(.08,v*.1,null,950);return;}
  if(type==='finishPop'){this.tone(560,840,.09,v*.45,'sine');this.tone(1100,680,.14,v*.2,'sine',t+.035);return;}
  if(type==='qualified'){
   [74,78,81,86].forEach((n,i)=>{const at=t+i*.12;if(!this.sample('brass',n,at,.24,v*.8,(i-1.5)*.1,this.effectsBus))this.tone(note(n),note(n),.25,v*.6,'sine',at);});
   [62,66,69].forEach(n=>this.sample('strings',n,t+.4,.55,v*.55,0,this.effectsBus));this.noise(.5,v*.3,t+.08,1900);this.musicDipUntil=t+.9;return;
  }
  if(type==='step'){this.tone(110+(id%5)*13,58,.065,v*.35,'triangle');return;}
  if(type==='land'){this.tone(150,52,.16,v*.85,'sine');this.noise(.095,v*.25,null,1250,this.effectsBus,'lowpass');return;}
  if(type==='jump'){this.tone(215,390,.14,v*.33,'sine');return;}
  if(type==='dive'){this.noise(.22,v*.55,null,1200);this.tone(520,125,.2,v*.55,'triangle');return;}
  if(type==='bonk'||type==='bounce'){this.tone(165,57,.19,v*.88,'sine');this.tone(380,150,.13,v*.5,'triangle');this.noise(.075,v*.14,null,1350,this.effectsBus,'lowpass');return;}
  if(type==='launch'){this.tone(150,1250,.38,v*.65,'triangle');this.noise(.14,v*.35,null,1100);return;}
  if(type==='crumble'){this.noise(.13,v*.6,null,1900);this.tone(180,90,.1,v*.25,'triangle');return;}
  if(['checkpoint','qualified','win','go'].includes(type)){
   const notes=type==='win'?[74,78,81,86,90]:type==='checkpoint'?[74,81]:[74,78,81,86];notes.forEach((n,i)=>this.tone(note(n),note(n),.24,v*.7,'triangle',t+i*.09));if(type==='win'||type==='qualified')this.noise(.6,v*.22,t+.2,2200);return;
  }
  const n={count:[740,740,.11],click:[640,880,.055],respawn:[320,190,.25],eliminated:[370,100,.4],grab:[200,295,.1]}[type];if(n)this.tone(...n,v*.65);
 }
 tempo(){return this.energy<.6?122:this.energy>1?148:136;}
 schedule(){
  if(!this.ctx)return;this.updateMix();const now=this.ctx.currentTime,hidden=typeof document!=='undefined'&&document.hidden;
  if(!this.music||this.suspended||hidden||this.ctx.state==='suspended'){this.nextBeat=now+.035;return;}
  if(this.nextBeat<now-.1)this.nextBeat=now+.035;
  // Keep a short scheduling horizon so scene changes and volume controls feel immediate.
  let scheduled=0;while(this.nextBeat<now+.16&&scheduled++<8){this.beat(this.step++,this.nextBeat);this.nextBeat+=60/this.tempo()/4;}
 }
 beat(step,time){
  const s=step%16, bar=Math.floor(step/16)%16;
  const beat=60/this.tempo(), unit=beat/4;
  const timeSwing=time+(s%4===2?unit*.16:0);
  const lobby=this.energy<.6, secondStrain=bar>=8;
  const [root,third,fifth,seventh]=HARMONY[bar];
  const accent=lobby?.75:1;
  const horn=secondStrain&&!lobby;

  if(s===0||s===8||(!lobby&&s===11&&bar%2===1))this.drum('kick',timeSwing,.52*accent);
  if(s===4||s===12)this.drum(lobby?'rim':'snare',timeSwing,.31*accent);
  if(s%4===2||(!lobby&&s%4===0))this.drum('shaker',timeSwing,s%4===2?.17:.095,61);
  if(!lobby&&[3,10].includes(s))this.drum('bongo',timeSwing,.18,s===3?62:56);
  if(bar%4===3&&[13,15].includes(s))this.drum('bongo',timeSwing,.25,s===13?63:58);

  const bassNotes={0:root,6:root+7,8:root+12,14:HARMONY[(bar+1)%16][0]-1};
  if(s in bassNotes)this.instrument(bassNotes[s],timeSwing,unit*(s%8===0?4:1.5),.48,'bass',-.07);
  if(s===2||s===10||(!lobby&&s===7&&bar%2===0)){
    [third,fifth,seventh].forEach((interval,i)=>{
      this.instrument(root+12+interval,timeSwing+i*.012,unit*2.6,.14,'strings',-.28+i*.21);
    });
  }
  for(const [at,pitch,length] of MELODY[bar]){
    if(at!==s)continue;
    this.instrument(pitch-(horn?12:0),timeSwing,length*unit*.89,horn?.31:.49,horn?'brass':'marimba',-.13);
  }
  // An answering instrumental phrase occupies the empty end of each line.
  if(bar%4===2&&[13,15].includes(s))this.instrument(root+24+(s===13?third:fifth),timeSwing,unit*1.8,.25,horn?'marimba':'brass',.29);
  if((secondStrain||lobby)&&[0,6,12].includes(s)){
    const interval=s===0?third:s===6?fifth:seventh;
    this.instrument(root+24+interval,timeSwing,beat*.77,.17,'harp',.33);
  }
  if(this.energy>1&&bar%4===3&&s>=12){
    this.instrument(root+24+[0,third,fifth,seventh][s-12],timeSwing,unit*1.2,.22,'marimba',.21);
  }
 }
}
