const assert=require('node:assert/strict');
require('./helpers/audio-harness.cjs')(async({page:p,base,errors,missing})=>{
 await p.goto(base);assert.equal(await p.locator('.mb-quiz-banner[href="#k=yarisma"]').count(),1);assert.equal(await p.locator('.mb-foot-links a[href="#k=yarisma"]').count(),1);
 await p.click('.mb-quiz-banner');await p.waitForSelector('.mb-quiz-head');
 assert.equal(await p.locator('.mb-quiz-card').count(),12);assert.equal(await p.locator('.mb-quiz-card .is-soon').count(),12,'boş bağlantılar Yakında görünür');
 assert.equal(await p.locator('a.mb-vb-quiz').count(),0);
 await p.goto(base+'#k=ders-fen');assert((await p.locator('.mb-quiz-strip').innerText()).includes('Fen'));
 await p.goto(base+'#k=yeni');assert.equal(await p.locator('.mb-new-card .mb-vb-quiz').count(),5);
 // Bağlantı eklenince düğme Kahoot'u yeni sekmede açar; güvensiz bağlantı kabul edilmez.
 await p.evaluate(()=>{MERAK_YARISMALAR[0].link='https://kahoot.it/challenge/123';MERAK_YARISMALAR[1].link='javascript:alert(1)';location.hash='#k=yarisma';});
 await p.waitForSelector('.mb-quiz-card.is-live');
 assert.equal(await p.locator('.mb-quiz-card.is-live').count(),1);
 const a=p.locator('.mb-quiz-card.is-live a.mb-vb-quiz');assert.equal(await a.getAttribute('href'),'https://kahoot.it/challenge/123');assert.equal(await a.getAttribute('target'),'_blank');assert.equal(await a.getAttribute('rel'),'noopener');
 assert((await p.locator('.mb-count').innerText()).includes('1'));
 for(const w of [320,390,1280]){await p.setViewportSize({width:w,height:800});assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'taşma '+w);}
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS: Kahoot yarışma sayfası, ana sayfa bandı, sınıf ve yeni video düğmeleri, Yakında durumu, güvenli bağlantı ve üç genişlik.');
});
