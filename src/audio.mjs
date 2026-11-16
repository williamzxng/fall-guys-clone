// Original, synthesized party soundtrack. No external audio files or autoplay dependency.
export class PartyAudio{
 constructor(){this.ctx=null;this.enabled=true;this.voices=true;this.music=true;this.volume=.35;this.duck=1;this.energy=1;this.suspended=false;this.step=0;this.nextBeat=0;this.timer=null;this.recent=new Map();this.lastVoice=-10;}
 unlock(){try{if(!this.ctx){this.ctx=new AudioContext();this.output=this.ctx.createGain();this.output.gain.value=.72;const limiter=this.ctx.createDynamicsCompressor();limiter.threshold.value=-16;limiter.knee.value=18;limiter.ratio.value=4;this.output.connect(limiter);limiter.connect(this.ctx.destination);}this.ctx.resume();if(!this.timer)this.timer=setInterval(()=>this.schedule(),50);}catch{}}
 tone(freq,end,duration,volume=.08,type='sine',when=null){if(!this.ctx)return;const t=when??this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(this.output);o.start(t);o.stop(t+duration+.01);}
 noise(duration,volume,when=null,high=1800){if(!this.ctx)return;const t=when??this.ctx.currentTime,b=this.ctx.createBuffer(1,this.ctx.sampleRate*duration,this.ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();s.buffer=b;f.type='highpass';f.frequency.value=high;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);s.connect(f);f.connect(g);g.connect(this.output);s.start(t);s.stop(t+duration);}
 voice(type,id,volume){
  if(!this.voices||!this.ctx||!['jump','dive','bonk','launch','chatter','qualified','respawn'].includes(type))return;
  const t=this.ctx.currentTime,key='voice-'+id,last=this.recent.get(key)??-10;
  if(t-last<(type==='chatter'?2.3:.3)||(id!==0&&t-this.lastVoice<.18))return;this.recent.set(key,t);this.lastVoice=t;
  const duration=type==='chatter'?.13:type==='launch'?.42:.24,base=235+(id*43%170),up=type==='jump'||type==='launch'||type==='qualified';
  const osc=this.ctx.createOscillator(),gain=this.ctx.createGain(),pan=this.ctx.createStereoPanner();osc.type='sawtooth';osc.frequency.setValueAtTime(base*(up?.85:1.15),t);osc.frequency.exponentialRampToValueAtTime(base*(up?1.65:.65),t+duration*.7);osc.frequency.exponentialRampToValueAtTime(base*(up?1.25:.8),t+duration);
  const f1=this.ctx.createBiquadFilter(),f2=this.ctx.createBiquadFilter();for(const [f,hz,q] of [[f1,up?650:450,4],[f2,up?1500:1100,5]]){f.type='bandpass';f.frequency.setValueAtTime(hz,t);f.frequency.linearRampToValueAtTime(hz*(up?1.25:.8),t+duration);f.Q.value=q;osc.connect(f);f.connect(gain);}
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.14*volume,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);pan.pan.value=id===0?0:((id%7)-3)/5;gain.connect(pan);pan.connect(this.output);osc.start(t);osc.stop(t+duration+.02);
 }
 play(type,volume=1,id=0){if(!this.enabled||!this.ctx)return;this.voice(type,id,volume);if(type==='chatter')return;const t=this.ctx.currentTime,gate=type==='step'?.13:type==='bonk'?.08:.02;if(t-(this.recent.get(type)??-10)<gate)return;this.recent.set(type,t);const v=.07*volume;
  if(type==='step'){this.tone(100+Math.random()*50,60,.065,v*.28,'triangle');return;}
  if(type==='land'){this.tone(140,55,.14,v*.8,'triangle');this.noise(.07,v*.45);return;}
  if(type==='dive'){this.noise(.22,v*.8);this.tone(460,90,.23,v,'triangle');return;}
  if(type==='bonk'){this.tone(200,60,.26,v*1.1,'triangle');this.tone(390,160,.16,v*.4);return;}
  if(type==='launch'){this.tone(170,1500,.45,v*1.2,'triangle');return;}
  if(type==='crumble'){this.noise(.1,v*.6,null,2400);return;}
  if(type==='checkpoint'||type==='qualified'||type==='win'||type==='go'){
   const notes=type==='win'?[523,659,784,1046,1318]:type==='checkpoint'?[523,784]:[523,659,784,1046];notes.forEach((n,i)=>this.tone(n,n,.24,v*.8,'triangle',t+i*.1));if(type==='win'||type==='qualified')this.noise(.9,v*.65,t+.2,800);return;
  }
  const notes={jump:[330,720,.16],count:[700,700,.1],click:[650,900,.06],respawn:[330,165,.32],eliminated:[392,98,.5],grab:[220,320,.1]};const n=notes[type]??notes.click;this.tone(...n,v);
 }
 schedule(){if(!this.ctx)return;const now=this.ctx.currentTime;if(!this.music||this.suspended||document.hidden){this.nextBeat=now;return;}if(this.nextBeat<now-.2)this.nextBeat=now+.03;while(this.nextBeat<now+.15){this.beat(this.step++,this.nextBeat);this.nextBeat+=60/(this.energy<.6?128:this.energy>1?154:144)/4;}}
 beat(step,t){
  const s=step%16,bar=Math.floor(step/16)%16,section=Math.floor(bar/4),v=this.volume*.12*(this.duck??1),busy=this.energy>.6;
  const roots=[130.81,174.61,220,196,130.81,146.83,174.61,196],root=roots[bar%8];
  // Bouncy kick/snare, offbeat shaker, and a tom pickup every four bars.
  if(s===0||s===8||(busy&&[6,11].includes(s)))this.tone(145,42,.18,v*1.7,'sine',t);
  if(s===4||s===12){this.noise(.105,v*.6,t,1250);this.tone(195,100,.085,v*.6,'triangle',t);}
  if(s%2===0)this.noise(s===14?.085:.028,v*(s%4===2?.28:.16),t,6700);
  if(bar%4===3&&s>=13){this.tone(240-(s-13)*35,100,.1,v*.8,'triangle',t);this.noise(.04,v*.18,t,1500);}
  if([0,3,6,8,10,14].includes(s)){const bass=root*([6,14].includes(s)?1.5:s===10?2:1);this.tone(bass,bass,.13,v*.9,'triangle',t);}
  // Short brass-like chord stabs alternate with a marimba response.
  if([2,7,10].includes(s)&&busy)for(const ratio of [2,2.5,3]){this.tone(root*ratio,root*ratio*.997,.13,v*.17,'triangle',t);this.tone(root*ratio*1.005,root*ratio,.12,v*.07,'sawtooth',t);}
  const hooks=[[0,4,-1,7,9,-1,7,4],[7,-1,4,2,0,-1,2,4],[12,9,7,-1,4,7,9,-1],[7,4,2,0,-1,2,4,7]],notes=hooks[(bar+section)%4];
  if(s%2===0){const n=notes[s/2];if(n>=0){const f=261.63*2**(n/12);this.tone(f,f,.14,v*.58,'sine',t);this.tone(f*3,f*3,.055,v*.16,'sine',t);}}
  if(busy&&section%2&&[5,13].includes(s))this.tone(root*4,root*6,.12,v*.22,'sine',t);
  if(busy&&bar%8===7&&s===15)this.tone(390,1250,.18,v*.3,'sine',t);
 }
}
