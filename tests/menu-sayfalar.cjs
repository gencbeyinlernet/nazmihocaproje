// Üst menü: Dersler açılır menüsü, Öğrenci Soruları, Görüş ve Öneriler, İçerik Gönder.
const assert=require('node:assert/strict');
require('./helpers/audio-harness.cjs')(async({page:p,base,errors,missing})=>{
 await p.goto(base);await p.waitForSelector('.mb-ders');
 const nav=await p.locator('.journey-header nav').innerText();
 for(const t of ['Dersler','Öğrenci Soruları','Görüş ve Öneriler','İçerik Gönder','İletişim'])assert(nav.includes(t),t);
 assert(nav.indexOf('Dersler')<nav.indexOf('Öğrenci Soruları')&&nav.indexOf('Öğrenci Soruları')<nav.indexOf('Görüş')&&nav.indexOf('Görüş')<nav.indexOf('İçerik'),'menü sırası');
 // Dersler açılır menüsü
 assert(await p.locator('#mb-dd-menu').isHidden());await p.click('.mb-dd-btn');assert(await p.locator('#mb-dd-menu').isVisible());
 assert.equal(await p.locator('.mb-dd-btn').getAttribute('aria-expanded'),'true');assert.equal(await p.locator('#mb-dd-menu .mb-dd-group').count(),2);
 await p.keyboard.press('Escape');assert(await p.locator('#mb-dd-menu').isHidden());
 await p.click('.mb-dd-btn');await p.click('#mb-dd-menu a[href="#k=ders-fen"]');await p.waitForSelector('.mb-ders-head');assert(await p.locator('#mb-dd-menu').isHidden());
 assert.equal(await p.locator('.mb-page-head h1').innerText(),'Fen Bilimleri');assert(await p.locator('.mb-dd-btn.is-active').count());
 // Öğrenci soruları: kaynaklı cevap, arama
 await p.click('.mb-nav-sq');await p.waitForSelector('.mb-sq');const n=await p.locator('.mb-sq').count();assert(n>=50);
 await p.locator('#soru-ateizm summary').click();assert((await p.locator('#soru-ateizm .mb-sq-src').innerText()).includes('Ateizm-Deizm kitabı'));
 await p.fill('.mb-sq-tools input','robot');const r=await p.locator('.mb-sq:visible').count();assert(r>=1&&r<n);
 await p.fill('.mb-sq-tools input','zzzz');assert(await p.locator('.mb-sq-empty').isVisible());
 // Görüş ve öneriler
 await p.click('.mb-nav-gr');await p.waitForSelector('[data-form=gorus]');assert.equal(await p.locator('.mb-seg input[name=konu]').count(),4);
 // İçerik gönder: komisyon notu, telif/izin zorunlu
 await p.click('.mb-nav-ic');await p.waitForSelector('[data-form=icerik]');
 assert((await p.locator('.mb-commission').innerText()).includes('komisyon tarafından incelenecek'));
 assert(await p.locator('[data-eser]').isHidden());await p.click('text=Başkasının içeriği (izinli)');assert(await p.locator('[data-eser]').isVisible());
 await p.fill('input[name=ad]','Ayşe');await p.fill('input[name=eser]','Hazırlayan: X, izin alındı');await p.fill('input[name=baslik]','Güneş');await p.fill('input[name=baglanti]','https://ornek.com/v');
 await p.fill('textarea[name=mesaj]','Güneş hakkında kısa bir video.');await p.fill('input[name=eposta]','a@b.co');await p.click('.mb-send');
 assert((await p.locator('.mb-form-msg').innerText()).includes('Telif'));
 await p.check('input[name=telif]');await p.click('.mb-send');assert((await p.locator('.mb-form-msg').innerText()).includes('Komisyon'));
 await p.check('input[name=komisyon]');await p.click('.mb-send');assert((await p.locator('.mb-form-msg').innerText()).includes('yakında'));
 // Nedir sayfasında amaç notu
 await p.goto(base+'#k=nedir');await p.waitForSelector('.mb-purpose-line');assert((await p.locator('.mb-purpose-line').innerText()).includes('akıllı tahta'));
 for(const k of ['sorular','gorus','icerik-gonder'])for(const width of [320,390,1440]){await p.setViewportSize({width,height:900});await p.goto(base+'#k='+k);await p.waitForTimeout(150);assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'taşma '+k+' '+width);}
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS: subject dropdown, student questions, feedback and content submission pages with commission note, purpose note.');
}).catch(e=>{console.error(e);process.exitCode=1});
