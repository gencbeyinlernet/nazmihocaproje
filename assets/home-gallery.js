'use strict';
// Ana sayfa video galerisi.
// - Konu/sınıf satırları (telefonda yana kaydırılır); arama veya süzme ızgaraya geçer.
// - Oynatıcı sayfadan çıkmadan açılır; video bitince sıradaki video geri sayımla kendiliğinden başlar,
//   liste bitse de izlenmemiş videolarla devam eder ("Sıradaki videolar" şeridi).
// - İzleme ilerlemesi bu tarayıcıda saklanır: "İzlemeye devam et" satırı, kartlarda ilerleme çubuğu ve "İzlendi".
(() => {
  const base = new URL('../', document.currentScript.src);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
  const PAGE = 12, ROW = 14, NEXT_SECONDS = 6, KEY = 'merak-izleme-v1', AUTO_KEY = 'merak-otomatik-sonraki';
  const GROUPS = [
    ['all', 'Tümü'], ['extended', 'Ayrıntılı anlatımlar'], ['short', '1 dakikada izle'], ['animation', 'Animasyon'], ['common', 'Ortak hikâyeler'],
    ['5', '5. sınıf'], ['6', '6. sınıf'], ['7', '7. sınıf'], ['8', '8. sınıf'], ['9', '9. sınıf'], ['10', '10. sınıf'],
    ['11', '11. sınıf'], ['12', '12. sınıf'],
  ];
  const ROW_NOTE = { continue: 'Kaldığın yerden sürdür', extended: 'Önemli konular, daha geniş anlatım', short: 'Bir dakikadan kısa videolar', animation: 'Çizgi film tarzında anlatım', common: 'Herkes için ortak keşifler' };
  let filter = 'all', query = '', shown = PAGE, list = [], current = -1, chosen = false, playList = [], timer = null, saveAt = 0;

  // --- İzleme kaydı (yalnız bu tarayıcıda; kapalıysa sessizce çalışmaz) ---
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* özel pencere vb. */ } };
  let seen = load(KEY, {});
  const isDone = id => !!seen[id]?.done;
  const inProgress = id => !!seen[id] && !seen[id].done && seen[id].t > 5;
  const pct = id => seen[id] ? (seen[id].done ? 100 : Math.min(98, Math.round(seen[id].t / (seen[id].d || 1) * 100))) : 0;
  const autoNext = () => load(AUTO_KEY, true);

  // Üniversite bölümü kaldırıldı (Aralık 2026); o videolar galeride gösterilmez.
  const videos = () => (window.MERAK_VIDEO_LIBRARY?.videos || []).filter(v => v.format === 'single-narrator' && v.grade !== 'university');
  // 7. sınıfın kitap sırası henüz doğrulanmadı; sitenin geri kalanında olduğu gibi ortak hikâyeler gösterilir.
  const matches = (v, f) => f === 'all' || (f === 'animation' ? v.visualStyle === 'animation' : f === 'extended' ? !!v.extended : f === 'short' ? v.duration < 60 : f === '7' ? v.grade === 'common' : v.grade === f);
  const gradeLabel = g => g === 'common' ? 'Ortak hikâye' : g === 'university' ? 'Üniversite' : g + '. sınıf';
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const media = p => new URL(p, base).href;
  const rowsMode = () => filter === 'all' && !query;
  const continueList = () => videos().filter(v => inProgress(v.id)).sort((a, b) => (seen[b.id].at || 0) - (seen[a.id].at || 0));
  const listFor = ctx => ctx === 'grid'
    ? videos().filter(v => matches(v, filter) && (!query || norm(v.title + ' ' + v.topic).includes(norm(query))))
    : ctx === 'continue' ? continueList() : videos().filter(v => matches(v, ctx));
  // Liste bitince izlenmemiş diğer videolarla sürer; en sona izlenmiş olanlar gelir.
  const endless = first => {
    const ids = new Set(first.map(v => v.id)), rest = videos().filter(v => !ids.has(v.id));
    return [...first, ...rest.filter(v => !isDone(v.id)), ...rest.filter(v => isDone(v.id))];
  };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function card(v, ctx) {
    const p = pct(v.id);
    return `<button type="button" class="hg-card${isDone(v.id) ? ' is-done' : ''}" data-hg-open="${esc(ctx)}|${esc(v.id)}" aria-label="${esc(v.title)} videosunu oynat${isDone(v.id) ? ' (izlendi)' : ''}">
      <span class="hg-thumb"><img src="${esc(media(v.poster))}" alt="" loading="lazy" width="640" height="360">
        <span class="hg-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        <span class="hg-time">${mmss(v.duration)}</span>${v.visualStyle === 'animation' ? '<span class="hg-badge">Animasyon</span>' : v.extended ? '<span class="hg-badge is-long">Ayrıntılı</span>' : ''}
        ${isDone(v.id) ? '<span class="hg-seen">✓ İzlendi</span>' : ''}${p && !isDone(v.id) ? `<span class="hg-progress" aria-hidden="true"><i style="width:${p}%"></i></span>` : ''}</span>
      <span class="hg-meta"><small class="hg-grade" data-grade="${esc(v.grade)}">${esc(gradeLabel(v.grade))}</small><strong>${esc(v.title)}</strong><span>${esc(v.topic)}</span></span>
    </button>`;
  }

  function row(k, label, items) {
    if (!items.length) return '';
    const all = k !== 'continue';
    return `<section class="hg-row${k === 'continue' ? ' is-continue' : ''}" aria-label="${esc(label)}">
      <div class="hg-row-head"><h3>${esc(label)} <small>${items.length} video${ROW_NOTE[k] ? ' · ' + ROW_NOTE[k] : ''}</small></h3>
        ${all ? `<button type="button" class="hg-row-all" data-hg-filter="${k}">Tümünü gör <span aria-hidden="true">→</span></button>` : ''}</div>
      <div class="hg-row-track">${items.slice(0, ROW).map(v => card(v, k)).join('')}${all && items.length > ROW ? `<button type="button" class="hg-card hg-more-tile" data-hg-filter="${k}"><span>+${items.length - ROW}</span>Tümünü gör</button>` : ''}</div>
    </section>`;
  }

  // Sınıflar ana sayfadaki renkli kutulardan açılır; burada yalnız seriler satır olarak durur.
  const ROWS = ['extended', 'short', 'animation', 'common'];
  const rowsView = () => row('continue', 'İzlemeye devam et', continueList())
    + GROUPS.filter(([k]) => ROWS.includes(k)).map(([k, label]) => row(k, label, listFor(k))).join('');

  function gridView() {
    list = listFor('grid');
    const page = list.slice(0, shown);
    return `${!rowsMode() ? `<button type="button" class="hg-back" data-hg-filter="all"><span aria-hidden="true">←</span> Bütün konular</button>` : ''}
      ${filter === '7' && !query ? '<p class="hg-note">7. sınıfın kitap sırası hazırlanıyor. Bu sınıf için şimdilik ortak hikâyeler gösteriliyor.</p>' : ''}
      ${page.length ? `<div class="hg-grid">${page.map(v => card(v, 'grid')).join('')}</div>` : '<p class="hg-empty">Bu aramayla video bulunamadı. Başka bir konu deneyebilirsiniz.</p>'}
      ${list.length > shown ? `<button type="button" class="hg-more" data-hg-more>Daha fazla video göster (${list.length - shown})</button>` : ''}`;
  }

  const body = () => rowsMode() ? rowsView() : gridView();
  const watchedLine = all => { const n = all.filter(v => isDone(v.id)).length; return n ? `${all.length} videonun <b>${n}</b> tanesini izledin` : `${all.length} video · her biri kısa, anlaşılır ve tek anlatıcılı`; };

  function html(opts = {}) {
    const all = videos();
    if (!all.length) return '';
    const counts = Object.fromEntries(GROUPS.map(([k]) => [k, all.filter(v => matches(v, k)).length]));
    // Sınıf ekranında galeri, kullanıcı başka bir süzme seçmediyse kendi sınıfıyla açılır.
    if (opts.reset) { chosen = false; query = ''; shown = PAGE; }
    if (!chosen) filter = opts.grade && counts[opts.grade] ? opts.grade : 'all';
    return `<section class="home-gallery" id="video-galerisi" aria-labelledby="hg-title">
      <div class="hg-head"><div><span class="hg-kicker">VİDEO GALERİSİ</span><h2 id="hg-title">Tüm videolar</h2>
        <p data-hg-watched>${watchedLine(all)}</p></div>
        <div class="hg-tools"><button type="button" class="hg-random" data-hg-random><span aria-hidden="true">🎲</span> Rastgele video</button>
        <label class="hg-search"><span class="sr-only">Video ara</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a6 6 0 1 0 3.9 10.6l4.7 4.7 1.4-1.4-4.7-4.7A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg><input type="search" data-hg-search placeholder="Konu ara: namaz, merhamet, evren…" value="${esc(query)}"></label></div></div>
      <div class="hg-chips" role="tablist" aria-label="Konuya ve sınıfa göre süz">${GROUPS.filter(([k]) => counts[k]).map(([k, l]) => `<button type="button" role="tab" class="hg-chip${k === filter ? ' is-active' : ''}" aria-selected="${k === filter}" data-hg-filter="${k}">${esc(l)} <b>${counts[k]}</b></button>`).join('')}</div>
      <div data-hg-grid>${body()}</div>
    </section>${(centerChip(), '')}`;
  }

  // Seçili düğme yatay şeritte görünür olsun (sayfayı dikeyde kaydırmadan).
  function centerChip() { setTimeout(() => { const c = document.querySelector('.hg-chips'), a = c?.querySelector('.is-active'); if (c && a) c.scrollLeft = a.offsetLeft - (c.clientWidth - a.offsetWidth) / 2; }, 0); }
  function refresh() {
    const g = document.querySelector('[data-hg-grid]'); if (g) g.innerHTML = body();
    const w = document.querySelector('[data-hg-watched]'); if (w) w.innerHTML = watchedLine(videos());
  }

  function dialog() {
    let d = document.getElementById('hg-player');
    if (d) return d;
    d = document.createElement('dialog'); d.id = 'hg-player'; d.className = 'hg-player'; d.setAttribute('aria-labelledby', 'hg-player-title');
    d.innerHTML = `<div class="hg-player-top"><h2 id="hg-player-title"></h2><button type="button" class="hg-close" data-hg-close aria-label="Videoyu kapat">×</button></div>
      <div class="hg-screen"><div class="hg-video"></div><div class="hg-upnext" hidden aria-live="polite"></div></div><p class="hg-topic"></p>
      <div class="hg-nav"><button type="button" data-hg-step="-1">← Önceki</button>
        <label class="hg-auto"><input type="checkbox" data-hg-auto> Sıradakini otomatik oynat</label>
        <button type="button" data-hg-step="1">Sonraki →</button></div>
      <div class="hg-queue-wrap"><h3>Sıradaki videolar</h3><div class="hg-queue"></div></div>
      <div class="hg-share"></div>`;
    document.body.append(d);
    d.addEventListener('close', () => { stopTimer(); const v = d.querySelector('video'); if (v) { record(v, true); v.pause(); } d.querySelector('.hg-video').innerHTML = ''; document.body.style.overflow = ''; refresh(); });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    return d;
  }

  function record(v, force) {
    const id = v.dataset.id; if (!id || !v.duration) return;
    const now = Date.now(); if (!force && now - saveAt < 4000) return; saveAt = now;
    const old = seen[id] || {};
    seen[id] = { t: Math.round(v.currentTime), d: Math.round(v.duration), done: old.done || v.currentTime / v.duration > 0.92, at: now };
    store(KEY, seen);
  }

  const stopTimer = () => { clearInterval(timer); timer = null; const u = document.querySelector('#hg-player .hg-upnext'); if (u) u.hidden = true; };

  function showUpNext() {
    const d = dialog(), nxt = playList[current + 1], u = d.querySelector('.hg-upnext');
    if (!nxt) return;
    let left = NEXT_SECONDS;
    u.innerHTML = `<div class="hg-upnext-card"><img src="${esc(media(nxt.poster))}" alt="" width="320" height="180"><div><small>SIRADAKİ VİDEO</small><strong>${esc(nxt.title)}</strong>
      <span class="hg-count"><b data-hg-left>${left}</b> saniye içinde başlıyor</span>
      <div class="hg-upnext-actions"><button type="button" class="hg-now" data-hg-step="1">▶ Şimdi izle</button><button type="button" class="hg-cancel" data-hg-cancel>İptal</button></div></div></div>`;
    u.hidden = false;
    timer = setInterval(() => { left -= 1; const b = u.querySelector('[data-hg-left]'); if (b) b.textContent = left; if (left <= 0) { stopTimer(); open(current + 1); } }, 1000);
  }

  function open(i) {
    const v = playList[i]; if (!v) return;
    stopTimer(); current = i; const d = dialog();
    const old = d.querySelector('video'); if (old) record(old, true);
    d.querySelector('#hg-player-title').textContent = v.title;
    d.querySelector('.hg-topic').textContent = gradeLabel(v.grade) + ' · ' + v.topic;
    const start = inProgress(v.id) ? seen[v.id].t : 0;
    d.querySelector('.hg-video').innerHTML = `<video controls playsinline autoplay preload="metadata" crossorigin="anonymous" poster="${esc(media(v.poster))}" width="1280" height="720" data-id="${esc(v.id)}"><source src="${esc(media(v.src))}${start ? '#t=' + start : ''}" type="video/mp4"></video>`;
    d.querySelector('.hg-share').innerHTML = window.MerakVideoShare?.html({ title: v.title, videoUrl: media(v.src), fileName: v.id + '.mp4', pageUrl: window.MerakVideos?.link(v.id) || location.href, compact: true }) || '';
    d.querySelector('[data-hg-step="-1"]').disabled = i <= 0;
    d.querySelector('[data-hg-step="1"]').disabled = i >= playList.length - 1;
    d.querySelector('[data-hg-auto]').checked = autoNext();
    d.querySelector('.hg-queue').innerHTML = playList.slice(i + 1, i + 7).map((q, k) => `<button type="button" class="hg-q" data-hg-jump="${i + 1 + k}"><img src="${esc(media(q.poster))}" alt="" loading="lazy" width="320" height="180"><span><strong>${esc(q.title)}</strong><small>${mmss(q.duration)}${isDone(q.id) ? ' · ✓ İzlendi' : ''}</small></span></button>`).join('');
    const video = d.querySelector('video');
    video.addEventListener('timeupdate', () => record(video));
    video.addEventListener('pause', () => record(video, true));
    video.addEventListener('ended', () => { record(video, true); seen[v.id] = { ...(seen[v.id] || { t: 0, d: 0 }), done: true, at: Date.now() }; store(KEY, seen); if (autoNext()) showUpNext(); });
    if (!d.open) { d.showModal(); document.body.style.overflow = 'hidden'; }
    d.querySelector('.hg-screen').scrollIntoView?.({ block: 'nearest' });
    video.play().catch(() => {});
  }

  function play(ctx, id) {
    playList = endless(listFor(ctx));
    open(Math.max(0, playList.findIndex(v => v.id === id)));
  }

  // Ana sayfadaki "Hemen izle": yarım kalan video varsa ondan, yoksa izlenmemiş ilk önemli konudan başlar.
  function start() {
    const cont = continueList();
    if (cont.length) return play('continue', cont[0].id);
    playList = endless(listFor('extended').filter(v => !isDone(v.id)));
    open(0);
  }
  function random() {
    const fresh = videos().filter(v => !isDone(v.id));
    playList = [...shuffle(fresh.length ? fresh : videos()), ...videos().filter(v => isDone(v.id) && fresh.length)];
    open(0);
  }

  function setFilter(f) {
    chosen = true; filter = f; shown = PAGE;
    document.querySelectorAll('[data-hg-filter].hg-chip').forEach(c => { const on = c.dataset.hgFilter === filter; c.classList.toggle('is-active', on); c.setAttribute('aria-selected', on); });
    refresh(); centerChip();
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-hg-filter],[data-hg-more],[data-hg-open],[data-hg-close],[data-hg-step],[data-hg-jump],[data-hg-cancel],[data-hg-start],[data-hg-random]');
    if (!t) return;
    if (t.dataset.hgFilter) {
      setFilter(t.dataset.hgFilter);
      if (!t.classList.contains('hg-chip')) document.getElementById('video-galerisi')?.scrollIntoView({ block: 'start' });
    }
    else if (t.hasAttribute('data-hg-more')) { shown += PAGE; refresh(); }
    else if (t.dataset.hgOpen) { const [ctx, id] = t.dataset.hgOpen.split('|'); play(ctx, id); }
    else if (t.hasAttribute('data-hg-close')) document.getElementById('hg-player')?.close();
    else if (t.dataset.hgStep) open(current + Number(t.dataset.hgStep));
    else if (t.dataset.hgJump) open(Number(t.dataset.hgJump));
    else if (t.hasAttribute('data-hg-cancel')) stopTimer();
    else if (t.hasAttribute('data-hg-start')) { e.preventDefault(); start(); }
    else if (t.hasAttribute('data-hg-random')) random();
  });
  document.addEventListener('input', e => { if (e.target.matches('[data-hg-search]')) { query = e.target.value; shown = PAGE; refresh(); } });
  document.addEventListener('change', e => { if (e.target.matches('[data-hg-auto]')) { store(AUTO_KEY, e.target.checked); if (!e.target.checked) stopTimer(); } });

  // Ana sayfadaki sınıf kutuları ve seri kartları için sayı ve kapak.
  // Kategori sayfası: başlık ana sayfada, burada yalnız o sınıfın/konunun bütün videoları.
  // Kategori sayfası kartı: başlık üstte, görsel, altta İzle / İndir / Paylaş.
  // Bu videoya ait Kahoot bağlantısı varsa kartta yarışma düğmesi çıkar (assets/yarisma-linkleri.js).
  function quiz(id) {
    const y = (window.MERAK_YARISMALAR || []).find(x => x && x.video === id), l = y && /^https:\/\/[^\s"'<>]+$/.test(y.link || '') ? y.link : '';
    return l ? `<a class="mb-vb mb-vb-quiz" href="${esc(l)}" target="_blank" rel="noopener">🏆 <span>Yarışmaya Katıl</span></a>` : '';
  }
  function vcard(v, n) {
    const open = `grid|${esc(v.id)}`, link = window.MerakVideos?.link?.(v.id) || location.href;
    return `<article class="mb-vcard${isDone(v.id) ? ' is-done' : ''}"><h3>${n}. Bölüm · ${esc(v.title)}</h3>
      <button type="button" class="mb-vthumb hg-card" data-hg-open="${open}" aria-label="${esc(v.title)} videosunu oynat"><span class="hg-thumb"><img src="${esc(media(v.poster))}" alt="" loading="lazy" width="640" height="360"><span class="mb-yt" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7v10l8-5z"/></svg></span><span class="hg-time">${mmss(v.duration)}</span>${v.visualStyle === 'animation' ? '<span class="hg-badge">Animasyon</span>' : ''}${isDone(v.id) ? '<span class="hg-seen">✓ İzlendi</span>' : ''}</span></button>
      <button type="button" class="mb-vb mb-vb-watch" data-hg-open="${open}">▶ İzle</button>
      <div class="mb-vrow"><button type="button" class="mb-vb mb-vb-dl" data-video-download="${esc(media(v.src))}" data-file-name="${esc(v.id)}.mp4">⬇ <span>İndir</span></button><button type="button" class="mb-vb mb-vb-share" data-mb-share="${esc(link)}" data-title="${esc(v.title)}">↗ <span>Paylaş</span></button></div>${quiz(v.id)}</article>`;
  }
  // Sınıf sayfalarında videolar ünite/konu başlıklarına göre ayrılır; diğer sayfalarda tek liste.
  function category(k) {
    chosen = true; filter = k; query = ''; shown = 9999; list = listFor('grid');
    let n = 0;
    if (/^\d+$/.test(k) && k !== '7') {
      const groups = new Map(); list.forEach(v => { if (!groups.has(v.topic)) groups.set(v.topic, []); groups.get(v.topic).push(v); });
      return `<nav class="mb-topics" aria-label="Konular">${[...groups.keys()].map((t, i) => `<a href="#" data-mb-topic="mb-t${i}">${esc(t)}</a>`).join('')}</nav>` +
        [...groups].map(([t, vs], i) => `<section class="mb-topic" id="mb-t${i}"><h2><span>${i + 1}</span>${esc(t)} <small>${vs.length} video</small></h2><div class="mb-vgrid">${vs.map(v => vcard(v, ++n)).join('')}</div></section>`).join('');
    }
    return `<div class="mb-vgrid">${list.map(v => vcard(v, ++n)).join('')}</div>`;
  }
  // Ders sayfası: verilen sınıfların videoları sınıf başlıklarıyla, kendi içinde konu sırasıyla.
  function byGrades(grades) {
    chosen = true; filter = 'all'; query = ''; shown = 9999;
    const all = videos(), groups = grades.map(g => [g, all.filter(v => v.grade === g)]).filter(([, l]) => l.length);
    list = groups.flatMap(([, l]) => l);
    let n = 0;
    const title = g => g === 'common' ? 'Ortak hikâyeler' : g + '. Sınıf';
    return (groups.length > 1 ? `<nav class="mb-topics" aria-label="Sınıflar">${groups.map(([g, l], i) => `<a href="#" data-mb-topic="mb-g${i}">${esc(title(g))} <small>${l.length}</small></a>`).join('')}</nav>` : '') +
      groups.map(([g, l], i) => `<section class="mb-topic" id="mb-g${i}"><h2><span>${i + 1}</span>${esc(title(g))} <small>${l.length} video</small></h2><div class="mb-vgrid">${l.map(v => vcard(v, ++n)).join('')}</div></section>`).join('');
  }
  document.addEventListener('click', async e => {
    const sh = e.target.closest('[data-mb-share]');
    if (sh) { e.preventDefault(); const url = sh.dataset.mbShare, label = sh.querySelector('span');
      try { if (navigator.share) await navigator.share({ title: sh.dataset.title, url }); else { await navigator.clipboard.writeText(url); label.textContent = 'Kopyalandı'; setTimeout(() => label.textContent = 'Paylaş', 2500); } } catch { /* vazgeçildi */ } return; }
    const tp = e.target.closest('[data-mb-topic]');
    if (tp) { e.preventDefault(); document.getElementById(tp.dataset.mbTopic)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  function stats() {
    const all = videos(), out = {};
    for (const [k] of GROUPS) { const l = all.filter(v => matches(v, k)); out[k] = { count: l.length, poster: l[0] ? media(l[0].poster) : '' }; }
    return out;
  }
  window.MerakHomeGallery = { category, byGrades, html, start, random, stats };
})();
