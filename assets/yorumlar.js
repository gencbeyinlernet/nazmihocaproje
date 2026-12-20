/*
 * DİJİTAL İÇERİKLER · VİDEO YORUMLARI (ön yüz)
 * Her video sayfasında <section data-yorumlar data-video="ID"> alanını doldurur.
 * Yorumlar gencbeyinler.net üzerindeki yorum/api.php'de saklanır.
 */
(() => {
  'use strict';
  const API = window.MERAK_YORUM_API || 'https://gencbeyinler.net/merakbahcesi/yorum/api.php';
  const kutu = document.querySelector('[data-yorumlar]');
  if (!kutu) return;
  const video = (kutu.dataset.video || '').toLowerCase();
  if (!/^[a-z0-9-]{2,60}$/.test(video)) return;

  const css = `.yr{margin:28px 0}.yr h2{display:flex;align-items:center;gap:10px}.yr h2 small{font-size:15px;font-weight:600;color:#5e7478;background:#eef3f1;border-radius:999px;padding:2px 12px}
.yr form{display:grid;gap:12px;padding:20px}.yr label{display:grid;gap:6px;font-size:15px;font-weight:650;color:#29474b}
.yr input,.yr textarea{font:inherit;font-size:17px;border:1px solid #cadad6;border-radius:12px;padding:10px 14px;background:#fff;color:#173e43;width:100%}
.yr textarea{min-height:110px;resize:vertical}.yr input:focus,.yr textarea:focus{outline:3px solid #d29a35;outline-offset:2px}
.yr .yr-alt{display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between}.yr .yr-say{font-size:14px;color:#5e7478}
.yr .yr-durum{font-size:15px;margin:0;min-height:1.4em}.yr .yr-durum.hata{color:#b3261e}.yr .yr-durum.ok{color:#1d7a46}
.yr ol{list-style:none;margin:16px 0 0;padding:0;display:grid;gap:12px}.yr li{background:#fff;border:1px solid #dce5df;border-radius:16px;padding:14px 18px}
.yr .yr-ust{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin-bottom:4px}.yr .yr-ad{font-weight:700;color:#173e43}.yr .yr-zaman{font-size:13px;color:#7a8d90}
.yr .yr-metin{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.yr .yr-bos{color:#5e7478;font-size:16px}.yr .yr-tuzak{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  kutu.classList.add('yr');
  kutu.innerHTML = `<h2>Yorumlar <small data-yr-sayi>…</small></h2>
<div class="card"><form novalidate>
<label>Adınız <span class="yr-say">(isteğe bağlı)</span><input name="ad" maxlength="40" autocomplete="nickname" placeholder="Misafir"></label>
<label>Yorumunuz<textarea name="yorum" maxlength="1500" required placeholder="Video hakkındaki görüşünüzü, düzeltme önerinizi yazın…"></textarea></label>
<div class="yr-tuzak" aria-hidden="true"><label>Site<input name="site" tabindex="-1" autocomplete="off"></label></div>
<div class="yr-alt"><span class="yr-say" data-yr-kalan>1500 karakter</span><button class="button primary" type="submit">Yorumu gönder</button></div>
<p class="yr-durum" role="status" aria-live="polite"></p>
<p class="yr-say" style="margin:0">Yorumlar bu sayfada herkese açık görünür. Kişisel bilgi (telefon, adres) yazmayın.</p>
</form></div>
<ol data-yr-liste aria-label="Yorum listesi"></ol>`;

  const form = kutu.querySelector('form');
  const liste = kutu.querySelector('[data-yr-liste]');
  const sayi = kutu.querySelector('[data-yr-sayi]');
  const durum = kutu.querySelector('.yr-durum');
  const kalan = kutu.querySelector('[data-yr-kalan]');
  const ta = form.elements.yorum;
  const btn = form.querySelector('button');

  const tarih = z => { try { return new Date(z).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  const yaz = (m, tur) => { durum.textContent = m; durum.className = 'yr-durum' + (tur ? ' ' + tur : ''); };

  function ciz(yorumlar) {
    liste.textContent = '';
    sayi.textContent = String(yorumlar.length);
    if (!yorumlar.length) {
      const li = document.createElement('li'); li.className = 'yr-bos'; li.textContent = 'Henüz yorum yok. İlk yorumu siz yazın.'; liste.appendChild(li); return;
    }
    yorumlar.slice().reverse().forEach(y => {
      const li = document.createElement('li');
      const ust = document.createElement('div'); ust.className = 'yr-ust';
      const ad = document.createElement('span'); ad.className = 'yr-ad'; ad.textContent = y.ad || 'Misafir';
      const zm = document.createElement('time'); zm.className = 'yr-zaman'; zm.dateTime = y.zaman || ''; zm.textContent = tarih(y.zaman);
      const p = document.createElement('p'); p.className = 'yr-metin'; p.textContent = y.yorum || '';
      ust.append(ad, zm); li.append(ust, p); liste.appendChild(li);
    });
  }

  async function yukle() {
    try {
      const r = await fetch(API + '?video=' + encodeURIComponent(video), { cache: 'no-store' });
      if (!r.ok) throw 0;
      const d = await r.json();
      ciz(Array.isArray(d.yorumlar) ? d.yorumlar : []);
    } catch {
      sayi.textContent = '–';
      liste.textContent = '';
      const li = document.createElement('li'); li.className = 'yr-bos'; li.textContent = 'Yorumlar şu an yüklenemedi. Biraz sonra sayfayı yenileyin.'; liste.appendChild(li);
    }
  }

  ta.addEventListener('input', () => { kalan.textContent = (1500 - ta.value.length) + ' karakter'; });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const metin = ta.value.trim();
    if (metin.length < 3) { yaz('Yorum en az 3 karakter olmalı.', 'hata'); ta.focus(); return; }
    btn.disabled = true; yaz('Gönderiliyor…');
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video, ad: form.elements.ad.value.trim(), yorum: metin, site: form.elements.site.value }) });
      let d = null; try { d = await r.json(); } catch {}
      if (!r.ok) throw new Error(d && d.hata ? d.hata : 'Yorum gönderilemedi. Bağlantınızı kontrol edin.');
      ta.value = ''; kalan.textContent = '1500 karakter';
      yaz('Teşekkürler, yorumunuz eklendi.', 'ok');
      await yukle();
    } catch (err) {
      yaz(err && err.message ? err.message : 'Yorum gönderilemedi.', 'hata');
    } finally { btn.disabled = false; }
  });

  yukle();
})();
