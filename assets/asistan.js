/*
 * Merakçık · Dijital İçerikler sayfa asistanı
 * Yalnızca sitenin kendi bilgilerinden ve yüklenen kaynaklardan (Ateizm-Deizm kitabı,
 * "Allah Ne Kadar Büyüktür" metni, sunumlar, senaryo ve video anlatımları) cevap verir.
 * Sunucu ya da yapay zekâ servisi kullanmaz; her şey tarayıcıda çalışır.
 */
(() => {
  if (window.MerakAsistan) return;
  const me = document.currentScript?.src || '';
  const root = me ? me.replace(/assets\/asistan\.js.*$/, '') : './';
  const R = p => root + p;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- Türkçe sadeleştirme ve kök bulma -------------------------------------------------
  const STOP = new Set('ve veya ile ama fakat ki de da mi mı mu mü bir bu şu o ne neden niçin nasıl niye hangi kim kaç mıdır midir mudur müdür nedir için gibi daha çok en her hiç ben sen biz siz onlar bana sana beni seni bize size olan olarak ise ya diye kadar sonra önce şey var yok mı ben benim senin bizim hakkında anlat anlatır söyle söyler acaba lütfen bana peki yani ne'.split(' ').map(w => norm(w)));
  function norm(s) {
    return String(s).toLocaleLowerCase('tr').replace(/[’'`´]/g, ' ').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');
  }
  const stem = w => w.length > 5 ? w.slice(0, 5) : w;
  const toks = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w)).map(stem);

  // ---- Site hakkında hazır cevaplar --------------------------------------------------------
  const FAQ = [
    { k: 'merak bahcesi nedir site amac ne ise yarar platform hakkinda', a: () => `Dijital İçerikler; din kültürü ve değerler konularını <b>kısa, görselli ve tek anlatıcılı videolarla</b> anlatan ücretsiz bir eğitim sitesidir. Her video bir soruyla başlar; izle, düşün, sınıfta paylaş. 🌱<br>${link('#k=nedir', 'Dijital İçerikler Nedir?')}` },
    { k: 'ucretsiz para ucret odeme uyelik kayit', a: () => `Dijital İçerikler <b>tamamen ücretsizdir</b>. Üyelik ya da kayıt gerekmez; öğretmen ve öğrenciler derste ve evde serbestçe kullanabilir. 💚` },
    { k: 'ders dersler dersim sinif sinifim sec hangi icerik uniteler', a: () => `Videolar <b>derslere göre</b> ayrılmıştır. Ana sayfadaki <b>“Dersini Seç”</b> bölümünden dersine dokun. 🎒<br>${link('#k=dersler', 'Dersler')}` },
    { k: 'indir indirilir indirme kaydet telefona bilgisayara mp4', a: () => `Her video kartında sarı <b>⬇ İndir</b> düğmesi var. Dokununca video (mp4) cihazına kaydedilir. Video sayfalarında da indirme düğmesi bulunur.` },
    { k: 'paylas paylasma gonder whatsapp link baglanti', a: () => `Video kartındaki mavi <b>↗ Paylaş</b> düğmesine dokun. Telefonda paylaşım menüsü açılır; bilgisayarda bağlantı panoya kopyalanır. 📤` },
    { k: 'yarisma kahoot oyun katil puan bilgi yarismasi', a: () => `Videoları izledikten sonra <b>Kahoot bilgi yarışmalarına</b> katılabilirsin! 🏆 “Yarışmaya Katıl” düğmesine dokun, Kahoot açılsın. Bağlantısı henüz eklenmeyen yarışmalar “Yakında” görünür.<br>${link('#k=yarisma', 'Yarışmalara git')}` },
    { k: 'yeni seri bolum yeni videolar bolumler', a: () => `En yeni video: <b>Tebeşir Çizdi Hocam</b> 🎬 Seri: <b>Allah Ne Kadar Büyüktür?</b> 4 bölümdür: Allah Ne Kadar Büyüktür?, İnsan ve Robot, Hizmetçimiz Dünya, Galaksiler ve Allahu Ekber. ✨<br>${link('#k=yeni', 'Yeni videoları aç')}` },
    { k: 'ogretmen ogretmenler alan ders sinifta kullan', a: () => `Öğretmenler için sağ üstte <b>“Öğretmen alanı”</b> var. Videoları derste açabilir, indirip internetsiz gösterebilir ya da öğrencilerle paylaşabilirsiniz.<br>${link('hikayeler/', 'Öğretmen alanı')}` },
    { k: 'altyazi ses sesi duyamiyorum hiz yavas hizli', a: () => `Videolar Türkçe altyazılıdır. Ses gelmiyorsa cihazının sesini ve sessiz modu kontrol et; oynatıcıdaki ayarlardan hızı değiştirebilirsin. 🔊` },
    { k: 'kisa bir dakika animasyon ayrintili anlatim saraydan dunyaya igneden kainata', a: () => `Ekstra içerikler: ${link('#k=short', '1 Dakikada İzle')} ${link('#k=animation', 'Animasyonlar')} ${link('#k=extended', 'Ayrıntılı Anlatımlar')} ${link('#k=common', 'Saraydan Dünyaya')} ${link('igneden-kainata/', 'İğneden Kâinata')}` },
    { k: 'kimsin adin ne sen kimsin asistan merakcik', a: () => `Ben <b>Merakçık</b>! 🌱 Dijital İçerikler'in küçük yardımcısıyım. Site hakkında ve Nazmi Bozoğlan'ın kitabı, sunumlar ve video metinleri hakkında sorularını cevaplarım. Cevaplarımı yalnızca bu kaynaklardan veririm.` },
    { k: 'kaynak kaynaklar nereden cevap veriyorsun yazar kitabi', a: () => `Cevaplarımı şu kaynaklardan veriyorum: <b>Ateizm-Deizm</b> kitabı (Nazmi Bozoğlan), <b>“Allah Ne Kadar Büyüktür”</b> metni, İnsan ile Güneş ve Scuti sunumları, senaryo metni ve video anlatımları. 📚` }
  ].map(f => ({ ...f, t: new Set(toks(f.k)) }));
  const SMALL = [
    [/^(selam|merhaba|mrb|slm|hey|iyi gunler|gunaydin|iyi aksamlar|selamun aleykum|selamunaleykum)\b/, () => `Merhaba! 👋 Ben Merakçık. Bana bir soru sor; site ya da kaynaklardaki konular hakkında yardımcı olayım.`],
    [/^(tesekkur|sagol|sag ol|eyvallah|cok guzel|super|harika)/, () => `Rica ederim! 🌼 Merak etmeye devam et.`],
    [/^(nasilsin|naber|ne haber)/, () => `Çok iyiyim, teşekkür ederim! 🌱 Sana nasıl yardım edebilirim?`]
  ];
  function link(h, t) { return `<a class="mba-link" href="${esc(/^(#|https?:)/.test(h) ? (h[0] === '#' ? R('index.html') + h : h) : R(h))}">${esc(t)} →</a>`; }

  // ---- Kaynak araması (BM25) -------------------------------------------------------------
  let KB = null, loading = null;
  function load() {
    if (KB) return Promise.resolve(KB);
    return loading ||= fetch(R('assets/asistan-kaynak.json?v=2')).then(r => r.json()).then(d => {
      const df = new Map(); let total = 0;
      d.items.forEach(it => { it.tk = toks(it.t); total += it.tk.length; it.tf = new Map(); it.tk.forEach(w => it.tf.set(w, (it.tf.get(w) || 0) + 1)); it.tf.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)); });
      d.df = df; d.avg = total / d.items.length; return KB = d;
    });
  }
  function search(q) {
    const qt = [...new Set(toks(q))]; if (!qt.length) return [];
    const N = KB.items.length, k1 = 1.4, b = .7;
    const idf = w => Math.log(1 + (N - (KB.df.get(w) || 0) + .5) / ((KB.df.get(w) || 0) + .5));
    return KB.items.map(it => {
      let s = 0, hit = 0;
      qt.forEach(w => { const f = it.tf.get(w) || 0; if (f) { hit++; s += idf(w) * f * (k1 + 1) / (f + k1 * (1 - b + b * it.tk.length / KB.avg)); } });
      if (it.s !== 'k') s *= 1.25; // kısa, öğrenci dostu kaynaklar öne çıksın
      return { it, s: s * (hit / qt.length), hit };
    }).filter(r => r.hit && r.hit >= Math.min(2, qt.length)).sort((a, b) => b.s - a.s);
  }
  function excerpt(it, q) {
    const qt = new Set(toks(q)), ss = it.t.match(/[^.!?…]+[.!?…]+["”’)]*|[^.!?…]+$/g) || [it.t];
    const sc = ss.map((s, i) => ({ i, s, v: toks(s).filter(w => qt.has(w)).length }));
    const best = sc.slice().sort((a, b) => b.v - a.v || a.i - b.i)[0].i;
    const pick = ss.slice(best, best + 3).join(' ').trim();
    return pick.length > 420 ? pick.slice(0, 400).replace(/\s\S*$/, '') + '…' : pick;
  }
  function cite(it) {
    if (it.s === 'k') return `📖 Ateizm-Deizm, Nazmi Bozoğlan${it.p ? ', s. ' + it.p : ''}`;
    if (it.s === 'v') return `🎬 Video anlatımı: ${KB.videos[it.v].title}`;
    if (it.s === 'u') return `🖼️ ${it.n}`;
    return `📄 ${KB.sources[it.s]}`;
  }
  function relatedVideo(q, top) {
    if (top.it.s === 'v') return KB.videos[top.it.v];
    const r = search(q).find(x => x.it.s === 'v' && x.s > top.s * .35);
    if (r) return KB.videos[r.it.v];
    const lib = (window.MERAK_VIDEO_LIBRARY?.videos || []).filter(v => v.format === 'single-narrator');
    const qt = new Set(toks(q)); let best = null, bv = 0;
    lib.forEach(v => { const n = toks(v.title + ' ' + (v.topic || '')).filter(w => qt.has(w)).length; if (n > bv) { bv = n; best = v; } });
    return bv >= 2 && best ? { title: best.title, lib: best } : null;
  }

  // ---- Arayüz ----------------------------------------------------------------------------
  const FACE = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 14c-2-7-9-11-16-9 1 7 7 12 15 11" fill="#43c463"/><path d="M32 14c2-7 9-11 16-9-1 7-7 12-15 11" fill="#2fa84f"/><path d="M32 16v6" stroke="#2f8f45" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="40" r="20" fill="#ffd66b"/><circle cx="32" cy="40" r="20" fill="url(#mbaG)"/><defs><radialGradient id="mbaG" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#ffc53d" stop-opacity=".0"/></radialGradient></defs><ellipse cx="25" cy="38" rx="3.2" ry="4" fill="#3b2a4d"/><ellipse cx="39" cy="38" rx="3.2" ry="4" fill="#3b2a4d"/><circle cx="26.2" cy="36.6" r="1.2" fill="#fff"/><circle cx="40.2" cy="36.6" r="1.2" fill="#fff"/><ellipse cx="20" cy="45" rx="3.4" ry="2.2" fill="#ff8fa3" opacity=".7"/><ellipse cx="44" cy="45" rx="3.4" ry="2.2" fill="#ff8fa3" opacity=".7"/><path d="M27 46c2.6 3 7.4 3 10 0" stroke="#3b2a4d" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
  const CHIPS = ['Dijital İçerikler nedir?', 'Allah ne kadar büyüktür?', 'Güneş neden patlamıyor?', 'İnsan ile robotun farkı ne?', 'Dünya ne kadar hızlı dönüyor?', 'Yarışmaya nasıl katılırım?', 'Video nasıl indirilir?'];

  function mount() {
    if (document.querySelector('.mba')) return;
    if (!document.querySelector('link[data-mba]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = R('assets/asistan.css?v=1'); l.dataset.mba = ''; document.head.append(l); }
    const w = document.createElement('div'); w.className = 'mba';
    w.innerHTML = `<div class="mba-hint" hidden>Merhaba! Bir sorun mu var? 🌼</div>
<button type="button" class="mba-fab" aria-expanded="false" aria-controls="mba-panel" aria-label="Merakçık asistanını aç">${FACE}<span class="mba-fab-dot" aria-hidden="true"></span></button>
<section class="mba-panel" id="mba-panel" role="dialog" aria-modal="false" aria-labelledby="mba-title" hidden>
 <header class="mba-head"><span class="mba-avatar">${FACE}</span><span><b id="mba-title">Merakçık</b><small>Dijital İçerikler asistanı</small></span><button type="button" class="mba-close" aria-label="Asistanı kapat">✕</button></header>
 <div class="mba-log" aria-live="polite"></div>
 <div class="mba-chips"></div>
 <form class="mba-form"><input type="text" name="q" maxlength="200" autocomplete="off" placeholder="Sorunu yaz…" aria-label="Sorunu yaz"><button type="submit" aria-label="Gönder"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z" fill="currentColor"/></svg></button></form>
 <p class="mba-note">Cevaplar yalnızca site bilgileri ve yüklenen kaynaklardan verilir.</p>
</section>`;
    document.body.append(w);
    const fab = w.querySelector('.mba-fab'), panel = w.querySelector('.mba-panel'), log = w.querySelector('.mba-log'), form = w.querySelector('.mba-form'), input = form.q, chips = w.querySelector('.mba-chips'), hint = w.querySelector('.mba-hint');
    chips.innerHTML = CHIPS.map(c => `<button type="button">${esc(c)}</button>`).join('');
    let greeted = false;
    const say = (html, who = 'bot') => { const m = document.createElement('div'); m.className = 'mba-msg is-' + who; m.innerHTML = who === 'bot' ? `<span class="mba-mini">${FACE}</span><div>${html}</div>` : `<div>${esc(html)}</div>`; log.append(m); log.scrollTop = log.scrollHeight; return m; };
    const open = v => {
      panel.hidden = !v; fab.setAttribute('aria-expanded', v); w.classList.toggle('is-open', v); hint.hidden = true;
      try { localStorage.setItem('mba-seen', '1'); } catch (e) {}
      if (v) { if (!greeted) { greeted = true; say(`Merhaba, ben <b>Merakçık</b>! 🌱 Site hakkında ya da kitap, sunum ve videolardaki konular hakkında bana soru sorabilirsin.`); } load().catch(() => {}); setTimeout(() => input.focus({ preventScroll: true }), 60); }
      else fab.focus({ preventScroll: true });
    };
    fab.onclick = () => open(panel.hidden);
    w.querySelector('.mba-close').onclick = () => open(false);
    w.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) open(false); });
    chips.onclick = e => { const b = e.target.closest('button'); if (b) ask(b.textContent); };
    form.onsubmit = e => { e.preventDefault(); const q = input.value.trim(); if (q) { input.value = ''; ask(q); } };
    log.addEventListener('click', e => { const m = e.target.closest('[data-more]'); if (m) { m.parentElement.querySelector('.mba-full').hidden = false; m.remove(); } });
    try { if (!localStorage.getItem('mba-seen')) setTimeout(() => { if (panel.hidden) hint.hidden = false; }, 2500); } catch (e) {}
    hint.onclick = () => open(true);

    async function ask(q) {
      say(q, 'me');
      const typing = say('<span class="mba-typing"><i></i><i></i><i></i></span>');
      let html;
      try { html = await answer(q); } catch (e) { html = 'Şu an kaynaklarıma ulaşamadım. İnternet bağlantını kontrol edip tekrar dener misin? 🙏'; }
      await new Promise(r => setTimeout(r, 350));
      typing.querySelector('div').innerHTML = html; log.scrollTop = log.scrollHeight;
    }
  }

  async function answer(q) {
    const n = norm(q).trim();
    for (const [re, f] of SMALL) if (re.test(n)) return f();
    const g = n.match(/\b(5|6|7|8|9|10|11|12)\s*\.?\s*sinif/);
    if (g) return `Videolar derslere göre ayrılmıştır; ${g[1]}. sınıf videoları ${+g[1] < 9 ? 'ortaokul' : 'lise'} <b>Din Kültürü ve Ahlak Bilgisi</b> dersinde. 🎒<br>${link('#k=ders-din-' + (+g[1] < 9 ? 'ortaokul' : 'lise'), 'Dersi aç')} ${link('#k=dersler', 'Tüm dersler')}`;
    const qt = toks(q);
    let faq = null, fs = 0;
    FAQ.forEach(f => { const s = qt.filter(w => f.t.has(w)).length; if (s > fs) { fs = s; faq = f; } });
    await load();
    const res = search(q), top = res[0];
    const docStrong = top && top.hit >= 2;
    const siteQ = /(indir|paylas|yarism|kahoot|\bsite|uyelik|ucret|altyazi|ogretmen alan|nasil kullan)/.test(n);
    if (faq && (fs >= 2 || !docStrong || siteQ)) return faq.a();
    if (!top) return `Bu soruyu kaynaklarımda bulamadım. 🌱 Başka kelimelerle sormayı dene; örneğin <i>“Güneş neden patlamıyor?”</i> ya da <i>“Dünya’nın hızı”</i>.`;
    const parts = [top];
    const jac = (a, b) => { const A = new Set(a.tk), B = new Set(b.tk); let n = 0; A.forEach(w => B.has(w) && n++); return n / (A.size + B.size - n || 1); };
    const second = res.slice(1, 12).find(r => r.it.s !== top.it.s && r.s > top.s * .7 && jac(r.it, top.it) < .3);
    if (second) parts.push(second);
    const vid = relatedVideo(q, top);
    return parts.map(r => `<blockquote>${esc(excerpt(r.it, q))}</blockquote><small class="mba-cite">${esc(cite(r.it))}</small>`).join('')
      + (top.it.t.length > excerpt(top.it, q).length + 40 ? `<div><button type="button" class="mba-more" data-more>Devamını oku</button><blockquote class="mba-full" hidden>${esc(top.it.t)}</blockquote></div>` : '')
      + (vid ? (vid.path ? `<p class="mba-vid">🎬 İlgili video: ${link(vid.path, vid.title)}</p>` : window.MerakVideos?.link?.(vid.lib.id) ? `<p class="mba-vid">🎬 İlgili video: <a class="mba-link" href="${esc(window.MerakVideos.link(vid.lib.id))}">${esc(vid.title)} →</a></p>` : '') : '');
  }

  window.MerakAsistan = { answer: q => load().then(() => answer(q)), norm };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
