import assert from 'node:assert/strict';
import test from 'node:test';
import { controller, pedals } from '../src/lib/input.js';

test('Trigger movement is proportional and independent of refresh rate, buttons use edges',()=>{
  for(const fps of [60,120]) {
    let speed=180, eye=40, clicks=0, connected=false;
    const poll=controller({toggle:()=>clicks++,adjust:v=>speed+=v,eye:v=>eye+=v,connected:v=>connected=v});
    const pad={ buttons:Array.from({length:16},(_,i)=>({value:i===7?.75:0,pressed:i===12||i===0})) };
    for(let i=0;i<fps;i++)poll(pad,1/fps);
    assert.equal(speed,240); assert.equal(eye,37);assert.equal(clicks,1);assert.ok(connected);
    poll(null,1/fps);assert.ok(!connected);
  }
});
test('Mapped HID pedal controls are consumed and unmapped keys are ignored',()=>{
  let wpm=180,playing=false;
  const pedal=code=>pedals({code},{toggle:'Enter',faster:'PageUp',slower:'KeyZ'},()=>playing=!playing,v=>wpm+=v);
  assert.ok(pedal('Enter'));assert.equal(playing,true);assert.ok(pedal('KeyZ'));assert.equal(wpm,170);assert.equal(pedal('KeyX'),false);
});
