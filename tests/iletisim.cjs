const assert=require('node:assert/strict');
require('./helpers/audio-harness.cjs')(async({page:p,base,errors,missing})=>{
 await p.goto(base);assert.equal(await p.locator('.mb-contact-banner[href="#k=iletisim"]').count(),1);assert.equal(await p.locator('.mb-nav-contact').count(),1);assert.equal(await p.locator('.mb-foot-contact').count(),1);
 await p.click('.mb-contact-banner');await p.waitForSelector('.mb-contact-form');
 assert.equal(await p.locator('.mb-seg input[name=rol]').count(),4);
 await p.fill('textarea[name=mesaj]','kısa');await p.click('.mb-send');assert((await p.locator('.mb-form-msg').innerText()).includes('en az 10'));
 await p.fill('textarea[name=mesaj]','Videolar çok güzel, teşekkürler.');await p.click('.mb-send');assert((await p.locator('.mb-form-msg').innerText()).includes('yakında'),'adres yokken dürüst uyarı');
 // E-posta ayarlanınca mailto ile hazır mesaj açılır
 await p.evaluate(()=>{MERAK_ILETISIM.eposta='ornek@ornek.com';location.hash='#k=all';});await p.waitForTimeout(100);await p.evaluate(()=>location.hash='#k=iletisim');await p.waitForSelector('.mb-contact-form');
 assert.equal(await p.locator('.mb-contact-card a[href="mailto:ornek@ornek.com"]').count(),1);
 await p.check('.mb-seg input[value=Öğretmen]',{force:true});await p.fill('textarea[name=mesaj]','Sınıfta kullanmak istiyorum, nasıl indirebilirim?');
 await p.click('.mb-send');await p.waitForTimeout(300);assert((await p.locator('.mb-form-msg').innerText()).includes('E-posta uygulamanız'));
 for(const w of [320,390,1280]){await p.setViewportSize({width:w,height:800});assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'taşma '+w);}
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS: iletişim sayfası, ana sayfa bandı, menü ve alt bilgi bağlantıları, doğrulama, adres yokken uyarı, e-posta ile gönderim ve üç genişlik.');
});
