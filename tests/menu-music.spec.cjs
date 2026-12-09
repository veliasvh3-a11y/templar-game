const {test, expect} = require('@playwright/test');

test('el canto del menú espera la intro y respeta silencio y salida', async ({page}) => {
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  let downloads=0;
  await page.route('**/assets/intro/*', route=>route.fulfill({status:404,body:''}));
  await page.route('**/assets/soundtrack/Menu.mp3', route=>{
    downloads++;
    // A tiny valid PCM WAV fixture isolates playback logic from network and codecs.
    const n=8000, b=Buffer.alloc(44+n*2);
    b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
    b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
    b.writeUInt32LE(n,24);b.writeUInt32LE(n*2,28);b.writeUInt16LE(2,32);
    b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
    return route.fulfill({contentType:'audio/wav',body:b});
  });
  await page.addInitScript(()=>{
    window.menuPlayback={starts:0,stops:0};
    const p=AudioBufferSourceNode.prototype, start=p.start, stop=p.stop;
    p.start=function(...args){if(this.loop&&this.buffer?.duration===1)window.menuPlayback.starts++;return start.apply(this,args)};
    p.stop=function(...args){if(this.loop&&this.buffer?.duration===1)window.menuPlayback.stops++;return stop.apply(this,args)};
  });
  await page.goto('/');
  await expect.poll(()=>page.evaluate(()=>window.templarIntroPending)).toBe(false);
  await page.evaluate(()=>{window.templarIntroPending=true;window.TemplarAudio.refreshMenuMusic()});
  await page.locator('#frontEnter').tap();
  expect(downloads).toBe(0);
  await page.evaluate(()=>{window.templarIntroPending=false;window.TemplarAudio.refreshMenuMusic()});
  await expect.poll(()=>downloads).toBe(1);
  const state=()=>page.evaluate(()=>window.menuPlayback);
  await expect.poll(async()=> (await state()).starts).toBe(1);
  await page.evaluate(()=>window.TemplarAudio.setMuted(true));
  await expect.poll(async()=> (await state()).stops).toBe(1);
  await page.evaluate(()=>window.TemplarAudio.setMuted(false));
  await expect.poll(async()=> (await state()).starts).toBe(2);
  await page.evaluate(()=>document.getElementById('frontMenu').hidden=true);
  await expect.poll(async()=> (await state()).stops).toBe(2);
  await page.evaluate(()=>document.getElementById('frontMenu').hidden=false);
  await expect.poll(async()=> (await state()).starts).toBe(3);
  expect(downloads).toBe(1);
  expect(errors).toEqual([]);
});
