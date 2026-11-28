'use strict';
// Ana sayfa video galerisi: yayında olan tek anlatıcılı videoların hepsi, sınıfa/konuya göre süzülebilir.
// Videoya dokununca sayfadan çıkmadan açılan oynatıcıda oynar; indirme ve paylaşım düğmeleri oradadır.
(() => {
  const base = new URL('../', document.currentScript.src);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
  const PAGE = 12;
  const GROUPS = [
    ['all', 'Tümü'], ['animation', 'Animasyon'], ['common', 'Ortak hikâyeler'],
    ['5', '5. sınıf'], ['6', '6. sınıf'], ['8', '8. sınıf'], ['9', '9. sınıf'], ['10', '10. sınıf'],
    ['11', '11. sınıf'], ['12', '12. sınıf'], ['university', 'Üniversite'],
  ];
  let filter = 'all', query = '', shown = PAGE, rows = [], current = -1, chosen = false;

  const videos = () => (window.MERAK_VIDEO_LIBRARY?.videos || []).filter(v => v.format === 'single-narrator');
  const matches = (v, f) => f === 'all' || (f === 'animation' ? v.visualStyle === 'animation' : v.grade === f);
  const gradeLabel = g => g === 'common' ? 'Ortak hikâye' : g === 'university' ? 'Üniversite' : g + '. sınıf';
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const media = p => new URL(p, base).href;

  function card(v, i) {
    return `<button type="button" class="hg-card" data-hg-open="${i}" aria-label="${esc(v.title)} videosunu oynat">
      <span class="hg-thumb"><img src="${esc(media(v.poster))}" alt="" loading="lazy" width="640" height="360">
        <span class="hg-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        <span class="hg-time">${mmss(v.duration)}</span>${v.visualStyle === 'animation' ? '<span class="hg-badge">Animasyon</span>' : ''}</span>
      <span class="hg-meta"><small>${esc(gradeLabel(v.grade))}</small><strong>${esc(v.title)}</strong><span>${esc(v.topic)}</span></span>
    </button>`;
  }

  function grid() {
    const all = videos();
    rows = all.filter(v => matches(v, filter) && (!query || norm(v.title + ' ' + v.topic).includes(norm(query))));
    const list = rows.slice(0, shown);
    return `${list.length ? `<div class="hg-grid">${list.map(card).join('')}</div>` : '<p class="hg-empty">Bu aramayla video bulunamadı. Başka bir konu deneyebilirsiniz.</p>'}
      ${rows.length > shown ? `<button type="button" class="hg-more" data-hg-more>Daha fazla video göster (${rows.length - shown})</button>` : ''}`;
  }

  function html(opts = {}) {
    const all = videos();
    if (!all.length) return '';
    const counts = Object.fromEntries(GROUPS.map(([k]) => [k, all.filter(v => matches(v, k)).length]));
    // Sınıf ekranında galeri, kullanıcı başka bir süzme seçmediyse kendi sınıfıyla açılır.
    if (!chosen) filter = opts.grade && counts[opts.grade] ? opts.grade : 'all';
    return `<section class="home-gallery" id="video-galerisi" aria-labelledby="hg-title">
      <div class="hg-head"><div><span class="hg-kicker">VİDEO GALERİSİ</span><h2 id="hg-title">Konunu seç, izlemeye başla</h2>
        <p>${all.length} video hazır · yenileri ekleniyor</p></div>
        <label class="hg-search"><span class="sr-only">Video ara</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a6 6 0 1 0 3.9 10.6l4.7 4.7 1.4-1.4-4.7-4.7A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg><input type="search" data-hg-search placeholder="Konu ara: namaz, merhamet, evren…" value="${esc(query)}"></label></div>
      <div class="hg-chips" role="tablist" aria-label="Sınıfa göre süz">${GROUPS.filter(([k]) => counts[k]).map(([k, l]) => `<button type="button" role="tab" class="hg-chip${k === filter ? ' is-active' : ''}" aria-selected="${k === filter}" data-hg-filter="${k}">${esc(l)} <b>${counts[k]}</b></button>`).join('')}</div>
      <div data-hg-grid>${grid()}</div>
    </section>${(centerChip(), '')}`;
  }

  // Seçili sınıf düğmesi yatay şeritte görünür olsun (sayfayı dikeyde kaydırmadan).
  function centerChip() { setTimeout(() => { const c = document.querySelector('.hg-chips'), a = c?.querySelector('.is-active'); if (c && a) c.scrollLeft = a.offsetLeft - (c.clientWidth - a.offsetWidth) / 2; }, 0); }
  function refresh() { const g = document.querySelector('[data-hg-grid]'); if (g) g.innerHTML = grid(); }

  function dialog() {
    let d = document.getElementById('hg-player');
    if (d) return d;
    d = document.createElement('dialog'); d.id = 'hg-player'; d.className = 'hg-player'; d.setAttribute('aria-labelledby', 'hg-player-title');
    d.innerHTML = `<div class="hg-player-top"><h2 id="hg-player-title"></h2><button type="button" class="hg-close" data-hg-close aria-label="Videoyu kapat">×</button></div>
      <div class="hg-screen"></div><p class="hg-topic"></p>
      <div class="hg-nav"><button type="button" data-hg-step="-1">← Önceki</button><button type="button" data-hg-step="1">Sonraki →</button></div>
      <div class="hg-share"></div>`;
    document.body.append(d);
    d.addEventListener('close', () => { const v = d.querySelector('video'); if (v) v.pause(); d.querySelector('.hg-screen').innerHTML = ''; document.body.style.overflow = ''; });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    return d;
  }

  function open(i) {
    const v = rows[i]; if (!v) return;
    current = i; const d = dialog();
    d.querySelector('#hg-player-title').textContent = v.title;
    d.querySelector('.hg-topic').textContent = gradeLabel(v.grade) + ' · ' + v.topic;
    d.querySelector('.hg-screen').innerHTML = `<video controls playsinline autoplay preload="metadata" crossorigin="anonymous" poster="${esc(media(v.poster))}" width="1280" height="720"><source src="${esc(media(v.src))}" type="video/mp4"></video>`;
    d.querySelector('.hg-share').innerHTML = window.MerakVideoShare?.html({ title: v.title, videoUrl: media(v.src), fileName: v.id + '.mp4', pageUrl: window.MerakVideos?.link(v.id) || location.href, compact: true }) || '';
    d.querySelector('[data-hg-step="-1"]').disabled = i <= 0;
    d.querySelector('[data-hg-step="1"]').disabled = i >= rows.length - 1;
    if (!d.open) { d.showModal(); document.body.style.overflow = 'hidden'; }
    d.querySelector('video').play().catch(() => {});
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-hg-filter],[data-hg-more],[data-hg-open],[data-hg-close],[data-hg-step]');
    if (!t) return;
    if (t.dataset.hgFilter) { chosen = true; filter = t.dataset.hgFilter; shown = PAGE; document.querySelectorAll('[data-hg-filter]').forEach(c => { const on = c.dataset.hgFilter === filter; c.classList.toggle('is-active', on); c.setAttribute('aria-selected', on); }); refresh(); }
    else if (t.hasAttribute('data-hg-more')) { shown += PAGE; refresh(); }
    else if (t.dataset.hgOpen !== undefined) open(Number(t.dataset.hgOpen));
    else if (t.hasAttribute('data-hg-close')) document.getElementById('hg-player')?.close();
    else if (t.dataset.hgStep) open(current + Number(t.dataset.hgStep));
  });
  document.addEventListener('input', e => { if (e.target.matches('[data-hg-search]')) { query = e.target.value; shown = PAGE; refresh(); } });

  window.MerakHomeGallery = { html };
})();
