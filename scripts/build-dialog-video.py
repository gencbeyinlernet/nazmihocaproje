#!/usr/bin/env python3
"""Çok sesli (diyalog) video: anlatıcı + karakterler, her biri kendi sesiyle.

anlatim-sahneleri.json biçimi:
  {"meta": {..., "voices": {"anlatici": "Anlatıcı", ...}},
   "segments": [{"chapter": "...", "image": "01.jpg",
                 "lines": [{"speaker": "anlatici", "text": "..."}, ...]}]}

Konuşmacı anahtarları meta.roles ile videos/sesler.json içindeki seslere bağlanır.
Bir rol birden çok ses içeriyorsa (koro) sesler hafif gecikmelerle üst üste bindirilir.

Kullanım:
  python3 scripts/build-dialog-video.py --site flow-hazirlik/tebesir --images DIR --out DIR
ElevenLabs anahtarı ağ vekili tarafından eklenir; ELEVENLABS_API_KEY tanımlıysa o kullanılır.
Seslendirmeler out/.tts/ altında önbelleğe alınır; aynı metin ikinci kez ücretlendirilmez.
"""
from PIL import Image
import argparse, csv, hashlib, json, os, shutil, subprocess, sys, urllib.error, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import telaffuz as TELAFFUZ  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
MODEL = 'eleven_v4_turbo'
FPS, W, H, LEAD, GAP, SCENE_GAP, TAIL = 30, 1280, 720, 0.4, 0.28, 0.55, 1.8
SUB_STYLE = ('FontName=Inter SemiBold,Fontsize=13,Bold=0,PrimaryColour=&H00FFFFFF,OutlineColour=&H700F0F0F,'
             'BackColour=&H700F0F0F,BorderStyle=3,Outline=4,Shadow=0,MarginV=18,MarginL=70,MarginR=70,Alignment=2')
SETTINGS = {'anlatici': {'stability': 0.5, 'similarity_boost': 0.75},
            'default': {'stability': 0.35, 'similarity_boost': 0.75, 'style': 0.35}}
CHORUS_DELAYS = [0, 70, 30, 110, 50, 140]


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def run(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def duration(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)]))


def tts(voice_id, text, settings, cache):
    key = hashlib.sha256(f'{MODEL}|{voice_id}|{json.dumps(settings, sort_keys=True)}|{TELAFFUZ.for_tts(text)}'.encode()).hexdigest()[:20]
    mp3 = cache / f'{key}.mp3'
    if not mp3.exists():
        body = json.dumps({'text': TELAFFUZ.for_tts(text), 'model_id': MODEL, 'language_code': 'tr', 'voice_settings': settings}).encode()
        req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128', data=body,
                                     headers={'Content-Type': 'application/json', 'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'proxy-injected')})
        try:
            mp3.write_bytes(urllib.request.urlopen(req, timeout=300).read())
        except urllib.error.HTTPError as e:
            sys.exit(f'ElevenLabs hatası {e.code}: {e.read()[:400].decode(errors="replace")}')
        print('  ses:', text[:60], flush=True)
    wav = cache / f'{key}.wav'
    if not wav.exists():  # baştaki/sondaki sessizliği kırp, 48 kHz mono
        run('ffmpeg', '-y', '-i', str(mp3), '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse',
            '-ar', '48000', '-ac', '1', str(wav))
    return wav


def line_audio(role, text, voices, cache):
    ids = voices[role]
    settings = SETTINGS.get(role, SETTINGS['default'])
    if len(ids) == 1:
        return tts(ids[0], text, settings, cache)
    key = hashlib.sha256(('koro|' + '|'.join(ids) + TELAFFUZ.for_tts(text)).encode()).hexdigest()[:20]
    out = cache / f'{key}-koro.wav'
    if not out.exists():
        parts = [tts(v, text, settings, cache) for v in ids]
        cmd = ['ffmpeg', '-y']
        for p in parts:
            cmd += ['-i', str(p)]
        f = ';'.join(f'[{i}:a]adelay={CHORUS_DELAYS[i % len(CHORUS_DELAYS)]},volume=0.62[a{i}]' for i in range(len(parts)))
        f += ';' + ''.join(f'[a{i}]' for i in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0,alimiter=limit=0.9[o]'
        run(*cmd, '-filter_complex', f, '-map', '[o]', '-ar', '48000', '-ac', '1', str(out))
    return out


def render_scene(pipe, img_path, count, zoom_in, zoom=0.07):
    src = Image.open(img_path).convert('RGB')
    if src.size != (W * 2, H * 2):
        src = src.resize((W * 2, H * 2), Image.Resampling.LANCZOS)
    sw, sh = src.size
    for k in range(count):
        p = k / max(count - 1, 1)
        p = p * p * (3 - 2 * p)
        z = 1 + zoom * (p if zoom_in else 1 - p)
        cw, ch = sw / z, sh / z
        x0, y0 = (sw - cw) / 2, (sh - ch) / 2
        pipe.write(src.resize((W, H), Image.Resampling.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch)).tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--site', required=True, type=Path)
    ap.add_argument('--images', required=True, type=Path)
    ap.add_argument('--out', required=True, type=Path)
    a = ap.parse_args()
    site, out = (ROOT / a.site if not a.site.is_absolute() else a.site), a.out
    raw = json.loads((site / 'anlatim-sahneleri.json').read_text())
    meta, segs = raw['meta'], raw['segments']
    conf = json.loads((ROOT / 'videos' / 'sesler.json').read_text())
    roles = meta.get('roles') or conf['roller']
    voices = {r: [conf['sesler'][k]['id'] for k in (v if isinstance(v, list) else [v])] for r, v in roles.items()}
    names = meta.get('voices', {})
    out.mkdir(parents=True, exist_ok=True)
    cache = out / '.tts'
    cache.mkdir(exist_ok=True)
    for d in ('gorseller', 'sesler'):
        (out / d).mkdir(exist_ok=True)

    # 1) Sesler ve zaman çizelgesi
    t = LEAD
    timeline, cues = [], []
    for i, s in enumerate(segs):
        start = 0.0 if i == 0 else t - SCENE_GAP / 2
        lines = []
        for j, ln in enumerate(s['lines']):
            wav = line_audio(ln['speaker'], ln['text'], voices, cache)
            d = duration(wav)
            lines.append({'speaker': ln['speaker'], 'text': ln['text'], 'wav': wav, 'start': t, 'end': t + d})
            label = names.get(ln['speaker'], '')
            cues.append((t, t + d, (label + ': ' if ln['speaker'] != 'anlatici' and label else '') + ln['text']))
            t += d + (GAP if j < len(s['lines']) - 1 else 0)
        t += SCENE_GAP
        timeline.append({'seg': s, 'lines': lines, 'start': start})
    total = t - SCENE_GAP + TAIL
    for i, sc in enumerate(timeline):
        sc['end'] = timeline[i + 1]['start'] if i + 1 < len(timeline) else total
    frames = [round(sc['start'] * FPS) for sc in timeline] + [round(total * FPS)]

    # Ana ses izi: her satır kendi zamanına yerleştirilir
    master = out / 'anlatim.wav'
    allines = [ln for sc in timeline for ln in sc['lines']]
    cmd = ['ffmpeg', '-y']
    for ln in allines:
        cmd += ['-i', str(ln['wav'])]
    f = ';'.join(f'[{k}:a]adelay={int(ln["start"] * 1000)}[d{k}]' for k, ln in enumerate(allines))
    f += ';' + ''.join(f'[d{k}]' for k in range(len(allines))) + f'amix=inputs={len(allines)}:normalize=0,apad=whole_dur={total:.3f}[o]'
    script = cache / 'mix.txt'
    script.write_text(f)
    run(*cmd, '-filter_complex_script', str(script), '-map', '[o]', '-t', f'{frames[-1] / FPS:.3f}', '-ar', '48000', '-ac', '1', str(master))
    run('ffmpeg', '-y', '-i', str(master), '-c:a', 'libmp3lame', '-b:a', '160k', str(out / 'anlatim.mp3'))

    # 2) Görüntü
    silent = out / '.sessiz.mp4'
    enc = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', str(silent)], stdin=subprocess.PIPE)
    scenes = []
    for i, sc in enumerate(timeline):
        n, s = i + 1, sc['seg']
        img = out / 'gorseller' / f'{n:02d}-gorsel.jpg'
        Image.open(a.images / s['image']).convert('RGB').resize((W * 2, H * 2), Image.Resampling.LANCZOS).save(img, quality=90)
        f0, f1 = frames[i], frames[i + 1]
        if s.get('clip'):
            # Konuşan klip (ağız-mimik): klibin sesi, sahnedeki ilgili satırın başlangıcına hizalanır.
            k = next(j for j, ln in enumerate(sc['lines']) if ln['speaker'] == s.get('clipSpeaker', ln['speaker']) and ln['speaker'] != 'anlatici')
            t0 = sc['lines'][k]['start'] - s.get('clipLead', 0.0)
            fdir = out / '.klip' / f'{n:02d}'
            if not fdir.exists():
                fdir.mkdir(parents=True)
                run('ffmpeg', '-y', '-i', str(a.images / s['clip']), '-vf', f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}', '-q:v', '2', str(fdir / '%05d.jpg'))
            cf = sorted(fdir.glob('*.jpg'))
            for f in range(f0, f1):
                j = min(max(round((f / FPS - t0) * FPS), 0), len(cf) - 1)
                enc.stdin.write(Image.open(cf[j]).convert('RGB').tobytes())
        else:
            render_scene(enc.stdin, img, f1 - f0, zoom_in=bool(n % 2))
        st, en = f0 / FPS, f1 / FPS
        sound = out / 'sesler' / f'{n:02d}-sahne.mp3'
        run('ffmpeg', '-y', '-ss', f'{st:.3f}', '-to', f'{en:.3f}', '-i', str(master), '-c:a', 'libmp3lame', '-b:a', '128k', str(sound))
        text = ' '.join(ln['text'] for ln in sc['lines'])
        spk = [names.get(ln['speaker'], ln['speaker']) for ln in sc['lines']]
        (out / f'{n:02d}-seslendirme.txt').write_text('\n'.join(f'{names.get(ln["speaker"], ln["speaker"])}: {ln["text"]}' for ln in sc['lines']) + '\n')
        scenes.append({'number': n, 'speaker': ' / '.join(dict.fromkeys(spk)), 'text': text, 'chapter': s['chapter'],
                       'lines': [{'speaker': names.get(ln['speaker'], ln['speaker']), 'role': ln['speaker'], 'text': ln['text'],
                                  'startSeconds': round(ln['start'], 3), 'endSeconds': round(ln['end'], 3)} for ln in sc['lines']],
                       'sourceImage': s['image'], 'imageFile': f'gorseller/{n:02d}-gorsel.jpg', 'image': f'gorseller/{n:02d}-gorsel.jpg',
                       'audioFile': f'sesler/{n:02d}-sahne.mp3', 'speechTextFile': f'{n:02d}-seslendirme.txt',
                       'startFrame': f0, 'endFrame': f1, 'startSeconds': st, 'endSeconds': en, 'durationSeconds': en - st,
                       'imageSha256': sha(img), 'audioDurationSeconds': duration(sound)})
    enc.stdin.close()
    if enc.wait():
        sys.exit('Video kodlanamadı')

    def ts(x):
        return f'{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{x % 60:06.3f}'
    (out / 'altyazi.vtt').write_text('WEBVTT\n\n' + '\n'.join(f'{k + 1}\n{ts(a0)} --> {ts(min(b0 + .25, cues[k + 1][0] - .02) if k + 1 < len(cues) else b0 + .25)}\n{c}\n' for k, (a0, b0, c) in enumerate(cues)))
    video = out / meta['videoFile']
    run('ffmpeg', '-y', '-i', str(silent), '-i', str(out / 'anlatim.mp3'),
        '-filter_complex', f"[0:v]subtitles=f={out / 'altyazi.vtt'}:force_style='{SUB_STYLE}'[v]",
        '-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '160k', '-t', f'{frames[-1] / FPS:.3f}', '-movflags', '+faststart', str(video))
    silent.unlink()
    master.unlink()

    with open(out / 'sahne-listesi.csv', 'w', newline='', encoding='utf-8-sig') as fh:
        w = csv.writer(fh)
        w.writerow(['Sahne', 'Başlangıç', 'Bitiş', 'Konu', 'Konuşmacı', 'Metin', 'Görsel', 'Ses'])
        for s in scenes:
            w.writerow([s['number'], s['startSeconds'], s['endSeconds'], s['chapter'], s['speaker'], s['text'], s['imageFile'], s['audioFile']])
    (out / 'anlatim.txt').write_text('\n\n'.join('\n'.join(f'{l["speaker"]}: {l["text"]}' for l in s['lines']) for s in scenes) + '\n')
    for name in ('ozgun-metin.txt', 'OKU.md'):
        shutil.copyfile(site / name, out / name)
    data = {'id': meta['id'], 'title': meta['title'], 'order': meta.get('order'), 'adaptation': meta.get('adaptation'), 'message': meta.get('message'),
            'sourceSha256': sha(site / 'ozgun-metin.txt'), 'model': MODEL, 'format': 'dialogue', 'audioMode': 'multi-voice',
            'voices': {names.get(r, r): [conf['sesler'][k]['ad'] for k in (v if isinstance(v, list) else [v])] for r, v in roles.items()},
            'fullAudioFile': 'anlatim.mp3', 'videoFile': meta['videoFile'], 'fps': FPS, 'frameCount': frames[-1],
            'durationSeconds': frames[-1] / FPS, 'masterAudioSha256': sha(out / 'anlatim.mp3'), 'videoSha256': sha(video), 'scenes': scenes}
    (out / 'sahneler.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print('HAZIR', video, f'{frames[-1] / FPS:.1f} sn', len(scenes), 'sahne')


if __name__ == '__main__':
    main()
