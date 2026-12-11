/*
 * Dijital İçerikler · form sayfaları: İletişim, Görüş ve Öneriler, İçerik Gönder.
 * Gönderim yeri assets/iletisim-ayarlari.js dosyasından okunur (e-posta ya da form servisi).
 */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const seg = (name, opts, label) => `<div class="mb-field"><span class="mb-label">${label} *</span><div class="mb-seg" role="radiogroup" aria-label="${esc(label)}">${opts.map((r, i) => `<label><input type="radio" name="${name}" value="${esc(r)}" ${i ? '' : 'checked'}><span>${esc(r)}</span></label>`).join('')}</div></div>`;
  const ROLES = ['Öğrenci', 'Öğretmen', 'Veli', 'Diğer'];
  const dersOpts = () => {
    const D = window.MERAK_DERSLER; if (!D) return '';
    return D.kademeler.map(k => `<optgroup label="${esc(k.ad)}">${D.dersler.filter(d => d.kademe === k.id).map(d => `<option value="${esc(k.ad + ' · ' + d.ad)}">${esc(d.ad)}</option>`).join('')}</optgroup>`).join('');
  };
  const PAGES = {
    iletisim: {
      head: ['mb-contact-head', '💬', 'Bize Ulaşın · Soru Sorun', 'Sorunuzu, önerinizi ya da gördüğünüz bir hatayı bize yazın.'],
      title: 'Mesaj gönder', konu: ['Soru', 'Öneri', 'Hata bildirimi', 'Diğer'], subject: 'İletişim'
    },
    gorus: {
      head: ['mb-contact-head mb-gorus-head', '💡', 'Görüş ve Öneriler', 'Dijital İçerikler’i birlikte geliştirelim. Görüşünüz bizim için değerli.'],
      title: 'Görüşünüzü yazın', konu: ['Öneri', 'Görüş', 'Teşekkür', 'Eleştiri'], subject: 'Görüş ve Öneri'
    },
    icerik: {
      head: ['mb-contact-head mb-icerik-head', '📤', 'İçerik Gönder', 'Kendi hazırladığınız ya da izinli olarak paylaşabileceğiniz eğitici içerikleri bize gönderin.'],
      title: 'İçerik bilgileri', subject: 'İçerik gönderimi'
    }
  };
  function html(k, back) {
    const P = PAGES[k], C = window.MERAK_ILETISIM || {}, ok = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(C.eposta || '');
    const [cls, ic, h1, sub] = P.head;
    const common = `<div class="mb-row2"><label class="mb-field"><span class="mb-label">Adınız ${k === 'icerik' ? '*' : '<small>(isteğe bağlı)</small>'}</span><input name="ad" maxlength="60" autocomplete="name" ${k === 'icerik' ? 'required' : ''} placeholder="Örn. Ayşe"></label>
      <label class="mb-field"><span class="mb-label">Ders <small>(isteğe bağlı)</small></span><select name="ders"><option value="">Seçiniz</option>${dersOpts()}</select></label></div>`;
    const icerik = k === 'icerik' ? `
      ${seg('tur', ['Video', 'Ses', 'Sunum', 'Metin', 'Görsel'], 'İçerik türü')}
      ${seg('kaynak', ['Kendim hazırladım', 'Başkasının içeriği (izinli)'], 'İçeriğin kaynağı')}
      <label class="mb-field" data-eser hidden><span class="mb-label">Eser sahibi ve izin bilgisi *</span><input name="eser" maxlength="200" placeholder="Örn. Hazırlayan kişi/kurum ve izin alındığı bilgisi"></label>
      <label class="mb-field"><span class="mb-label">İçeriğin başlığı *</span><input name="baslik" maxlength="120" required placeholder="Örn. Güneş’in enerjisi"></label>
      <label class="mb-field"><span class="mb-label">İçerik bağlantısı *</span><input name="baglanti" type="url" maxlength="400" required placeholder="https://… (YouTube, Google Drive vb. paylaşım bağlantısı)"><small class="mb-hint-txt">Dosyayı Google Drive, YouTube gibi bir yere yükleyip paylaşım bağlantısını yapıştırın.</small></label>` : '';
    const mesaj = k === 'icerik' ? 'Kısa açıklama' : 'Mesajınız';
    const consent = k === 'icerik' ? `<label class="mb-check"><input type="checkbox" name="telif" required><span>İçeriğin telif hakkı bana aittir ya da eser sahibinden yayın izni aldım. *</span></label>
      <label class="mb-check"><input type="checkbox" name="komisyon" required><span>İçeriğin komisyon tarafından inceleneceğini ve uygun görülmesi hâlinde yayınlanacağını kabul ediyorum. *</span></label>` : '';
    return `<section class="mb-page-head ${cls}">${back}<span class="mb-contact-badge" aria-hidden="true">${ic}</span><h1 tabindex="-1">${esc(h1)}</h1><p>${esc(sub)}</p></section>
${k === 'icerik' ? `<div class="mb-commission" role="note"><b>📌 Not:</b> Gönderilen içerikler <b>komisyon tarafından incelenecek</b> ve <b>uygun görülmesi hâlinde yayınlanacaktır.</b> Kendi hazırladığınız içerikleri ya da başkalarının içeriklerini <b>telif ve izin şartı ile</b> gönderebilirsiniz.</div>` : ''}
<div class="mb-contact">
 <form class="mb-contact-form" data-form="${k}" novalidate>
  <h2>${esc(P.title)}</h2>
  ${seg('rol', ROLES, 'Siz kimsiniz?')}
  ${P.konu ? seg('konu', P.konu, 'Konu') : ''}
  ${common}${icerik}
  <label class="mb-field"><span class="mb-label">${mesaj} *</span><textarea name="mesaj" rows="${k === 'icerik' ? 4 : 6}" maxlength="2000" required placeholder="${k === 'icerik' ? 'İçerik neyi anlatıyor, hangi sınıf düzeyine uygun?' : 'Buraya yazın…'}"></textarea><small class="mb-hint-txt"><span data-len>0</span>/2000</small></label>
  <label class="mb-field"><span class="mb-label">Cevap için e-posta ${k === 'icerik' ? '*' : '<small>(isteğe bağlı)</small>'}</span><input name="eposta" type="email" maxlength="120" autocomplete="email" ${k === 'icerik' ? 'required' : ''} placeholder="ornek@eposta.com"></label>
  ${consent}
  <p class="mb-privacy">🔒 Öğrenciler soyadı, telefon ya da adres yazmasın. Cevap almak isterseniz bir velinizin ya da öğretmeninizin e-postasını kullanabilirsiniz.</p>
  <p class="mb-form-msg" role="status" aria-live="polite"></p>
  <button type="submit" class="mb-send">${k === 'icerik' ? '📤 İçeriği Gönder' : '✉ Gönder'}</button>
 </form>
 <aside class="mb-contact-side">
  <div class="mb-contact-card"><h2>İletişim bilgileri</h2>${ok ? `<p>✉ <a href="mailto:${esc(C.eposta)}">${esc(C.eposta)}</a></p>` : ''}${C.telefon ? `<p>☎ ${esc(C.telefon)}</p>` : ''}${C.adres ? `<p>📍 ${esc(C.adres)}</p>` : ''}${!ok && !C.telefon ? '<p class="mb-muted">İletişim adresi yakında eklenecek.</p>' : ''}</div>
  <div class="mb-contact-card is-ai"><h2>Hızlı cevap ister misin?</h2><p>Sağ alttaki <b>Merakçık</b> asistanı ve <a href="#k=sorular">Öğrenci Soruları</a> sayfası sorularını hemen cevaplar.</p><button type="button" class="mb-vb mb-ask-ai">🌱 Merakçık'a sor</button></div>
  ${k === 'icerik' ? '<div class="mb-contact-card"><h2>Nasıl gönderilir?</h2><p>1. İçeriği Google Drive, YouTube gibi bir yere yükleyin.</p><p>2. Paylaşım bağlantısını forma yapıştırın.</p><p>3. Telif ve izin onaylarını işaretleyip gönderin.</p><p>4. Komisyon inceler; uygun görülürse yayınlanır.</p></div>' : ''}
 </aside>
</div>`;
  }
  function bind(root) {
    const f = root.querySelector('.mb-contact-form'); if (!f) return;
    const k = f.dataset.form, P = PAGES[k], C = window.MERAK_ILETISIM || {}, ok = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(C.eposta || ''), fa = /^https:\/\/[^\s"'<>]+$/.test(C.formAdresi || '');
    const msg = f.querySelector('.mb-form-msg'), ta = f.mesaj, eser = f.querySelector('[data-eser]');
    ta.oninput = () => f.querySelector('[data-len]').textContent = ta.value.length;
    root.querySelector('.mb-ask-ai').onclick = () => document.querySelector('.mba-fab')?.click();
    if (eser) f.addEventListener('change', e => { if (e.target.name === 'kaynak') { eser.hidden = !e.target.value.startsWith('Başkası'); f.eser.required = !eser.hidden; } });
    const note = (t, bad) => { msg.textContent = t; msg.classList.toggle('is-bad', !!bad); msg.classList.toggle('is-ok', !bad); };
    f.onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)); d.mesaj = (d.mesaj || '').trim();
      const bad = (t, el) => { note(t, true); el?.focus(); };
      if (k === 'icerik') {
        if (!(d.ad || '').trim()) return bad('Lütfen adınızı yazın.', f.ad);
        if (d.kaynak?.startsWith('Başkası') && !(d.eser || '').trim()) return bad('Başkasının içeriği için eser sahibi ve izin bilgisini yazın.', f.eser);
        if (!(d.baslik || '').trim()) return bad('Lütfen içeriğin başlığını yazın.', f.baslik);
        if (!/^https?:\/\/\S+\.\S+/.test(d.baglanti || '')) return bad('Lütfen geçerli bir içerik bağlantısı yapıştırın (https://…).', f.baglanti);
        if (!d.eposta) return bad('İçerik gönderimi için e-posta gerekir.', f.eposta);
        if (!d.telif) return bad('Telif ve izin onayını işaretleyin.', f.telif);
        if (!d.komisyon) return bad('Komisyon incelemesi onayını işaretleyin.', f.komisyon);
      }
      if (d.mesaj.length < 10) return bad('Lütfen biraz daha açık yazın (en az 10 karakter).', ta);
      if (d.eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.eposta)) return bad('E-posta adresi geçerli görünmüyor.', f.eposta);
      const subject = `Dijital İçerikler · ${P.subject}${d.konu ? ' · ' + d.konu : ''} (${d.rol})`;
      const rows = [['Kimden', `${d.ad || '-'} (${d.rol})`], ['Ders', d.ders || '-'], ['Konu', d.konu], ['İçerik türü', d.tur], ['Kaynak', d.kaynak], ['Eser sahibi / izin', d.eser], ['Başlık', d.baslik], ['Bağlantı', d.baglanti], ['Cevap e-postası', d.eposta || '-'], ['Telif/izin onayı', d.telif && 'Evet'], ['Komisyon onayı', d.komisyon && 'Evet']].filter(r => r[1]);
      const body = rows.map(r => r.join(': ')).join('\n') + '\n\n' + d.mesaj;
      const btn = f.querySelector('.mb-send');
      if (fa) {
        btn.disabled = true; note('Gönderiliyor…');
        try { const r = await fetch(C.formAdresi, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ form: P.subject, ...d, _subject: subject }) }); if (!r.ok) throw 0; f.reset(); ta.oninput(); if (eser) eser.hidden = true; note(k === 'icerik' ? 'Teşekkürler! İçeriğiniz komisyona iletildi. 🌼' : 'Teşekkürler! Mesajınız bize ulaştı. 🌼'); }
        catch { note('Gönderilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.', true); }
        btn.disabled = false; return;
      }
      if (ok) { location.href = `mailto:${C.eposta}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; note('E-posta uygulamanız açılıyor. Mesajı orada “Gönder”e basarak iletebilirsiniz. 🌼'); return; }
      note('Gönderme çok yakında açılacak. Şimdilik sağ alttaki Merakçık asistanına sorabilirsiniz.', true);
    };
  }
  window.MerakFormlar = { html, bind, pages: Object.keys(PAGES) };
})();
