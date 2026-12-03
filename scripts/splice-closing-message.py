#!/usr/bin/env python3
"""Kapanış mesajı yanlış ya da eksik olan videolarda yalnız son cümleyi seslendirir.

Anlatımın değişmeyen kısmı (önbellekteki tts.json) korunur; "Bu hikâyenin mesajı: ..."
cümlesi ElevenLabs ile tek başına seslendirilip sona eklenir ve zaman hizalaması birleştirilir.
Mesajı hiç olmayan videoda cümle, anlatımın sonuna kısa bir duraklamayla eklenir.
Böylece bütün anlatımı yeniden seslendirmek yerine yalnız bir cümlenin kredisi harcanır.
Ardından video build-library-narrator.py ile önbellekten (kredisiz) yeniden üretilir.

  python3 scripts/splice-closing-message.py --out LIB_DIR --ledger DEFTER --budget 100000 [--only id,id] [--dry-run]
"""
import argparse, base64, importlib.util, json, re, subprocess, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('lib', ROOT / 'scripts' / 'build-library-narrator.py')
lib = importlib.util.module_from_spec(spec); spec.loader.exec_module(lib)
HEAD = 'Bu hikâyenin mesajı: '
PAUSE = 0.5  # mesajı olmayan anlatımın sonu ile eklenen mesaj arasındaki duraklama (sn)
SPLIT = r'(?<=[.!?])(?<!Hz\.)(?<!\d\.)\s+'


def tts(text, previous, voice_id):
    """Son cümleyi önceki metni bağlam vererek seslendirir (ses tonu kesintisiz kalsın)."""
    for body in ({'previous_text': previous}, {}):
        data = dict({'text': text, 'model_id': lib.nar.MODEL, 'language_code': 'tr',
                     'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75}}, **body)
        req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps?output_format=mp3_44100_128',
                                     data=json.dumps(data).encode(), headers={'Content-Type': 'application/json', 'xi-api-key': 'proxy-injected'})
        try:
            resp = urllib.request.urlopen(req, timeout=300)
        except urllib.error.HTTPError as e:
            msg = e.read()[:300].decode(errors='replace')
            if e.code == 400 and body:
                continue  # model önceki metin desteklemiyorsa onsuz dene
            raise RuntimeError(f'{e.code} {msg}')
        out = json.load(resp); cost = resp.headers.get('character-cost')
        out['_cost'] = int(cost) if cost and cost.isdigit() else None
        return out


def wav(mp3_bytes, path, dur=None):
    src = path.with_suffix('.mp3'); src.write_bytes(mp3_bytes)
    # apad: ses istenen süreden kısaysa sessizlikle tamamlanır, zamanlama kaymaz
    cmd = ['ffmpeg', '-y', '-v', 'error', '-i', str(src)] + (['-af', 'apad', '-t', f'{dur:.3f}'] if dur else []) + ['-ar', '44100', '-ac', '1', str(path)]
    subprocess.run(cmd, check=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--ledger', type=Path, required=True); ap.add_argument('--budget', type=int, default=100000)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--only', default='', help='virgülle ayrılmış kimlikler; diğer klasörlere dokunulmaz')
    a = ap.parse_args()
    only = {x for x in a.only.split(',') if x}
    lib.LEDGER, lib.BUDGET = a.ledger, a.budget
    stories = {s['id']: s for s in json.loads(subprocess.check_output(['node', 'scripts/export-video-jobs.cjs'], cwd=ROOT))['stories']}
    done = []
    for d in sorted(p for p in a.out.iterdir() if (p / 'tts.json').exists()):
        sid = d.name; story = stories.get(sid, {}); core = (story.get('core') or '').strip()
        if not core or (only and sid not in only):
            continue
        head = story.get('coreHead') or HEAD
        r = json.loads((d / 'tts.json').read_text()); text = r['text']
        k = max(text.rfind(HEAD), text.rfind(head))
        new_msg = head + re.split(SPLIT, core)[0]
        if k >= 0 and text[k:] == new_msg:
            continue
        print(f'{sid}: "{text[k:][:70] if k >= 0 else "(mesaj yok)"}" → "{new_msg[:90]}"')
        if a.dry_run:
            continue
        al = r['alignment']; chars, st, en = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
        if k < 0:  # mesaj yok: anlatımın sonuna boşluk + mesaj eklenir
            cut = en[-1] + PAUSE
            chars, st, en = chars + [' '], st + [en[-1]], en + [cut]
            k = len(text) + 1; text = text + ' '
        else:
            cut = (en[k - 2] + st[k]) / 2
        est = lib.reserve(sid + ':mesaj', new_msg)
        try:
            n = tts(lib.TELAFFUZ.for_tts(new_msg), text[max(0, k - 600):k].strip(), lib.VOICES[r.get('voice', lib.VOICE_DEFAULT)]['id'])
        except Exception:
            lib.settle(sid + ':mesaj', est, 0); raise
        lib.settle(sid + ':mesaj', est, n.pop('_cost', None))
        nal = n['alignment']
        assert len(nal['characters']) == len(new_msg), sid
        nal['characters'] = list(new_msg)
        with tempfile.TemporaryDirectory() as td:
            td = Path(td)
            wav(base64.b64decode(r['audio_base64']), td / 'a.wav', cut)
            wav(base64.b64decode(n['audio_base64']), td / 'b.wav')
            (td / 'l.txt').write_text(f"file '{td / 'a.wav'}'\nfile '{td / 'b.wav'}'\n")
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(td / 'l.txt'),
                            '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', str(td / 'c.mp3')], check=True)
            audio = (td / 'c.mp3').read_bytes()
        (d / 'tts.onceki.json').write_text((d / 'tts.json').read_text())
        new = {'audio_base64': base64.b64encode(audio).decode(), 'text': text[:k] + new_msg, 'voice': r.get('voice', lib.VOICE_DEFAULT),
               'alignment': {'characters': chars[:k] + nal['characters'],
                             'character_start_times_seconds': st[:k] + [t + cut for t in nal['character_start_times_seconds']],
                             'character_end_times_seconds': en[:k] + [t + cut for t in nal['character_end_times_seconds']]}}
        (d / 'tts.json').write_text(json.dumps(new))
        (d / 'done.json').unlink(missing_ok=True)  # video önbellekten yeniden üretilecek
        done.append(sid)
    print(len(done), 'videonun kapanış cümlesi yenilendi:', ','.join(done))


if __name__ == '__main__':
    main()
