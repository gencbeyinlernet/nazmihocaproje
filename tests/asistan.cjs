const assert=require('node:assert/strict');
require('./helpers/audio-harness.cjs')(async({page:p,base,errors,missing})=>{
 for(const [w,h] of [[1280,800],[390,844]]){
  await p.setViewportSize({width:w,height:h});await p.goto(base);await p.waitForSelector('.mba-fab');
  assert(await p.locator('.mba-fab').isVisible(),'asistan düğmesi görünür '+w);
  const r=await p.locator('.mba-fab').boundingBox();assert(r.x+r.width<=w&&r.x>w/2&&r.y>h/2,'sağ altta '+w);
  await p.click('.mba-fab',{force:true});assert(await p.locator('.mba-panel').isVisible());
  await p.fill('.mba-form input','Güneş neden patlamıyor?');await p.press('.mba-form input','Enter');
  await p.waitForFunction(()=>document.querySelectorAll('.mba-msg.is-bot blockquote').length>0);
  assert(/Güneş/.test(await p.locator('.mba-msg.is-bot').last().innerText()));
  assert(!await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),'taşma '+w);
  await p.keyboard.press('Escape');assert(await p.locator('.mba-panel').isHidden());
 }
 const a=async q=>(await p.evaluate(q=>MerakAsistan.answer(q),q)).replace(/<[^>]+>/g,' ');
 assert((await a('deizm nedir')).includes('Ateizm-Deizm'),'kitaptan sayfa kaynağıyla cevap');
 assert((await a('Video nasıl indirilir?')).includes('İndir'));
 assert((await a('Yarışmaya nasıl katılırım?')).includes('Kahoot'));
 assert((await a('futbol maçı kaç kaç bitti')).includes('bulamadım'),'kaynak dışı soruya uydurma cevap yok');
 await p.goto(base+'flow-hazirlik/insan/video.html');await p.waitForSelector('.mba-fab');assert(await p.locator('.mba-fab').isVisible(),'video sayfasında da var');
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);console.log('PASS: Merakçık asistanı sağ altta (masaüstü+mobil), kaynaklardan alıntılı cevap, site soruları, kaynak dışı soruda dürüst cevap, video sayfasında görünür.');
});
