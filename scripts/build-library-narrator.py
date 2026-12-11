#!/usr/bin/env python3
"""Kütüphane hikâyelerini tek anlatıcılı (ElevenLabs George) videolara dönüştürür.

Her hikâye: sahne metinleri + sonda "Bu hikâyenin mesajı" (kitaptaki ana fikir, `core`).
Görüntü: sahnenin fotoğraf kesiti, titremesiz yumuşak yakınlaşma, 1280x720.
Altyazı videonun içine yazılır. Her görüntü en fazla 8 sn; uzun cümleler aynı
fotoğrafla iki sahneye bölünür. En fazla 3 dk.

Kaldığı yerden devam eder: OUT/<id>/ klasöründe tamamlanan hikâye atlanır.
Kredi biterse durur ve o ana kadar bitenleri bırakır.

  python3 scripts/build-library-narrator.py --out DIR [--limit N] [--only ID,ID]
"""
import argparse, base64, hashlib, importlib.util, json, os, shutil, subprocess, sys, urllib.error, urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('nar', ROOT / 'scripts' / 'build-narrator-video.py')
nar = importlib.util.module_from_spec(spec); spec.loader.exec_module(nar)
FPS, W, H, MAX_SCENE, MAX_TOTAL, TAIL = 30, 1280, 720, 8.0, 178.0, 1.2  # Instagram Reels: en çok 3 dk
ORDER = ['5', '6', '7', '8', '9', '10', '11', '12', 'common', 'university']


_ns = importlib.util.spec_from_file_location('names', ROOT / 'scripts' / 'assign-quran-names.py')
NAMER = importlib.util.module_from_spec(_ns); _ns.loader.exec_module(NAMER)
_nf = ROOT / 'videos' / 'isimler.json'
NAMES = json.loads(_nf.read_text())['hikayeler'] if _nf.exists() else {}
_ef = ROOT / 'videos' / 'uzun-anlatim.json'
EXTEND = json.loads(_ef.read_text())['hikayeler'] if _ef.exists() else {}
_sf = json.loads((ROOT / 'videos' / 'sesler.json').read_text())
VOICES, VOICE_DEFAULT, VOICE_OF = _sf['sesler'], _sf['varsayilan'], _sf['videolar']
voice_key = lambda sid: VOICE_OF.get(sid, VOICE_DEFAULT)  # videoya özel ses (videos/sesler.json)
_tf = importlib.util.spec_from_file_location('telaffuz', ROOT / 'scripts' / 'telaffuz.py')
TELAFFUZ = importlib.util.module_from_spec(_tf); _tf.loader.exec_module(TELAFFUZ)


class Quota(Exception):
    pass


class Budget(Exception):
    pass


# Kredi bütçesi: iki paralel iş ortak bir defter kullanır. Her istekten önce
# tahmini maliyet (karakter x 0,5) ayrılır; toplam sınırı aşacaksa istek hiç gönderilmez.
LEDGER = None; BUDGET = 70000; CREDIT_PER_CHAR = 0.5


def _ledger(update):
    import fcntl
    with open(LEDGER, 'a+') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        f.seek(0); raw = f.read().strip()
        data = json.loads(raw) if raw else {'budget': BUDGET, 'used': 0, 'requests': []}
        result = update(data)
        f.seek(0); f.truncate(); f.write(json.dumps(data, ensure_ascii=False, indent=1))
        return result


def reserve(sid, text):
    est = int(-(-len(text) * CREDIT_PER_CHAR // 1))
    def upd(d):
        if d['used'] + est > BUDGET:
            raise Budget(f"{sid}: {d['used']} + {est} > {BUDGET} kredi")
        d['used'] += est; d['requests'].append({'id': sid, 'chars': len(text), 'credits': est}); return est
    return _ledger(upd)


def settle(sid, est, actual):
    if actual is None or actual == est:
        return
    def upd(d):
        d['used'] += actual - est
        for r in reversed(d['requests']):
            if r['id'] == sid:
                r['credits'] = actual; break
    _ledger(upd)


def tts(text, voice=None):
    vid = VOICES[voice or VOICE_DEFAULT]['id']
    body = json.dumps({'text': text, 'model_id': nar.MODEL, 'language_code': 'tr',
                       'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75}}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128',
                                 data=body, headers={'Content-Type': 'application/json', 'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy-injected')})
    for attempt in range(4):
        try:
            resp = urllib.request.urlopen(req, timeout=600)
            data = json.load(resp)
            cost = resp.headers.get('character-cost')
            data['_cost'] = int(cost) if cost and cost.isdigit() else None
            return data
        except urllib.error.HTTPError as e:
            msg = e.read()[:400].decode(errors='replace')
            if e.code in (401, 402) or 'quota' in msg:
                raise Quota(msg)
            if attempt == 3:
                raise RuntimeError(f'{e.code} {msg}')
        except (urllib.error.URLError, TimeoutError):
            if attempt == 3:
                raise
        import time; time.sleep(5 * (attempt + 1))


# --- Çok sesli anlatım: konuşan her karakter kendi sesiyle konuşur ---------------------------
_girls = set(NAMER.OLD_GIRLS) | set(NAMER.GIRLS); _boys = set(NAMER.OLD_BOYS) | set(NAMER.BOYS)
import re as _re2
_QUOTE = _re2.compile(r'(?:(?P<pre>[^.?!:]*?)\b(?P<name>%s), )?“(?P<q>[^”]{4,})”,? (?:diye (?:sorar|sordu)|der|dedi)\.' )
_COLON = _re2.compile(r'(?P<lead>[^.?!]*?: )“(?P<q>[^”]{4,})”')


def dialogue_parts(scene, characters):
    """Sahne metnini (rol, metin) parçalarına böler. Rol: 'anlatici' ya da karakterin özgün adı."""
    sp, t = scene.get('speaker', 'Anlatıcı'), scene['text'].strip()
    if sp and sp != 'Anlatıcı':
        return [(sp, t)]
    names = [n for n in (characters or []) if n]
    if not names:
        return [('anlatici', t)]
    rx = _re2.compile(_QUOTE.pattern % '|'.join(map(_re2.escape, names)))
    parts, pos = [], 0
    for m in rx.finditer(t):
        name = m.group('name')
        if not name:  # konuşanı belirtilmeyen alıntı: anlatıcıda kalır
            continue
        before = t[pos:m.start()].strip()
        if before: parts.append(('anlatici', before))
        q = m.group('q').strip().rstrip(',').strip()
        if q[-1] not in '.?!…': q += '.'
        parts.append((name, q)); pos = m.end()
    rest = t[pos:].strip()
    if rest:
        m = _COLON.search(rest)
        speaker = next((n for n in names if m and _re2.search(r'\b' + _re2.escape(n) + r'\b', m.group('lead'))), None)
        if m and speaker:
            if m.group('lead').strip(): parts.append(('anlatici', (rest[:m.start()] + m.group('lead')).strip()))
            q = m.group('q').strip()
            if q[-1] not in '.?!…': q += '.'
            parts.append((speaker, q))
            if rest[m.end():].strip(): parts.append(('anlatici', rest[m.end():].strip()))
        else:
            parts.append(('anlatici', rest))
    return parts or [('anlatici', t)]


def role_voices(roles, narrator):
    """Karakterlere anlatıcıdan farklı sesler atar (kız: jessica/laura, erkek: liam/will, öğretmen: daniel)."""
    pool = {'k': ['jessica', 'laura'], 'e': ['liam', 'will']}; out = {'anlatici': narrator}
    for r in roles:
        if r in out: continue
        if r == 'Öğretmen': out[r] = 'daniel' if narrator != 'daniel' else 'charlie'; continue
        g = 'k' if r in _girls else 'e'
        cand = [v for v in pool[g] if v != narrator and v not in out.values()] or pool[g]
        out[r] = cand[0]
    return out


def tts_parts(sid, d, parts, voices):
    """Her parçayı kendi sesiyle seslendirir; sesleri birleştirip tek bir harf zamanlaması döndürür."""
    GAP = 0.35
    chars, st, en, wavs, t0 = [], [], [], [], 0.0
    for k, (role, text) in enumerate(parts):
        v = voices[role]; key = hashlib.sha256(f'{v}|{TELAFFUZ.for_tts(text)}'.encode()).hexdigest()[:16]
        cf = d / f'parca-{key}.json'
        if cf.exists():
            r = json.loads(cf.read_text())
        else:
            est = reserve(sid, text)
            try:
                r = tts(TELAFFUZ.for_tts(text), v)
            except Exception:
                settle(sid, est, 0); raise
            settle(sid, est, r.pop('_cost', None)); cf.write_text(json.dumps(r))
        mp3 = d / f'.parca-{k:02d}.mp3'; mp3.write_bytes(base64.b64decode(r['audio_base64']))
        wav = d / f'.parca-{k:02d}.wav'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(mp3), '-ar', '44100', '-ac', '1', str(wav)], check=True)
        dur = nar.duration(wav)
        al = TELAFFUZ.remap_alignment(text, r['alignment'])
        if k:
            gap = GAP if parts[k - 1][0] != role else 0.12
            chars.append(' '); st.append(t0); en.append(t0 + gap); t0 += gap
            wavs.append(('sil', gap))
        chars += al['characters']; st += [t0 + x for x in al['character_start_times_seconds']]; en += [t0 + x for x in al['character_end_times_seconds']]
        wavs.append(('wav', wav)); t0 += dur
    lst = d / '.liste.txt'; lines = []
    for kind, val in wavs:
        if kind == 'wav': lines.append(f"file '{val}'")
        else:
            sil = d / f'.sessiz-{len(lines)}.wav'
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', f'{val:.3f}', str(sil)], check=True)
            lines.append(f"file '{sil}'")
    lst.write_text('\n'.join(lines))
    out = d / '.birlesik.mp3'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c:a', 'libmp3lame', '-b:a', '128k', str(out)], check=True)
    audio = base64.b64encode(out.read_bytes()).decode()
    for f in d.glob('.parca-*'): f.unlink()
    for f in d.glob('.sessiz-*.wav'): f.unlink()
    lst.unlink(); out.unlink()
    return {'audio_base64': audio, 'alignment': {'characters': chars, 'character_start_times_seconds': st, 'character_end_times_seconds': en}}


def photo_image(photo, cache):
    dest = cache / f"{photo['key']}.png"
    if not dest.exists():
        x, y, w, h = photo['rect']
        im = Image.open(ROOT / photo['src']).convert('RGB').crop((x, y, x + w, y + h))
        tw, th = (w, round(w * 9 / 16)) if w * 9 / 16 <= h else (round(h * 16 / 9), h)
        l, t = (w - tw) // 2, (h - th) // 2
        im.crop((l, t, l + tw, t + th)).resize((1536, 864), Image.Resampling.LANCZOS).save(dest)
    return dest


def build(story, photos, out, cache, art=None, filler=(), posters=None):
    sid = story['id']; d = out / sid
    if (d / 'done.json').exists():
        return json.loads((d / 'done.json').read_text())
    d.mkdir(parents=True, exist_ok=True)
    import re as _re
    def _clean(t):
        # Konuyu anlatmayan kalıp cümleler anlatımdan çıkarılır.
        return ' '.join(x for x in _re.split(r'(?<=[.!?])\s+', t.strip()) if x and x not in filler)
    names = NAMES.get(sid, {})
    _n = (lambda t: NAMER.rename(t, names)) if names else (lambda t: t)
    segs = []
    for s in story['scenes']:
        if not _clean(s['text']):
            continue
        prts = [(r, _n(_clean(x)) if r == 'anlatici' else _n(x)) for r, x in dialogue_parts(dict(s, text=s['text']), story.get('characters'))]
        prts = [(r, x) for r, x in prts if x]
        segs.append({'text': ' '.join(x for _, x in prts), 'photo': s['photo'], 'parts': prts})
    if posters and (posters / f'{sid}.png').exists():
        segs[0]['art'] = str(posters / f'{sid}.png')  # açılış görseli: videoya özel kapak
    if sid in EXTEND:  # önemli konular: ek açıklama sahneleri, son düşünme sorusundan önce
        extra = [{'text': _n(x['text']), 'photo': x['photo'], 'parts': [('anlatici', _n(x['text']))]} for x in EXTEND[sid]]
        segs = segs[:-1] + extra + segs[-1:]
    if story.get('core'):
        # Ana fikir çoğu hikâyede zaten bir sahnede geçer; kapanışta yalnız ilk cümlesi özet olarak okunur.
        import re as _re
        # "Hz." kısaltması ve "17–27. ayetler" gibi sayılardaki nokta cümle sonu sayılmaz.
        first = _re.split(r'(?<=[.!?])(?<!Hz\.)(?<!\d\.)\s+', story['core'].strip())[0]
        _ct = story.get('coreHead', 'Bu hikâyenin mesajı: ') + first
        segs.append({'text': _ct, 'photo': 'reflect' if 'reflect' in photos else segs[-1]['photo'], 'parts': [('anlatici', _ct)]})
    style = None
    if art and (art / sid).is_dir():
        style = 'animation'
        for k, sg in enumerate(segs):
            f = art / sid / f'{k + 1:02d}.jpg'
            if f.exists():
                sg['art'] = str(f)
    text = ' '.join(s['text'] for s in segs)
    cachef = d / 'tts.json'
    if cachef.exists() and story.get('core'):
        cached_text = json.loads(cachef.read_text()).get('text')
        full = segs[:-1] + [dict(segs[-1], text=story.get('coreHead', 'Bu hikâyenin mesajı: ') + story['core'].strip())]
        if cached_text == ' '.join(x['text'] for x in full):
            segs, text = full, cached_text  # önceki sürümle üretilmiş ses: yeniden kredi harcanmaz
    voice = voice_key(sid)
    multi = any(r != 'anlatici' for sg in segs for r, _ in sg.get('parts', []))
    if multi:
        roles = [r for sg in segs for r, _ in sg['parts']]
        vmap = role_voices(roles, voice)
        parts = [p for sg in segs for p in sg['parts']]
        assert ' '.join(x for _, x in parts) == text, sid
        r = tts_parts(sid, d, parts, vmap); r['text'] = text; r['voice'] = voice; r['voices'] = vmap
        cachef.write_text(json.dumps(r))
    elif cachef.exists() and json.loads(cachef.read_text())['text'] == text and json.loads(cachef.read_text()).get('voice', VOICE_DEFAULT) == voice:
        r = json.loads(cachef.read_text())
    else:
        est = reserve(sid, text)
        try:
            r = tts(TELAFFUZ.for_tts(text), voice)  # telaffuz ipucu (aynı harf sayısı); altyazı asıl metinden
        except Exception:
            settle(sid, est, 0); raise
        settle(sid, est, r.pop('_cost', None)); r['text'] = text; r['voice'] = voice
        r['alignment'] = TELAFFUZ.remap_alignment(text, r['alignment'])
        cachef.write_text(json.dumps(r))
    (d / 'anlatim.mp3').write_bytes(base64.b64decode(r['audio_base64']))
    al = r['alignment']; chars, st, en = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
    assert ''.join(chars) == text
    audio_len = nar.duration(d / 'anlatim.mp3')
    if audio_len + TAIL > MAX_TOTAL:
        raise RuntimeError(f'{sid}: {audio_len:.0f} sn, 3 dakikayı aşıyor')
    # Segment sınırları
    pos, spans = 0, []
    for s in segs:
        spans.append((pos, pos + len(s['text']) - 1)); pos += len(s['text']) + 1
    bounds = [0.0] + [(en[a[1]] + st[b[0]]) / 2 for a, b in zip(spans, spans[1:])] + [audio_len + TAIL]
    # Uzun segmentleri kelime sınırından böl (aynı fotoğraf)
    shots, cues = [], []
    spaces_all = [j for j, c in enumerate(chars) if c == ' ']
    for i, s in enumerate(segs):
        t0, t1 = bounds[i], bounds[i + 1]
        a0, a1 = spans[i]
        spaces = [j for j in spaces_all if a0 < j < a1]
        n = max(1, int(-(-(t1 - t0) // 7.0)))
        while True:
            picks = []
            for k in range(1, n):
                target = t0 + (t1 - t0) * k / n
                cand = [j for j in spaces if j not in picks]
                if cand:
                    picks.append(min(cand, key=lambda j: abs(st[j] - target)))
            picks = sorted(set(picks))
            cuts = [t0] + [st[j] for j in picks] + [t1]
            if all(b - a <= MAX_SCENE - 0.1 for a, b in zip(cuts, cuts[1:])) or n > 12:
                break
            n += 1
        idx = [a0] + [j + 1 for j in picks] + [a1 + 1]
        for k in range(len(cuts) - 1):
            shots.append((cuts[k], cuts[k + 1], s.get('art') or s['photo']))
            cues.append((cuts[k], min(cuts[k + 1], audio_len + .3), text[idx[k]:idx[k + 1]].strip()))
    frames = [round(a * FPS) for a, _, _ in shots] + [round(shots[-1][1] * FPS)]
    assert all(frames[k + 1] - frames[k] <= MAX_SCENE * FPS + 1 for k in range(len(shots))), sid
    def ts(t):
        return f'{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{t % 60:06.3f}'
    (d / 'altyazi.vtt').write_text('WEBVTT\n\n' + '\n'.join(f'{k + 1}\n{ts(a)} --> {ts(b)}\n{c}\n' for k, (a, b, c) in enumerate(cues)))
    silent = d / '.sessiz.mp4'
    enc = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', str(silent)], stdin=subprocess.PIPE)
    for k, (_, _, ph) in enumerate(shots):
        img = Path(ph) if isinstance(ph, str) and ph.endswith(('.png', '.jpg')) else photo_image(photos[ph] | {'key': ph}, cache)
        nar.render_scene(enc.stdin, img, frames[k + 1] - frames[k], zoom_in=bool(k % 2 == 0), zoom=0.05)
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError('encode')
    total = frames[-1] / FPS
    video = d / f'{sid}.mp4'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(silent), '-i', str(d / 'anlatim.mp3'),
                    '-filter_complex', f"[0:v]subtitles=f={d / 'altyazi.vtt'}:force_style='{nar.SUB_STYLE}'[v];[1:a]apad=whole_dur={total:.3f}[a]",
                    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p',
                    '-c:a', 'aac', '-b:a', '96k', '-t', f'{total:.3f}', '-movflags', '+faststart', '-metadata', 'title=' + story['title'], str(video)], check=True)
    silent.unlink()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '1', '-i', str(video), '-frames:v', '1', '-vf', 'scale=640:-2', str(d / 'kapak.jpg')], check=True)
    row = {'id': sid, 'title': story['title'], 'grade': story.get('grade', ''), 'topic': story.get('topic', ''), 'sceneCount': len(shots),
           'duration': round(total, 3), 'bytes': video.stat().st_size, 'sha256': hashlib.sha256(video.read_bytes()).hexdigest(),
           'voice': f"ElevenLabs {VOICES[voice]['ad']} (eleven_v4_turbo)" + (' · çok sesli: ' + ', '.join(f"{('Anlatıcı' if k == 'anlatici' else names.get(k, k))} ({VOICES[v]['ad']})" for k, v in r['voices'].items()) if r.get('voices') else ''), 'voiceGender': VOICES[voice]['cinsiyet'], 'multiVoice': bool(r.get('voices')), 'format': 'single-narrator', 'visualStyle': style or 'photo', 'extended': sid in EXTEND, 'narration': text, 'characters': list(names.values()) or None, 'message': story.get('core', '')}
    (d / 'done.json').write_text(json.dumps(row, ensure_ascii=False, indent=1))
    return row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--limit', type=int)
    ap.add_argument('--only')
    ap.add_argument('--shard', default='0/1', help='i/n: yalnız i. parçayı üret')
    ap.add_argument('--budget', type=int, default=70000, help='Bu çalışmalarda harcanabilecek en fazla kredi')
    ap.add_argument('--ledger', type=Path, help='Ortak kredi defteri (varsayılan: OUT/kredi-defteri.json)')
    ap.add_argument('--exclude', default='', help='Atlanacak hikâye kimlikleri (virgülle)')
    ap.add_argument('--filler', type=Path, help='Anlatımdan çıkarılacak kalıp cümleler (JSON listesi)')
    ap.add_argument('--posters', type=Path, help='Videoya özel kapaklar: DIR/<id>.png; açılış görseli olur')
    ap.add_argument('--redo', action='store_true', help='Yayında olan videoları da yeniden üret (yalnız --only ile)')
    ap.add_argument('--art', type=Path, help='Animasyon görselleri: ART/<id>/01.jpg, 02.jpg ... (sahne sırasıyla)')
    a = ap.parse_args()
    global LEDGER, BUDGET
    BUDGET = a.budget; LEDGER = a.ledger or (a.out / 'kredi-defteri.json'); a.out.mkdir(parents=True, exist_ok=True)
    job = json.loads(subprocess.check_output(['node', 'scripts/export-video-jobs.cjs'], cwd=ROOT))
    stories = sorted(job['stories'], key=lambda s: (ORDER.index(s.get('grade', 'common')) if s.get('grade', 'common') in ORDER else 99, s['id']))
    # Yayında zaten tek anlatıcılı sürümü olanlar yeniden seslendirilmez (kredi harcanmaz).
    published = {k for k, v in json.loads((ROOT / 'videos' / 'manifest.json').read_text())['videos'].items() if v.get('format') == 'single-narrator'}
    if not a.redo:
        stories = [s for s in stories if s['id'] not in published]
    stories = [s for s in stories if s['id'] not in set(filter(None, a.exclude.split(',')))]
    print(f'Yayında olan {len(published)} video atlandı; üretilecek {len(stories)} video.', flush=True)
    if a.only:
        ids = set(a.only.split(',')); stories = [s for s in stories if s['id'] in ids]
    i, n = map(int, a.shard.split('/')); stories = stories[i::n]
    if a.limit:
        stories = stories[:a.limit]
    cache = a.out / '.foto'; cache.mkdir(parents=True, exist_ok=True)
    done = 0
    for s in stories:
        try:
            row = build(s, job['photos'], a.out, cache, a.art, tuple(json.loads(a.filler.read_text())) if a.filler else (), a.posters)
            done += 1
            print(f"OK {done}/{len(stories)} {s['id']} {row['duration']:.0f}s {row['bytes'] // 1024}KB", flush=True)
        except Budget as e:
            print('BUDGET', e, flush=True); break
        except Quota as e:
            print('QUOTA', s['id'], e, flush=True); break
        except Exception as e:
            print('FAIL', s['id'], repr(e)[:300], flush=True)
    print('FINISHED', done, flush=True)


if __name__ == '__main__':
    main()
