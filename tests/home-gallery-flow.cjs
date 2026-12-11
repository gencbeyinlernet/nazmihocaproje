// Ana sayfa izleme akışı: Hemen izle, izlemeye devam et, sıradaki video geri sayımı, rastgele video, sayaç.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');
const S=fs.mkdtempSync(path.join(os.tmpdir(),'akis-'));
execFileSync('ffmpeg',['-y','-v','error','-f','lavfi','-i','testsrc=size=640x360:rate=25','-f','lavfi','-i','sine=frequency=440','-t','20','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',S+'/fixture20.mp4']);
require('./helpers/audio-harness.cjs')(async({page,base,errors})=>{
const mp4=fs.readFileSync(S+'/fixture20.mp4');
await page.route(/\.mp4/,r=>r.fulfill({status:200,contentType:'video/mp4',body:mp4,headers:{'Access-Control-Allow-Origin':'*'}}));
await page.setViewportSize({width:390,height:844});await page.goto(base+'#k=all');await page.waitForSelector('.hg-row');
assert.equal(await page.locator('.mb-page-head .journey-primary').count(),1);
await page.click('.mb-page-head [data-hg-start]');await page.waitForSelector('#hg-player[open]');
const t1=await page.locator('#hg-player-title').innerText();console.log('başladı:',t1);
assert.equal(await page.locator('.hg-q').count(),6);
// yarıda bırak → izlemeye devam et
await page.locator('#hg-player video').evaluate(v=>new Promise(r=>{v.muted=true;v.playbackRate=8;v.play();const c=()=>{if(v.currentTime>9){v.pause();r()}else setTimeout(c,50)};c()}));
await page.waitForTimeout(300);await page.click('[data-hg-close]');
await page.waitForSelector('.hg-row.is-continue');console.log('devam satırı:',await page.locator('.hg-row.is-continue .hg-card strong').first().innerText());
assert(await page.locator('.hg-row.is-continue .hg-progress').count()>=1);
// sona sar → sıradaki geri sayımı ve otomatik geçiş
await page.click('.hg-row.is-continue .hg-card');await page.waitForSelector('#hg-player[open]');
await page.locator('#hg-player video').evaluate(v=>{v.muted=true;v.playbackRate=16;return v.play()});
await page.waitForSelector('.hg-upnext:not([hidden])',{timeout:8000});console.log('geri sayım:',(await page.locator('.hg-upnext strong').innerText()));
await page.screenshot({path:S+'/akis-upnext.png'});
await page.waitForFunction(t=>document.querySelector('#hg-player-title').textContent!==t,t1,{timeout:9000});
console.log('otomatik geçti:',await page.locator('#hg-player-title').innerText());
await page.locator('.hg-queue').scrollIntoViewIfNeeded();await page.screenshot({path:S+'/akis-kuyruk.png'});
await page.click('[data-hg-close]');
await page.waitForFunction(()=>document.querySelector('[data-hg-watched]').textContent.includes('izledin'));console.log('sayaç:',await page.locator('[data-hg-watched]').innerText());
assert(await page.locator('.hg-seen').count()>=1);
await page.click('.hg-random');await page.waitForSelector('#hg-player[open]');console.log('rastgele:',await page.locator('#hg-player-title').innerText());await page.click('[data-hg-close]');
for(const w of [320,390,768,1440]){await page.setViewportSize({width:w,height:900});assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'taşma '+w);}
await page.setViewportSize({width:390,height:844});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(800);await page.screenshot({path:S+'/akis-hero.png'});
await page.setViewportSize({width:1440,height:900});await page.waitForTimeout(500);await page.screenshot({path:S+'/akis-hero-desk.png'});
assert.deepEqual(errors,[]);console.log('PASS: home gallery flow: start, continue watching, up-next countdown and autoplay, watched counter and badges, random video, 320–1440px.');}).catch(e=>{console.error(e);process.exitCode=1});
