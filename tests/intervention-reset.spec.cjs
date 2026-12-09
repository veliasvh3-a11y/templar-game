const { test, expect } = require('@playwright/test');

for (const mode of ['Continue', 'Restart']) {
  test('celestial intervention: '+mode+' from a used checkpoint', async ({page}) => {
    await page.route('**/assets/intro/**', route => route.fulfill({status:404,body:''}));
    await page.addInitScript(() => {
      localStorage.setItem('templar-save-v2', JSON.stringify({
        unlocked:1, usedInterventions:{1:true},
        checkpoints:{1:{attempt:'used-attempt',phase:'deploy',wave:3,hp:80,
          coins:0,earned:0,runSeed:42,runTime:100,defeated:40,supportHealth:{}}}
      }));
    });
    await page.goto('/?qa=1');
    await page.locator('#frontEnter').click();
    await page.locator('#front'+mode).click();
    const snapshot = await page.evaluate(() => ({
      used:window.templarQA.state().interventionUsed,
      persisted:window.templarQA.profile().usedInterventions[1] === true,
      attempt:window.templarQA.state().attempt,
      wave:window.templarQA.state().wave
    }));
    expect(snapshot.used).toBe(mode==='Continue');
    expect(snapshot.persisted).toBe(mode==='Continue');
    if(mode==='Continue'){
      expect(snapshot.attempt).toBe('used-attempt');
      expect(snapshot.wave).toBe(3);
    }else{
      expect(snapshot.attempt).not.toBe('used-attempt');
      expect(snapshot.wave).toBe(1);
    }
  });
}
