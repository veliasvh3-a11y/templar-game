const {test,expect}=require('@playwright/test');
test('flight MP3 loops, pauses, resumes and restarts',async({page})=>{
  await page.route('**/assets/intro/**',r=>r.fulfill({status:404,body:''}));
  let requests=0;
  await page.route('**/assets/soundtrack/Minijuego.mp3',r=>{
    requests++;
    const n=16000,b=Buffer.alloc(44+n*2);
    b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
    b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
    b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);
    b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
    return r.fulfill({contentType:'audio/wav',body:b});
  });
  await page.addInitScript(()=>{
    window.flightStarts=[];
    const p=AudioBufferSourceNode.prototype,original=p.start;
    p.start=function(...args){if(this.loop&&this.buffer?.duration===2)window.flightStarts.push(args[1]||0);return original.apply(this,args)};
  });
  await page.goto('/?qa=1');
  await page.locator('#frontEnter').click();
  await page.evaluate(async()=>{await TemplarAudio.unlock();TemplarAudio.setMuted(false);TemplarAudio.setFlight(true)});
  const playing=()=>page.evaluate(()=>TemplarAudio.flight.playing);
  await expect.poll(playing).toBe(true);
  expect(requests).toBe(1);
  expect(await page.evaluate(()=>window.flightStarts)).toEqual([0]);
  await page.evaluate(()=>TemplarAudio.setPaused(true));
  await expect.poll(playing).toBe(false);
  await page.evaluate(()=>TemplarAudio.setPaused(false));
  await expect.poll(playing).toBe(true);
  await page.evaluate(()=>{TemplarAudio.setFlight(false);TemplarAudio.setFlight(true)});
  await expect.poll(()=>page.evaluate(()=>window.flightStarts.length)).toBe(3);
  expect(await page.evaluate(()=>window.flightStarts[2])).toBe(0);
  await page.evaluate(()=>TemplarAudio.setFlight(false));
  await expect.poll(playing).toBe(false);
  expect(requests).toBe(1);
});
