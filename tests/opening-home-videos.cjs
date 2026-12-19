// Ana sayfa (referans düzen): logo, banner, sınıf kutuları, ekstra içerikler; kutular kategori sayfası açar.
const assert=require('node:assert/strict');
require('./helpers/audio-harness.cjs')(async({page,base,errors,missing})=>{
 await page.goto(base);await page.waitForSelector('.mb-ders');
 assert.equal(await page.locator('[data-intro-player]').count(),0,'öne çıkan videolar kaldırıldı');
 assert.equal(await page.locator('.home-gallery').count(),0,'ana sayfada galeri yok');
 assert.equal(await page.locator('.mb-ders').count(),7);assert.equal(await page.locator('#videolar .mb-vcard').count(),await page.evaluate(()=>{const M=window.MerakIntroSeries;return new Set([...M.newItems,...M.openingItems].map(v=>(v.path||'').split('/')[1]||v.id)).size}));assert.equal(await page.locator('.mb-purpose').count(),1,'akıllı tahta amaç notu');
 assert(await page.locator('.mb-banner .mb-slide').count()>=3);assert.equal(await page.locator('.mb-slide.is-on').count(),1);
 const first=await page.locator('.mb-slide.is-on').getAttribute('href');await page.click('.mb-arrow.is-next');assert.notEqual(await page.locator('.mb-slide.is-on').getAttribute('href'),first);
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:1000});assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'taşma '+width);}
 // Sınıf kutusu → kategori sayfası
 await page.click('.mb-ders[href="#k=ders-din-ortaokul"]');await page.waitForSelector('.mb-page-head h1');
 assert.equal(await page.locator('.mb-page-head h1').innerText(),'Din Kültürü ve Ahlak Bilgisi');
 const din=await page.evaluate(()=>{const M=window.MerakIntroSeries,K=window.MERAK_DERSLER.kaynakVideolar;return new Set([...M.newItems,...M.openingItems].map(v=>(v.path||'').split('/')[1]||v.id).filter(k=>(K[k]||[]).includes('din-ortaokul'))).size});const n=+(await page.locator('.mb-count b').innerText());assert.equal(n,din);
 for(const width of [320,390,1440]){await page.setViewportSize({width,height:1000});assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'kategori taşma '+width);}
 assert.equal(await page.locator('.mb-cat .mb-new-card').count(),din);
 await page.click('.mb-back');await page.waitForSelector('.mb-ders');assert.equal(await page.locator('.mb-page-head').count(),0);
 // Tüm videolar: yalnız kaynak videolar
 await page.goto(base+'#k=all');await page.waitForSelector('.mb-page-head h1');assert.equal(await page.locator('.mb-cat .mb-vcard').count(),await page.evaluate(()=>{const M=window.MerakIntroSeries;return new Set([...M.newItems,...M.openingItems].map(v=>(v.path||'').split('/')[1]||v.id)).size}));
 // Yeni videolar
 await page.goto(base+'#k=yeni');await page.waitForSelector('.mb-page-head h1');const yeni=await page.locator('.mb-cat .mb-new-card').count();assert.equal(yeni,await page.evaluate(()=>window.MerakIntroSeries.newItems.length));
 assert((await page.locator('.mb-cat .mb-new-card a.mb-vthumb').first().getAttribute('href')).includes(''+(await page.evaluate(()=>window.MerakIntroSeries.newItems[0].path))+''));
 assert.equal(await page.locator('.mb-cat .mb-vb-dl').count(),yeni);
 // Bilgi sayfaları
 await page.goto(base+'#k=nedir');await page.waitForSelector('.mb-steps');assert.equal(await page.locator('.mb-steps article').count(),3);
 await page.goto(base+'#k=dersler');await page.waitForSelector('.mb-ders');assert.equal(await page.locator('.mb-ders').count(),7);assert.equal(await page.locator('.mb-kademe').count(),2);
 await page.goto(base);assert.equal(await page.locator('#journey-start').count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS: reference-style homepage (banner, 7 subject tiles, 6 extra contents, no featured videos), category pages with counts and 3-column cards, new videos, about/class pages, 320–1440px.');
}).catch(e=>{console.error(e);process.exitCode=1});
