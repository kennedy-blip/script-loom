import { test, expect } from '@playwright/test';

async function open(page) {
  page.on('pageerror',error=>{throw error;});
  await page.goto('/');
  await expect(page.locator('.paper').first()).toBeVisible();
}

test('Home Beacon live banner leaves the toolbar usable and returns the space on dismissal',async({page})=>{
  // Exercise an active notice even when the live feed is empty or offline.
  await page.route('https://home-beacon.vercel.app/home-beacon.js',route=>route.fulfill({
    contentType:'application/javascript',body:`{
      const style=document.createElement('style');
      style.textContent='.hb-notice{position:fixed;top:0;left:0;width:100%;height:76px;z-index:2147483646}';
      document.head.append(style);
      const notice=document.createElement('aside');
      notice.className='hb-notice hb-banner';
      const close=document.createElement('button');
      close.textContent='Dismiss announcement';
      close.onclick=()=>notice.remove();
      notice.append(close);
      document.body.append(notice);
    }`
  }));
  await open(page);
  const close=page.getByRole('button',{name:'Dismiss announcement'});
  await expect(close).toBeVisible();
  await page.getByTitle('Prompt · Teleprompter').click();
  await expect(page.locator('.roll.ready')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  await page.getByTitle('Menu',{exact:true}).click();
  await expect(page.getByRole('button',{name:'New screenplay'})).toBeVisible();
  await close.click();
  await expect(page.locator('.frame')).toHaveCSS('height','844px');
});

test('Home Beacon banner, maintenance, launcher and panel state',async({page})=>{
  // Mirror the deployed house client's launcher, panel and maintenance classes.
  const css=`.hb-launcher{position:fixed;z-index:2147483645;right:16px;bottom:16px;border:1px solid #dcd9fa;border-radius:999px;background:#fff;color:#45425e;padding:8px 12px;box-shadow:0 5px 22px #27223b24;font:12px system-ui;cursor:pointer}.hb-launcher i{display:inline-block;width:7px;height:7px;margin-right:7px;border-radius:50%;background:#43b58a}.hb-panel{position:fixed;z-index:2147483645;right:16px;bottom:62px;width:min(340px,calc(100vw - 32px));height:220px;background:#fff}.hb-maintenance{position:fixed;inset:0;z-index:2147483644;background:#f5f3ed}`;
  await page.route('https://home-beacon.vercel.app/home-beacon.js',route=>route.fulfill({
    contentType:'application/javascript',body:`{
      const style=document.createElement('style');style.textContent=${JSON.stringify(css)};document.head.append(style);
      const launcher=document.createElement('button');
      launcher.className='hb-launcher';launcher.type='button';
      const dot=document.createElement('i');const label=document.createElement('span');label.textContent='Home Beacon · feed checked';
      launcher.append(dot,label);
      launcher.addEventListener('click',()=>{
        const panel=document.createElement('section');panel.className='hb-panel';panel.setAttribute('role','dialog');panel.style.pointerEvents='none';
        document.body.append(panel);
      });
      document.body.append(launcher);
      window.hbMaintenance=()=>{const page=document.createElement('main');page.className='hb-maintenance';document.body.append(page);};
    }`
  }));
  await open(page);
  const launcher=page.getByRole('button',{name:/Home Beacon/});
  await expect(launcher).toBeVisible();
  await page.getByTitle('Prompt · Teleprompter').click();
  await expect(page.locator('.roll.ready')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  await page.getByTitle('Menu',{exact:true}).click();
  const menuActions=page.getByRole('button',{name:'New screenplay'});
  await expect(menuActions).toBeVisible();
  // The pill sits above the phone dock instead of on top of its tools.
  const pill=await launcher.boundingBox(), shelf=await page.getByRole('navigation',{name:'Studio tools'}).boundingBox();
  expect(pill.y+pill.height).toBeLessThan(shelf.y);
  await page.keyboard.press('Escape');
  // Tapping the pill must fail if any part of it lies under the dock.
  await launcher.click();
  await expect(page.locator('.hb-panel')).toHaveCount(1);
  await expect(page.locator('.hb-launcher')).toHaveCSS('display','none');
  await page.locator('.hb-panel').evaluate(panel=>panel.remove());
  await expect(page.locator('.hb-launcher')).toBeVisible();
  // The desktop Phone-frame control above it on the right stays tappable.
  await page.setViewportSize({width:1366,height:820});
  await page.getByTitle('Mobile APK frame preview').click();
  const exit=page.getByRole('button',{name:/Back to desktop|Exit mobile preview/});
  await expect(exit.first()).toBeVisible();
  await exit.first().click();
  await expect(exit).toHaveCount(0);
  await page.evaluate(()=>window.hbMaintenance());
  await expect(page.locator('.hb-launcher')).toHaveCSS('display','none');
});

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

test('touch page tap retains IME focus; phone font range and Live Stage mirror',async({browser,baseURL})=>{
  const page=await browser.newPage({baseURL,isMobile:true,hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}});
  try {
    await open(page);
    const input=page.locator('.capture');
    await page.locator('.caret').first().waitFor();
    const {x,y,height}=await page.locator('.line.active').first().boundingBox();
    await page.touchscreen.tap(x+300,y+height/2);
    await expect(input).toBeFocused();
    await page.keyboard.type('LIGHT');await expect(input).toHaveValue(/^EXT\. CEMETERY - DAYLIGHT/);
    await page.getByTitle('Menu',{exact:true}).tap();await page.getByRole('button',{name:'New screenplay'}).tap();
    await page.locator('.paper').tap({position:{x:230,y:80}});
    await expect(input).toBeFocused();await page.keyboard.type('INT. GARDEN - DAY');
    await input.evaluate(el=>el.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertLineBreak',bubbles:true,cancelable:true})));
    await page.keyboard.type('A bell rings.');await expect(input).toHaveValue('INT. GARDEN - DAY\n\nA bell rings.');
    await page.getByText('Prompt',{exact:true}).tap();await page.getByTitle('Reading settings').tap();
    const slider=page.getByLabel('Text size',{exact:true});
    await slider.fill('120');await page.keyboard.press('Escape');
    await expect(page.locator('.roll')).toHaveCSS('font-size','120px');
    await page.getByTitle('Full screen',{exact:true}).tap();
    await page.getByTitle('Flip horizontally').tap();await expect(page.locator('.mirror')).toHaveAttribute('style',/-1/);
  } finally {await page.close();}
});

test('120-page paste and fast typing use the newest text, even on a reload before analysis',async({page})=>{
  await open(page);
  const input=page.locator('.capture');
  await expect(input).toBeFocused();
  const seed=await input.inputValue();
  const raw=(seed+'\n\n').repeat(49)+seed.split('\n\n').slice(0,-2).join('\n\n')+'\n\nA bell rings.';
  await page.keyboard.press('Control+a');
  await page.keyboard.insertText(raw);
  await expect(page.locator('.sheet')).toHaveCount(120);
  await expect(page.locator('.line.active .ink')).toHaveText('A bell rings.');
  // Hold worker replies to exercise the raw-first transaction and queue.
  await page.evaluate(()=>{
    const post=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(...args){
      window.workerBusy=true;
      setTimeout(()=>post.apply(this,args),30000);
    };
  });
  await page.keyboard.press('Enter');await page.keyboard.press('Tab');
  await page.keyboard.type('Rose');await page.keyboard.press('Enter');await page.keyboard.type('Goodbye.');
  const expected=raw+'\n\n@ROSE\nGoodbye.';
  await expect(input).toHaveValue(expected);
  expect(await page.evaluate(()=>window.workerBusy)).toBe(true);
  await page.reload();
  await expect(input).toHaveValue(expected);
  await expect(page.locator('.sheet')).toHaveCount(120);
  expect(await page.locator('.paper').count()).toBeLessThan(4);
  await page.getByTitle('Character breakdown').click();
  await expect(page.getByText('ROSE',{exact:true}).first()).toBeVisible();
  const repaired=await page.evaluate(async()=>{
    const db=await new Promise(r=>indexedDB.open('ScriptLoom').onsuccess=e=>r(e.target.result));
    const tx=db.transaction(['screenplays','characters']);
    const read=q=>new Promise(r=>q.onsuccess=()=>r(q.result));
    const [docs,cast]=await Promise.all([read(tx.objectStore('screenplays').getAll()),read(tx.objectStore('characters').getAll())]);
    return !docs[0].indexPending && cast.some(c=>c.name==='ROSE');
  });
  expect(repaired).toBe(true);
});

test('Live Stage can start from Prompt; Eco-Glass drops the shader; denied mic falls back to WPM',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{throw new DOMException('Denied','NotAllowedError');}}});
  });
  await open(page);
  await page.getByText('Prompt',{exact:true}).click();
  await page.getByTitle('Studio settings').click();
  await page.getByText('Eco-Glass',{exact:true}).click();
  await page.getByRole('button',{name:/Live Stage/}).click();
  await expect(page.locator('.transport')).toHaveCount(0);
  await expect(page.locator('.guide.fallback')).toBeVisible();
  await expect(page.locator('canvas[data-renderer]')).toHaveCount(0);
  await page.getByTitle('Exit full screen').click();
  await page.getByTitle('Back to start').click();
  await page.getByTitle('Speech sync').click();
  await page.getByText('Enable voice sync').click();
  await expect(page.locator('.status')).toContainText('WPM Auto-Scroll Active');
  await expect(page.locator('.status')).toContainText('SIMULATOR ACTIVE');
  await expect.poll(async()=>Number(await page.locator('.scrub').inputValue())).toBeGreaterThan(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.paper').first()).toBeVisible();
});
