import assert from 'node:assert/strict';
import test from 'node:test';
import {PartyAudio} from '../src/audio.mjs';

test('a synchronized crowd impact leaves room for a player jump', () => {
  const audio = new PartyAudio();
  audio.ctx = {currentTime: 1};
  audio.voices = false;
  const tones = [];
  audio.tone = (...args) => tones.push(args);
  audio.noise = () => {};
  for (let bot = 1; bot < 60; bot++) audio.play('bodyBump', 0.5, bot);
  assert.equal(tones.length, 1);
  audio.play('jump', 1, 0);
  assert.equal(tones.length, 2);

  audio.ctx.currentTime += 0.06;
  audio.play('land', 0.5, 1);
  assert.equal(tones.length, 2);
  audio.play('bodyBump', 0.5, 2);
  assert.equal(tones.length, 3);
});

test('finishing a landing cannot cut short a stronger, active player voice', () => {
  const audio = new PartyAudio();
  audio.ctx = {currentTime: 2};
  audio.activeVoices.set(0, {until: 2.25, priority: 3});
  audio.voice('land', 0, 1);
  assert.equal(audio.activeVoices.get(0).priority, 3);
  assert.equal(audio.recent.has('voice:0:land'), false);
});

test('the full score loops once, fades out when muted, and resumes at the same musical position', () => {
  const audio = new PartyAudio();
  const sources = [];
  const node = () => ({connect(){},disconnect(){}});
  const gain = () => ({...node(),gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}});
  audio.ctx = {
    currentTime: 4,
    createGain: gain,
    createBufferSource() {
      const source = {...node(),start(time,offset){this.offset=offset;},stop(){this.stopped=true;}};
      sources.push(source);
      return source;
    }
  };
  audio.musicBus=gain();audio.effectsBus=gain();audio.voiceBus=gain();
  audio.score={duration:51.2};
  audio.loadPromise=Promise.resolve();
  audio.schedule();
  audio.schedule();
  assert.equal(sources.length,1);
  assert.equal(sources[0].loop,true);
  assert.equal(sources[0].loopEnd,51.2);
  audio.ctx.currentTime=7.25;
  audio.music=false;
  audio.schedule();
  assert.equal(sources[0].stopped,true);
  audio.ctx.currentTime=11;
  audio.music=true;
  audio.schedule();
  assert.equal(sources.length,2);
  assert.equal(sources[1].offset,3.25);
});
