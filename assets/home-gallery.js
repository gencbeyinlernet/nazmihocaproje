'use strict';
// Ana sayfa video galerisi.
// Varsayılan görünüm: konu/sınıf satırları (telefonda yana kaydırılır). Arama yapılınca veya bir
// satır/sınıf seçilince ızgara görünümü açılır. Videoya dokununca sayfadan çıkmadan açılan oynatıcıda
// oynar; indirme ve paylaşım düğmeleri oradadır.
(() => {
  const base = new URL('../', document.currentScript.src);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
  const PAGE = 12, ROW = 14;
  const GROUPS = [
    ['all', 'Tümü'], ['extended', 'Ayrıntılı anlatımlar'], ['animation', 'Animasyon'], ['common', 'Ortak hikâyeler'],
    ['5', '5. sınıf'], ['6', '6. sınıf'], ['7', '7. sınıf'], ['8', '8. sınıf'], ['9', '9. sınıf'], ['10', '10. sınıf'],
    ['11', '11. sınıf'], ['12', '12. sınıf'], ['university', 'Üniversite'],
  ];
  const ROW_NOTE = { extended: 'Önemli konular, daha geniş anlatım', animation: 'Çizgi film tarzında anlatım', common: 'Herkes için ortak keşifler' };
  let filter = 'all', query = '', shown = PAGE, list = [], current = -1, chosen = false;

  const videos = () => (window.MERAK_VIDEO_LIBRARY?.videos || []).filter(v => v.format === 'single-narrator');
  // 7. sınıfın kitap sırası henüz doğrulanmadı; sitenin geri kalanında olduğu gibi ortak hikâyeler gösterilir.
  const matches = (v, f) => f === 'all' || (f === 'animation' ? v.visualStyle === 'animation' : f === 'extended' ? !!v.extended : f === '7' ? v.grade === 'common' : v.grade === f);
  const gradeLabel = g => g === 'common' ? 'Ortak hikâye' : g === 'university' ? 'Üniversite' : g + '. sınıf';
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const media = p => new URL(p, base).href;
  const rowsMode = () => filter === 'all' && !query;
  const listFor = ctx => ctx === 'grid'
    ? videos().filter(v => matches(v, filter) && (!query || norm(v.title + ' ' + v.topic).includes(norm(query))))
    : videos().filter(v => matches(v, ctx));

  function card(v, ctx) {
    return `<button type="button" class="hg-card" data-hg-open="${esc(ctx)}|${esc(v.id)}" aria-label="${esc(v.title)} videosunu oynat">
      <span class="hg-thumb"><img src="${esc(media(v.poster))}" alt="" loading="lazy" width="640" height="360">
        <span class="hg-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        <span class="hg-time">${mmss(v.duration)}</span>${v.visualStyle === 'animation' ? '<span class="hg-badge">Animasyon</span>' : v.extended ? '<span class="hg-badge is-long">Ayrıntılı</span>' : ''}</span>
      <span class="hg-meta"><small>${esc(gradeLabel(v.grade))}</small><strong>${esc(v.title)}</strong><span>${esc(v.topic)}</span></span>
    </button>`;
  }

  function rowsView() {
    return GROUPS.filter(([k]) => k !== 'all' && k !== '7').map(([k, label]) => {
      const items = listFor(k);
      if (!items.length) return '';
      return `<section class="hg-row" aria-label="${esc(label)}">
        <div class="hg-row-head"><h3>${esc(label)} <small>${items.length} video${ROW_NOTE[k] ? ' · ' + ROW_NOTE[k] : ''}</small></h3>
          <button type="button" class="hg-row-all" data-hg-filter="${k}">Tümünü gör <span aria-hidden="true">→</span></button></div>
        <div class="hg-row-track">${items.slice(0, ROW).map(v => card(v, k)).join('')}${items.length > ROW ? `<button type="button" class="hg-card hg-more-tile" data-hg-filter="${k}"><span>+${items.length - ROW}</span>Tümünü gör</button>` : ''}</div>
      </section>`;
    }).join('');
  }

  function gridView() {
    list = listFor('grid');
    const page = list.slice(0, shown);
    return `${!rowsMode() ? `<button type="button" class="hg-back" data-hg-filter="all"><span aria-hidden="true">←</span> Bütün konular</button>` : ''}
      ${filter === '7' && !query ? '<p class="hg-note">7. sınıfın kitap sırası hazırlanıyor. Bu sınıf için şimdilik ortak hikâyeler gösteriliyor.</p>' : ''}
      ${page.length ? `<div class="hg-grid">${page.map(v => card(v, 'grid')).join('')}</div>` : '<p class="hg-empty">Bu aramayla video bulunamadı. Başka bir konu deneyebilirsiniz.</p>'}
      ${list.length > shown ? `<button type="button" class="hg-more" data-hg-more>Daha fazla video göster (${list.length - shown})</button>` : ''}`;
  }

  const body = () => rowsMode() ? rowsView() : gridView();

  function html(opts = {}) {
    const all = videos();
    if (!all.length) return '';
    const counts = Object.fromEntries(GROUPS.map(([k]) => [k, all.filter(v => matches(v, k)).length]));
    // Sınıf ekranında galeri, kullanıcı başka bir süzme seçmediyse kendi sınıfıyla açılır.
    if (!chosen) filter = opts.grade && counts[opts.grade] ? opts.grade : 'all';
    return `<section class="home-gallery" id="video-galerisi" aria-labelledby="hg-title">
      <div class="hg-head"><div><span class="hg-kicker">VİDEO GALERİSİ</span><h2 id="hg-title">Konunu seç, izlemeye başla</h2>
        <p>${all.length} video · her biri kısa, anlaşılır ve tek anlatıcılı</p></div>
        <label class="hg-search"><span class="sr-only">Video ara</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a6 6 0 1 0 3.9 10.6l4.7 4.7 1.4-1.4-4.7-4.7A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg><input type="search" data-hg-search placeholder="Konu ara: namaz, merhamet, evren…" value="${esc(query)}"></label></div>
      <div class="hg-chips" role="tablist" aria-label="Konuya ve sınıfa göre süz">${GROUPS.filter(([k]) => counts[k]).map(([k, l]) => `<button type="button" role="tab" class="hg-chip${k === filter ? ' is-active' : ''}" aria-selected="${k === filter}" data-hg-filter="${k}">${esc(l)} <b>${counts[k]}</b></button>`).join('')}</div>
      <div data-hg-grid>${body()}</div>
    </section>${(centerChip(), '')}`;
  }

  // Seçili düğme yatay şeritte görünür olsun (sayfayı dikeyde kaydırmadan).
  function centerChip() { setTimeout(() => { const c = document.querySelector('.hg-chips'), a = c?.querySelector('.is-active'); if (c && a) c.scrollLeft = a.offsetLeft - (c.clientWidth - a.offsetWidth) / 2; }, 0); }
  function refresh() { const g = document.querySelector('[data-hg-grid]'); if (g) g.innerHTML = body(); }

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

  let playList = [];
  function open(i) {
    const v = playList[i]; if (!v) return;
    current = i; const d = dialog();
    d.querySelector('#hg-player-title').textContent = v.title;
    d.querySelector('.hg-topic').textContent = gradeLabel(v.grade) + ' · ' + v.topic;
    d.querySelector('.hg-screen').innerHTML = `<video controls playsinline autoplay preload="metadata" crossorigin="anonymous" poster="${esc(media(v.poster))}" width="1280" height="720"><source src="${esc(media(v.src))}" type="video/mp4"></video>`;
    d.querySelector('.hg-share').innerHTML = window.MerakVideoShare?.html({ title: v.title, videoUrl: media(v.src), fileName: v.id + '.mp4', pageUrl: window.MerakVideos?.link(v.id) || location.href, compact: true }) || '';
    d.querySelector('[data-hg-step="-1"]').disabled = i <= 0;
    d.querySelector('[data-hg-step="1"]').disabled = i >= playList.length - 1;
    if (!d.open) { d.showModal(); document.body.style.overflow = 'hidden'; }
    d.querySelector('video').play().catch(() => {});
  }

  function setFilter(f) {
    chosen = true; filter = f; shown = PAGE;
    document.querySelectorAll('[data-hg-filter].hg-chip').forEach(c => { const on = c.dataset.hgFilter === filter; c.classList.toggle('is-active', on); c.setAttribute('aria-selected', on); });
    refresh(); centerChip();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-hg-filter],[data-hg-more],[data-hg-open],[data-hg-close],[data-hg-step]');
    if (!t) return;
    if (t.dataset.hgFilter) {
      setFilter(t.dataset.hgFilter);
      if (!t.classList.contains('hg-chip')) document.getElementById('video-galerisi')?.scrollIntoView({ block: 'start' });
    }
    else if (t.hasAttribute('data-hg-more')) { shown += PAGE; refresh(); }
    else if (t.dataset.hgOpen) { const [ctx, id] = t.dataset.hgOpen.split('|'); playList = listFor(ctx); open(playList.findIndex(v => v.id === id)); }
    else if (t.hasAttribute('data-hg-close')) document.getElementById('hg-player')?.close();
    else if (t.dataset.hgStep) open(current + Number(t.dataset.hgStep));
  });
  document.addEventListener('input', e => { if (e.target.matches('[data-hg-search]')) { query = e.target.value; shown = PAGE; refresh(); } });

  window.MerakHomeGallery = { html };
})();
