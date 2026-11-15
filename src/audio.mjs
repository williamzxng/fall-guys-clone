// Original, synthesized party soundtrack. No external audio files or autoplay dependency.
export class PartyAudio{
 constructor(){this.ctx=null;this.enabled=true;this.music=true;this.volume=.35;this.suspended=false;this.step=0;this.nextBeat=0;this.timer=null;this.recent=new Map();}
 unlock(){try{this.ctx??=new AudioContext();this.ctx.resume();if(!this.timer)this.timer=setInterval(()=>this.schedule(),50);}catch{}}
 tone(freq,end,duration,volume=.08,type='sine',when=null){if(!this.ctx)return;const t=when??this.ctx.currentTime,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(this.ctx.destination);o.start(t);o.stop(t+duration+.01);}
 noise(duration,volume,when=null,high=1800){if(!this.ctx)return;const t=when??this.ctx.currentTime,b=this.ctx.createBuffer(1,this.ctx.sampleRate*duration,this.ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();s.buffer=b;f.type='highpass';f.frequency.value=high;g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);s.connect(f);f.connect(g);g.connect(this.ctx.destination);s.start(t);s.stop(t+duration);}
 play(type,volume=1){if(!this.enabled||!this.ctx)return;const t=this.ctx.currentTime,gate=type==='step'?.13:type==='bonk'?.08:.02;if(t-(this.recent.get(type)??-10)<gate)return;this.recent.set(type,t);const v=.07*volume;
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
 schedule(){if(!this.ctx)return;const now=this.ctx.currentTime;if(!this.music||this.suspended||document.hidden){this.nextBeat=now;return;}if(this.nextBeat<now-.2)this.nextBeat=now+.03;while(this.nextBeat<now+.15){this.beat(this.step++,this.nextBeat);this.nextBeat+=60/116/4;}}
 beat(step,t){const s=step%16,bar=Math.floor(step/16)%8,v=this.volume*.13;const roots=[130.81,174.61,220,196,130.81,174.61,146.83,196],root=roots[bar];
  if(s%4===0)this.tone(155,42,.22,v*2,'sine',t);
  if(s===4||s===12){this.noise(.12,v*.65,t,1400);this.tone(180,110,.09,v*.6,'triangle',t);}
  if(s%2===0)this.noise(.035,v*.3,t,6500);
  if([0,3,6,8,11,14].includes(s))this.tone(root*(s===14?1.5:1),root*(s===14?1.5:1),.16,v*.7,'triangle',t);
  if(s===0||s===8)for(const ratio of [2,2.5,3])this.tone(root*ratio,root*ratio,.3,v*.18,'triangle',t);
  const melody=[4,0,5,6,0,5,4,3,4,0,3,2,0,3,5,0],scale=[1,1.125,1.25,1.3333,1.5,1.6667,1.875];const note=melody[(s+bar*2)%16];if(note&&s%2===0)this.tone(261.63*scale[note],261.63*scale[note],.13,v*.5,'sine',t);
 }
}
