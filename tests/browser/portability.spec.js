import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

async function start(page) {
  page.on('pageerror',error=>{throw error;});
  await page.goto('/');
  await expect(page.locator('.capture')).toBeFocused();
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
}
async function decodeSymbol(page) {
  await page.addScriptTag({path:fileURLToPath(import.meta.resolve('jsqr'))});
  return page.getByRole('img',{name:/QR/}).evaluate(async svg=>{
    const copy=svg.cloneNode(true);
    const canvas=document.createElement('canvas');
    const size=canvas.width=canvas.height=svg.viewBox.baseVal.width*6;
    copy.setAttribute('width',size);copy.setAttribute('height',size);
    const image=new Image();
    image.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(copy));
    await image.decode();
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0);
    window.testCamera=canvas;
    return window.jsQR(ctx.getImageData(0,0,size,size).data,size,size)?.data;
  });
}

test('cold offline reload, audio, PDF, signed bootstrap download and direct QR',async({page,context})=>{
  await start(page);await page.keyboard.type('LIGHT');
  await context.setOffline(true);await page.reload();
  await expect(page.locator('.capture')).toHaveValue(/^EXT\. CEMETERY - DAYLIGHT/);
  await page.getByTitle('Table read').click();
  await page.getByText('Stereo cast',{exact:true}).click();
  await page.getByText('Play read',{exact:true}).click();
  await expect(page.getByText(/Line 2 \/ /)).toBeVisible({timeout:14000});
  await page.keyboard.press('Escape');
  await page.getByTitle('Export & share').click();
  const pdf=page.waitForEvent('download');
  await page.getByText('PDF screenplay').click();
  expect((await readFile(await (await pdf).path())).subarray(0,8).toString()).toBe('%PDF-1.4');
  await page.getByText('Get the Android app').click();
  const hash=await page.getByLabel('SHA-256 checksum').inputValue();
  const apk=page.waitForEvent('download');await page.getByText('Download bootstrap APK',{exact:true}).click();
  const item=await apk;
  expect(item.suggestedFilename()).toBe('scriptloom-bootstrap.apk');
  const bytes=await readFile(await item.path());
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
  expect(await decodeSymbol(page)).toBe(new URL('/scriptloom-bootstrap.apk',page.url()).href);
  expect(await page.evaluate(async()=> (await (await fetch('/scriptloom-bootstrap.apk')).blob()).size)).toBe(bytes.length);
});

test('project QR and local camera decoding, import into a new ID with no network',async({page,context})=>{
  await start(page);await context.setOffline(true);
  await page.getByRole('button',{name:'Screenplay menu'}).click();
  await page.getByText('New screenplay').click();
  const sample='INT. TRAIN - DAY\n\nJOAN\nReady?\n\nBEN\nNot yet.';
  await page.keyboard.insertText(sample);
  await page.getByTitle('Beat board').click();
  await page.getByLabel('Assign Catalyst',{exact:true}).selectOption({index:1});await page.keyboard.press('Escape');
  await page.getByTitle('Revisions').click();await page.getByText('Blue',{exact:true}).click();await page.keyboard.press('Escape');
  await page.getByTitle('Export & share').click();await page.getByText('Share project',{exact:true}).click();
  const code=await page.getByLabel('Project code',{exact:true}).inputValue();
  expect(code).toMatch(/^SCRIPT-LOOM:\/\/v1:/);expect(await decodeSymbol(page)).toBe(code);
  await page.evaluate(()=>{
    // This is a video of the real symbol, not a mocked decoder or a physical camera.
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
      const source=window.testCamera;
      const live=source.cloneNode(), ctx=live.getContext('2d'), stream=live.captureStream(6);
      function draw() {
        ctx.drawImage(source,0,0);
        if (stream.active) requestAnimationFrame(draw);
      }
      draw();return stream;
    }}});
    Object.defineProperty(window,'BarcodeDetector',{value:undefined});
  });
  await page.keyboard.press('Escape');await page.getByTitle('Production vault').click();
  await page.getByRole('button',{name:'Import code'}).click();await page.getByText('Scan QR').click();
  await expect(page.getByLabel('Paste project code')).toHaveValue(code,{timeout:12000});
  await page.getByText('Import a copy').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.capture')).toHaveValue(sample);
  await page.reload();await page.getByTitle('Production vault').click();
  await expect(page.getByText(/On this device · 3/)).toBeVisible();await page.keyboard.press('Escape');
  await page.getByTitle('Beat board').click();await expect(page.locator('.radar strong')).toHaveText('90.00%');
  await page.keyboard.press('Escape');await expect(page.getByText('Blue revision')).toBeVisible();
});

test('encrypted pairing queues disconnected changes and reconciles two different scenes',async({page,browser,baseURL})=>{
  const other=await browser.newPage({baseURL,reducedMotion:'reduce'});
  try {
    await start(page);await start(other);
    await page.getByTitle('Production vault').click();await page.getByText('Link devices').click();
    await page.getByText('Create pairing code').click();const code=await page.getByLabel('Your pairing code').inputValue();
    await page.keyboard.press('Escape');
    await other.getByTitle('Production vault').click();await other.getByText('Link devices').click();
    await other.getByPlaceholder('Pairing code from another device').fill(code);
    await other.getByText('Link this device').click();await expect(other.locator('.capture')).toBeFocused();
    await other.context().setOffline(true);
    await page.keyboard.type('LIGHT');
    await other.getByTitle('Scene navigator').click();await other.getByText('INT. CAR - DAY',{exact:true}).first().click();
    await other.keyboard.type('BREAK');await other.reload();
    await expect(other.locator('.capture')).toHaveValue(/INT\. CAR - DAYBREAK/);
    await other.context().setOffline(false);
    for (const tab of [other,page]) await expect(tab.locator('.capture')).toHaveValue(/^EXT\. CEMETERY - DAYLIGHT[\s\S]*INT\. CAR - DAYBREAK/,{timeout:25000});
  } finally { await other.close(); }
});
