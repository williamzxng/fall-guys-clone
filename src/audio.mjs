// Original music and bean performances, synthesized locally. No recording samples.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(n)?n:a));
const note=n=>440*2**((n-69)/12);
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
  this.step=0;this.nextBeat=0;this.timer=null;this.recent=new Map();this.activeVoices=new Map();this.lastBotVoice=-10;this.musicDipUntil=-10;
 }
 unlock(){
  try{
   if(!this.ctx){
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context)return;
    this.ctx=new Context();const c=this.ctx;
    this.output=c.createGain();this.output.gain.value=.8;
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-13;limiter.knee.value=12;limiter.ratio.value=5;limiter.attack.value=.004;limiter.release.value=.16;
    this.output.connect(limiter);limiter.connect(c.destination);
    this.musicBus=c.createGain();this.effectsBus=c.createGain();this.voiceBus=c.createGain();
    this.musicBus.gain.value=0;this.effectsBus.gain.value=.8;this.voiceBus.gain.value=1;
    for(const bus of [this.musicBus,this.effectsBus,this.voiceBus])bus.connect(this.output);
    // A small filtered echo adds space without washing out gameplay voices.
    this.echo=c.createDelay(.6);this.echo.delayTime.value=.145;const feedback=c.createGain(),filter=c.createBiquadFilter(),wet=c.createGain();
    feedback.gain.value=.16;filter.type='lowpass';filter.frequency.value=2400;wet.gain.value=.11;
    this.echo.connect(filter);filter.connect(feedback);feedback.connect(this.echo);filter.connect(wet);wet.connect(this.musicBus);
    this.noiseBuffer=c.createBuffer(1,c.sampleRate,c.sampleRate);const data=this.noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   }
   this.ctx.resume()?.catch(()=>{});this.updateMix();if(!this.timer)this.timer=setInterval(()=>this.schedule(),25);
  }catch{}
 }
 updateMix(){
  if(!this.ctx)return;const t=this.ctx.currentTime,hidden=typeof document!=='undefined'&&document.hidden;
  const level=this.music&&!this.suspended&&!hidden?clamp(this.volume,0,1)*.7*clamp(this.duck,0,1)*(t<this.musicDipUntil?.66:1):0;
  this.musicBus.gain.setTargetAtTime(level,t,.04);this.effectsBus.gain.setTargetAtTime(this.enabled?.8:0,t,.02);this.voiceBus.gain.setTargetAtTime(this.voices?1:0,t,.02);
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
 instrument(midi,t,duration,volume,patch='lead',pan=0){
  if(!(volume>0))return;t=this.time(t);const c=this.ctx,f=note(midi),filter=c.createBiquadFilter(),env=c.createGain(),stereo=c.createStereoPanner();
  const bass=patch==='bass',pluck=patch==='pluck';filter.type='lowpass';filter.Q.value=bass?1.3:.6;
  filter.frequency.setValueAtTime(bass?2400:pluck?4200:3200,t);filter.frequency.exponentialRampToValueAtTime(bass?340:pluck?1200:1900,t+duration);
  env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(volume,t+.008);env.gain.exponentialRampToValueAtTime(volume*(pluck?.11:.55),t+duration*.5);env.gain.exponentialRampToValueAtTime(.0001,t+duration);
  stereo.pan.value=pan;filter.connect(env);env.connect(stereo);stereo.connect(this.musicBus);if(!bass)stereo.connect(this.echo);
  const oscillators=[];
  for(let i=0;i<2;i++){
   const o=c.createOscillator(),gain=c.createGain();o.type=i===0?'triangle':'sawtooth';o.frequency.setValueAtTime(f*(bass&&i===0?1.7:1),t);
   if(bass)o.frequency.exponentialRampToValueAtTime(f,t+.028);o.detune.value=bass?0:i===0?-5:5;gain.gain.value=i===0?.72:.18;
   o.connect(gain);gain.connect(filter);o.start(t);o.stop(t+duration+.025);oscillators.push(o,gain);
  }
  this.clean(oscillators[0],[...oscillators,filter,env,stereo]);
 }
 voice(type,id,volume){
  const spec=VOICES[type];if(!spec||!this.ctx||!this.voices||!(volume>0))return;
  const c=this.ctx,t=this.time(),player=id===0,key=`voice:${id}:${type}`,last=this.recent.get(key)??-10;
  const gate=type==='chatter'?2.4:type==='land'?.18:.075;
  if(t-last<gate)return;
  // Idle chatter never consumes a jump/impact cooldown. Player reactions take priority.
  if(type==='chatter'&&t-(this.recent.get(`reaction:${id}`)??-10)<.7)return;
  if(!player&&(t-this.lastBotVoice<.1||this.activeVoices.size>=7))return;
  const previous=this.activeVoices.get(id);if(previous&&previous.until>t){
   if(spec.priority<previous.priority&&spec.priority===0)return;
   if(previous.gain.gain.cancelAndHoldAtTime)previous.gain.gain.cancelAndHoldAtTime(t);else previous.gain.gain.cancelScheduledValues(t);
   previous.gain.gain.setTargetAtTime(.0001,t,.012);
  }
  this.recent.set(key,t);if(spec.priority>0)this.recent.set(`reaction:${id}`,t);if(!player)this.lastBotVoice=t;
  if(player&&spec.priority>0){this.musicDipUntil=t+spec.duration+.08;this.updateMix();}
  // Smooth whistle-like voices: a rounded fundamental, a quiet harmonic, and
  // a little breath-shaped vibrato. No buzzy waveforms or crushed samples.
  const base=570+((id*31+47)%180),duration=spec.duration,osc=c.createOscillator(),harmonic=c.createOscillator(),harmonicGain=c.createGain(),filter=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner();
  const vibrato=c.createOscillator(),vibratoDepth=c.createGain(),nodes=[osc,harmonic,harmonicGain,filter,gain,pan,vibrato,vibratoDepth];
  osc.type=harmonic.type=vibrato.type='sine';harmonicGain.gain.value=.12;filter.type='lowpass';filter.frequency.value=3400;filter.Q.value=.35;
  for(const [o,multiple] of [[osc,1],[harmonic,2]]){
   o.frequency.setValueAtTime(base*multiple*spec.pitch[0],t);
   o.frequency.exponentialRampToValueAtTime(base*multiple*spec.pitch[1],t+duration*.43);
   o.frequency.exponentialRampToValueAtTime(base*multiple*spec.pitch[2],t+duration);
   vibratoDepth.connect(o.detune);
  }
  vibrato.frequency.value=6.5+(id%5)*.27;vibratoDepth.gain.setValueAtTime(0,t);vibratoDepth.gain.linearRampToValueAtTime(9,t+Math.min(.09,duration*.35));vibratoDepth.gain.linearRampToValueAtTime(3,t+duration);
  vibrato.connect(vibratoDepth);osc.connect(filter);harmonic.connect(harmonicGain);harmonicGain.connect(filter);filter.connect(gain);
  const peak=clamp(volume,0,1)*.32*(type==='chatter'?.45:type==='land'?.7:1),syllables=spec.syllables??1;
  gain.gain.setValueAtTime(.0001,t);
  for(let s=0;s<syllables;s++){const at=t+s*duration/syllables,len=duration/syllables;gain.gain.exponentialRampToValueAtTime(Math.max(.0001,peak*(s===0?1:.78)),at+Math.min(.025,len*.22));gain.gain.exponentialRampToValueAtTime(.0001,at+len*.97);}
  pan.pan.value=player?0:((id%9)-4)/6;gain.connect(pan);pan.connect(this.voiceBus);
  const record={gain,until:t+duration,priority:spec.priority};this.activeVoices.set(id,record);
  for(const source of [osc,harmonic,vibrato]){source.start(t);source.stop(t+duration+.025);}
  osc.onended=()=>{nodes.forEach(n=>n.disconnect());if(this.activeVoices.get(id)===record)this.activeVoices.delete(id);};
 }
 play(type,volume=1,id=0){
  if(!this.ctx)return;volume=clamp(volume,0,1);if(volume<=0)return;
  this.updateMix();this.voice(type,id,volume);if(!this.enabled||type==='chatter')return;
  const t=this.time(),key=`effect:${id}:${type}`,gate=type==='step'?.13:type==='bonk'||type==='bounce'?.08:.025;
  if(t-(this.recent.get(key)??-10)<gate)return;this.recent.set(key,t);const v=.1*volume;
  if(type==='step'){this.tone(110+(id%5)*13,58,.065,v*.35,'triangle');return;}
  if(type==='land'){this.tone(150,52,.16,v*.85,'sine');this.noise(.07,v*.35,null,700);return;}
  if(type==='jump'){this.tone(240,510,.1,v*.4,'sine');return;}
  if(type==='dive'){this.noise(.22,v*.55,null,1200);this.tone(520,125,.2,v*.55,'triangle');return;}
  if(type==='bonk'||type==='bounce'){this.tone(180,48,.24,v*1.3,'sine');this.tone(380,150,.13,v*.5,'triangle');this.noise(.055,v*.22,null,1100);return;}
  if(type==='launch'){this.tone(150,1250,.38,v*.65,'triangle');this.noise(.14,v*.35,null,1100);return;}
  if(type==='crumble'){this.noise(.13,v*.6,null,1900);this.tone(180,90,.1,v*.25,'triangle');return;}
  if(['checkpoint','qualified','win','go'].includes(type)){
   const notes=type==='win'?[74,78,81,86,90]:type==='checkpoint'?[74,81]:[74,78,81,86];notes.forEach((n,i)=>this.tone(note(n),note(n),.24,v*.7,'triangle',t+i*.09));if(type==='win'||type==='qualified')this.noise(.6,v*.22,t+.2,2200);return;
  }
  const n={count:[740,740,.11],click:[640,880,.055],respawn:[320,190,.25],eliminated:[370,100,.4],grab:[200,295,.1]}[type];if(n)this.tone(...n,v*.65);
 }
 tempo(){return this.energy<.6?132:this.energy>1?160:148;}
 schedule(){
  if(!this.ctx)return;this.updateMix();const now=this.ctx.currentTime,hidden=typeof document!=='undefined'&&document.hidden;
  if(!this.music||this.suspended||hidden||this.ctx.state==='suspended'){this.nextBeat=now+.035;return;}
  if(this.nextBeat<now-.1)this.nextBeat=now+.035;
  // Keep a short scheduling horizon so scene changes and volume controls feel immediate.
  let scheduled=0;while(this.nextBeat<now+.16&&scheduled++<8){this.beat(this.step++,this.nextBeat);this.nextBeat+=60/this.tempo()/4;}
 }
 beat(step,time){
  const s=step%16,bar=Math.floor(step/16)%32,lobby=this.energy<.6,busy=!lobby,spb=60/this.tempo(),t=time+(s%2?.008:0),bus=this.musicBus;
  const breakdown=bar>=12&&bar<16,lift=bar>=24&&bar<28,shift=lift?2:0;
  const roots=[50,47,43,45,50,54,55,45],qualities=[0,1,0,0,0,1,0,0],root=roots[bar%8]+shift,minor=qualities[bar%8];
  // Dance pulse plus syncopated breakbeats; the four-bar break leaves breathing room.
  if(s===0||s===8||busy&&!breakdown&&[6,11].includes(s)){
   this.tone(145,43,.17,.42,'sine',t,bus);this.noise(.018,.08,t,2500,bus);
  }
  if(s===4||s===12){this.noise(.12,.21,t,1450,bus);this.noise(.045,.1,t+.016,2000,bus);this.tone(195,115,.08,.15,'triangle',t,bus);}
  if(s%2===0||busy&&s===15)this.noise(s===14?.11:.035,s%4===2?.1:.055,t,7200,bus);
  if(busy&&[3,10].includes(s)){this.tone(920,770,.045,.065,'sine',t,bus);this.tone(1320,1210,.026,.035,'sine',t,bus);}
  if(busy&&bar%4===3&&s>=13){this.tone(240-(s-13)*42,105,.11,.18,'triangle',t,bus);this.noise(.035,.06,t,1400,bus);}
  const bassPattern=[0,-1,-1,12,-1,-1,7,-1,0,-1,12,-1,-1,7,12,-1];
  if(bassPattern[s]>=0)this.instrument(root-12+bassPattern[s],t,s===0?spb*.55:spb*.32,.3,'bass');
  // Warm, short chord answers. No shared melody or recording from the reference game.
  if((busy?[2,7,10]:[2,10]).includes(s)&&!breakdown){
   for(const [i,interval] of [0,minor?3:4,7,14].entries())this.instrument(root+12+interval,t,spb*.46,.055,'chord',(i-1.5)*.2);
  }
  // New hook phrases: event positions, scale steps, duration in sixteenths.
  const major=[0,2,4,5,7,9,11,12,14,16],phrases=[
   [[0,0,2],[3,2,1],[5,4,2],[8,5,2],[11,4,1],[14,2,2]],
   [[0,1,2],[2,3,1],[6,5,2],[9,4,2],[12,2,1],[14,1,2]],
   [[0,4,3],[4,6,2],[7,5,1],[10,4,2],[13,2,1],[15,3,1]],
   [[0,2,2],[3,1,1],[6,0,3],[10,1,2],[13,4,1],[15,2,1]],
  ];
  const phrase=phrases[(bar+Math.floor(bar/8))%4],intro=bar<4;
  for(const [at,degree,len] of phrase)if(s===at&&(!intro||s<8)&&(!breakdown||s===0||s===10)){
   const melody=62+shift+major[degree]+(bar>=16&&bar<24?12:0);
   this.instrument(melody,t,spb/4*len*.9,lobby?.12:breakdown?.12:.18,intro||breakdown?'pluck':'lead',-.15);
  }
  if(busy&&[9,14].includes(s)&&bar%2===1&&!intro&&!breakdown)this.instrument(root+24+(s===9?7:minor?3:4),t,spb*.23,.1,'pluck',.35);
  // Squeaky toy pickups and a rising turn into the next eight-bar section.
  if(busy&&bar%4===3&&s===15)this.tone(390,740,.09,.075,'sine',t,bus);
  if(busy&&bar%8===7&&s===12){this.noise(spb,.07,t,3200,bus);this.tone(420,1180,spb,.055,'triangle',t,bus);}
 }
}
