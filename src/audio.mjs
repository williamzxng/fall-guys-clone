const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(n)?n:a));
const note=n=>440*2**((n-69)/12);

const SCORE_URL=new URL('./audio-assets/pinball-relay.mp3',import.meta.url);
const SCORE_DURATION=51.2;
// These six recordings sound only when a runner qualifies.
const FANFARE={
 brass:[['trumpet-c3',60.031],['trumpet-g3',67.132],['trumpet-d4',74.058]],
 strings:[['strings-a2',56.95],['strings-a3',69.017],['strings-c4',72.12]]
};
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
  this.samples=new Map();this.loadPromise=null;this.sampleStatus='idle';this.score=null;this.loop=null;this.offset=0;this.media=null;this.mediaBlocked=false;this.timer=null;this.recent=new Map();this.activeVoices=new Map();this.lastBotVoice=-10;this.lastCrowdFoley=-10;this.musicDipUntil=-10;
 }
 unlock(){
  try{
   if(!this.ctx){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Context){this.useMedia();this.mediaBlocked=false;this.monitor();return;}
    this.ctx=new Context();const c=this.ctx;
    this.output=c.createGain();this.output.gain.value=.78;
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-10;limiter.knee.value=6;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.12;
    const ceiling=c.createWaveShaper();ceiling.curve=peakCeiling();ceiling.oversample='2x';
    this.output.connect(limiter);limiter.connect(ceiling);ceiling.connect(c.destination);
    this.musicBus=c.createGain();this.effectsBus=c.createGain();this.voiceBus=c.createGain();
    this.musicBus.gain.value=0;this.effectsBus.gain.value=.8;this.voiceBus.gain.value=.83;
    for(const bus of [this.musicBus,this.effectsBus,this.voiceBus])bus.connect(this.output);
    this.noiseBuffer=c.createBuffer(1,c.sampleRate,c.sampleRate);const data=this.noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   }
   this.ctx.resume()?.catch(()=>{});
   this.mediaBlocked=false;
   if(!this.fanfareLoad)this.fanfareLoad=this.loadSamples();
   this.monitor();
  }catch{}
 }
 monitor(){
  this.schedule();
  if(!this.timer)this.timer=setInterval(()=>this.schedule(),140);
 }
 useMedia(){
  if(this.media||typeof Audio==='undefined')return;
  this.media=new Audio(SCORE_URL.href);
  this.media.loop=true;
  this.media.preload='auto';
  this.sampleStatus='fallback';
 }
 async loadScore(){
  this.sampleStatus='loading';
  try{
   const response=await fetch(SCORE_URL);
   if(!response.ok)throw new Error('Soundtrack unavailable');
   this.score=await this.ctx.decodeAudioData(await response.arrayBuffer());
   this.sampleStatus='ready';
  }catch{this.useMedia();}
  this.schedule();
 }
 updateMix(){
  if(!this.ctx)return;const t=this.ctx.currentTime,hidden=typeof document!=='undefined'&&document.hidden;
  const level=this.music&&!this.suspended&&!hidden?clamp(this.volume,0,1)*.86*clamp(this.duck,0,1)*(t<this.musicDipUntil?.66:1):0;
  // Keep the menu mix gentle, and open up the race mix for impacts and voices.
  const musicLevel=level*(this.energy<.6?.55:.78);
  if(this.lastMusic!==musicLevel){this.musicBus.gain.setTargetAtTime(musicLevel,t,.045);this.lastMusic=musicLevel;}
  if(this.lastEffects!==this.enabled){this.effectsBus.gain.setTargetAtTime(this.enabled?.8:0,t,.02);this.lastEffects=this.enabled;}
  if(this.lastVoices!==this.voices){this.voiceBus.gain.setTargetAtTime(this.voices?.83:0,t,.02);this.lastVoices=this.voices;}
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
  const entries=Object.values(FANFARE).flat();
  await Promise.allSettled(entries.map(async([file])=>{
   const response=await fetch(new URL(`./audio-assets/${file}.wav`,import.meta.url));if(!response.ok)throw new Error(`Audio asset ${response.status}`);
   const buffer=await this.ctx.decodeAudioData(await response.arrayBuffer());this.samples.set(file,buffer);
  }));
 }
 sample(family,midi,t,duration,volume,pan=0,bus=this.musicBus){
  if(!(volume>0)||!this.ctx)return false;
  const available=(FANFARE[family]??[]).filter(([file])=>this.samples.has(file));if(!available.length)return false;
  const [file,root]=available.reduce((a,b)=>Math.abs(a[1]-midi)<=Math.abs(b[1]-midi)?a:b),c=this.ctx,buffer=this.samples.get(file);
  t=this.time(t);const source=c.createBufferSource(),gain=c.createGain(),panner=c.createStereoPanner(),filter=c.createBiquadFilter();
  const rate=2**((midi-root)/12),release=.16;
  const length=Math.min(buffer.duration/rate,Math.max(duration,.14)+release),hold=Math.max(.012,length-release);
  source.buffer=buffer;source.playbackRate.value=rate;filter.type='lowpass';filter.frequency.value=11000;filter.Q.value=.45;
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume,t+.004);gain.gain.setValueAtTime(volume,t+hold);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  panner.pan.value=pan;source.connect(filter);filter.connect(gain);gain.connect(panner);panner.connect(bus);
  source.start(t);source.stop(t+length+.015);this.clean(source,[source,filter,gain,panner]);return true;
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
 schedule(){
  const hidden=typeof document!=='undefined'&&document.hidden;
  const active=this.music&&this.volume>0&&!this.suspended&&!hidden;
  this.updateMix();
  if(this.media){
   this.media.volume=clamp(this.volume,0,1)*.58*clamp(this.duck,0,1)*(this.energy<.6?.55:.78);
   if(active&&this.media.paused&&!this.mediaBlocked&&!this.mediaPending){
    this.mediaPending=true;
    Promise.resolve(this.media.play()).catch(()=>{this.mediaBlocked=true;}).finally(()=>{this.mediaPending=false;});
   }
   if(!active&&!this.media.paused)this.media.pause();
   return;
  }
  if(!this.ctx)return;
  if(active&&!this.loadPromise)this.loadPromise=this.loadScore();
  if(!this.score)return;
  const now=this.ctx.currentTime;
  const duration=Math.min(SCORE_DURATION,this.score.duration);
  if(active&&!this.loop){
   const source=this.ctx.createBufferSource(),fade=this.ctx.createGain();
   source.buffer=this.score;source.loop=true;source.loopEnd=duration;
   fade.gain.setValueAtTime(0,now);fade.gain.linearRampToValueAtTime(1,now+.04);
   source.connect(fade);fade.connect(this.musicBus);
   source.start(now,this.offset);
   this.loop={source,fade,at:now};
  }else if(!active&&this.loop){
   const {source,fade,at}=this.loop;
   this.loop=null;
   this.offset=(this.offset+now-at)%duration;
   fade.gain.cancelScheduledValues(now);fade.gain.setTargetAtTime(0,now,.012);
   source.stop(now+.06);this.clean(source,[source,fade]);
  }
 }
}
