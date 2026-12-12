import { test, expect } from '@playwright/test';

async function open(page) {
  page.on('pageerror',error=>{throw error;});
  await page.goto('/');
  await expect(page.locator('.paper').first()).toBeVisible();
}

test('themes, phone frame, access tiers and live two-runtime audit',async({page})=>{
  await open(page);
  for (const [theme,label] of Object.entries({daylight:'Daylight Frost',cinema:'Cinema Amber',eco:'Eco-Glass',obsidian:'Dark Obsidian'})) {
    await page.getByTitle('Studio settings').click();
    await page.getByText(label,{exact:true}).click();
    await expect(page.locator('.frame')).toHaveAttribute('data-theme',theme);
    await page.keyboard.press('Escape');
  }
  await page.getByTitle('Mobile APK frame preview').click();
  await expect(page.locator('.paper').first()).toHaveClass(/narrow/);
  await page.getByTitle('Menu',{exact:true}).click();
  await page.getByText('Exit mobile preview').click();
  const tier=page.getByTitle('Change access tier');
  await tier.click();await page.getByRole('button',{name:'Standard',exact:true}).click();
  await page.getByText('Beats',{exact:true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'Admin',exact:true}).click();
  await tier.click();await page.getByRole('button',{name:'Admin Inspector'}).click();
  await expect(page.locator('.grid .ok')).toHaveCount(4);
  await expect(page.getByText('0.0% TypeScript')).toBeVisible();
});

test('smart keyboard, physical baselines, local persistence and five-store invariant',async({page})=>{
  await open(page);
  const input=page.locator('.capture');
  await expect(input).toBeFocused();
  expect(await input.evaluate(e=>e.selectionStart)).toBe('EXT. CEMETERY - DAY'.length);
  await page.getByRole('button',{name:'Screenplay menu'}).click();
  await page.getByText('New screenplay').click();
  const type=t=>page.keyboard.type(t), press=k=>page.keyboard.press(k);
  await type('EXT. STATION - NIGHT');await press('Enter');await type('A lamp flickers.');
  await press('Enter');await press('Tab');await type('Anne');await press('Enter');await type('Nothing to see here.');
  const expected='EXT. STATION - NIGHT\n\nA lamp flickers.\n\n@ANNE\nNothing to see here.';
  await expect(input).toHaveValue(expected);
  await page.reload();await expect(input).toHaveValue(expected);
  expect(await page.locator('.line').evaluateAll(ls=>ls.map(el=>Math.round((parseFloat(el.style.top)-96)*55/864)+1))).toEqual([1,3,5,6]);
  const stores=await page.evaluate(()=>new Promise(r=>{indexedDB.open('ScriptLoom').onsuccess=e=>r([...e.target.result.objectStoreNames]);}));
  expect(stores).toEqual(['characters','revisions','scenes','screenplays','settings']);
});

test('manual prompter, mirrored reading glass and recognition callback alignment',async({page})=>{
  // Explicit test double: the test never asks the CI machine for mic access.
  await page.addInitScript(()=>{
    window.SpeechRecognition=class { start(){window.recognizer=this;this.onstart();} abort(){} };
    window.AudioContext=class extends window.AudioContext {createMediaStreamSource(){return this.createOscillator();}};
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getAudioTracks:()=>[{}],getTracks:()=>[]})}});
  });
  await open(page);
  await page.getByText('Prompt',{exact:true}).click();
  const slider=page.locator('.scrub');
  await expect(page.locator('.tempo')).toContainText('180');
  await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThan(0);
  await page.keyboard.press('Space');
  await expect(page.locator('.status')).toContainText('Paused');
  await page.keyboard.press('ArrowUp');await expect(page.locator('.tempo')).toContainText('190');
  await page.getByTitle('Flip horizontally').click();await expect(page.locator('.mirror')).toHaveAttribute('style',/-1/);
  await page.getByTitle('Back to start').click();await page.getByTitle('Speech sync').click();
  await page.getByText('Enable voice sync').click();await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.recognizer?.onresult);
  await page.evaluate(()=>window.recognizer.onresult({results:[[{transcript:'a lonely cemetery on a hillside in rural'}]]}));
  await expect(page.locator('.roll .current')).toHaveText('rural');
  await expect.poll(()=>page.evaluate(()=>{
    const r=document.querySelector('.roll .current').getBoundingClientRect(),g=document.querySelector('.guide').getBoundingClientRect();
    return Math.abs(r.y+r.height/2-g.y-g.height/2);
  }),{timeout:9000}).toBeLessThan(2);
});

test('three beat assignments, Blue revision and two independent stereo voices',async({page})=>{
  await page.addInitScript(()=>{
    window.clips=[];window.pans=[];
    const play=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){window.clips.push(this.buffer.duration);return play.apply(this,args);};
    const route=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(...args){if(this.pan) window.pans.push(this.pan.value);return route.apply(this,args);};
  });
  await open(page);
  const text=t=>page.getByText(t,{exact:true}).first().click();
  await text('Beats');
  for(const [beat,index] of [['Catalyst',1],['Midpoint',2],['All Is Lost',5]]) await page.getByLabel('Assign '+beat,{exact:true}).selectOption({index});
  const score=Math.sqrt(((100/3-10)**2+(200/3-50)**2+(200/3-75)**2)/3).toFixed(2)+'%';
  await expect(page.locator('.radar strong')).toHaveText(score);await page.keyboard.press('Escape');
  await text('Revisions');await text('Blue');await page.keyboard.press('Escape');
  await page.keyboard.type('LIGHT');await expect(page.locator('.star')).toHaveCount(1);
  await text('Table Read');await text('Stereo cast');await text('Play read');
  await page.waitForFunction(()=>window.clips.length>=2);
  const {clips,pans}=await page.evaluate(()=>({clips:window.clips,pans:window.pans}));
  expect(clips[0]).toBeGreaterThan(0);expect(clips[1]).toBeGreaterThan(0);expect(pans[0]).toBeLessThan(0);expect(pans[1]).toBeGreaterThan(0);
  await page.reload();await expect(page.locator('.star')).toHaveCount(1);await text('Beats');
  await expect(page.locator('.radar strong')).toHaveText(score);
});
