#!/usr/bin/env python3
"""Tek anlatıcılı kütüphane videolarına altyazısız, temiz kapak görselleri üretir.

Kapak, videonun ilk sahne görselinden alınır (animasyonlu videolarda
flow-hazirlik/animasyon/<id>/01.jpg, diğerlerinde ilk sahnenin fotoğraf kesiti).
Kapaklar video-medya dalına kutuphane/kapak/<id>.jpg olarak eklenir; manifest ve
assets/video-library-data.js yeni adreslere yönlendirilir. ElevenLabs kredisi harcamaz.

  python3 scripts/rebuild-library-posters.py [--no-push]
"""
import argparse, importlib.util, json, os, subprocess, tempfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('lib', ROOT / 'scripts' / 'build-library-narrator.py')
lib = importlib.util.module_from_spec(spec); spec.loader.exec_module(lib)
RAW = 'https://raw.githubusercontent.com/gencbeyinlernet/nazmihocaproje/{sha}/kutuphane/{folder}/{id}.jpg'


def git(*a, env=None):
    return subprocess.run(['git', *a], cwd=ROOT, check=True, capture_output=True, text=True, env=env).stdout.strip()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--no-push', action='store_true')
    ap.add_argument('--generated', type=Path, help='Videoya özel üretilmiş kapaklar: DIR/<id>.png (öncelikli)')
    ap.add_argument('--folder', default='kapak2', help='Medya dalındaki klasör (fotoğraf: kapak2; yeniden üretilen fotoğraf: kapak3; geçici tasarım: kapak-tasarim)')
    ap.add_argument('--ids', type=Path, help='Yalnız bu dosyadaki video kimlikleri (satır başına bir)')
    a = ap.parse_args()
    only = set(a.ids.read_text().split()) if a.ids else None
    gen = {p.stem: p for p in a.generated.glob('*.png')} if a.generated else {}
    mpath = ROOT / 'videos' / 'manifest.json'; m = json.loads(mpath.read_text())
    job = json.loads(subprocess.check_output(['node', 'scripts/export-video-jobs.cjs'], cwd=ROOT))
    stories = {s['id']: s for s in job['stories']}
    marker = f'/kutuphane/{a.folder}/'
    # Fotoğraf kapak (kapak2) her şeyin yerini alır; tasarım kapak fotoğraf kapağın yerini almaz.
    # Sıra: tasarım < fotoğraf (kapak2) < yeniden üretilmiş fotoğraf (kapak3); alt sıradaki üsttekinin yerini almaz.
    rank = {'kapak-tasarim': 0, 'kapak2': 1, 'kapak3': 2}
    cur = lambda v: max([r for f, r in rank.items() if f'/kutuphane/{f}/' in v.get('poster', '')] or [-1])
    todo = [v for v in m['videos'].values() if v.get('format') == 'single-narrator' and v['id'] in gen
            and (only is None or v['id'] in only)
            and marker not in v.get('poster', '') and rank.get(a.folder, 1) >= cur(v)]
    if not todo:
        print('Yenilenecek kapak yok'); return
    with tempfile.TemporaryDirectory() as td:
        cache = Path(td) / 'foto'; cache.mkdir()
        out = Path(td) / 'kutuphane' / 'kapak'; out.mkdir(parents=True)
        out2 = Path(td) / 'kutuphane' / a.folder; out2.mkdir(parents=True)
        for v in todo:
            art = ROOT / 'flow-hazirlik' / 'animasyon' / v['id'] / '01.jpg'
            folder = a.folder
            v['_folder'] = folder
            if v['id'] in gen:
                src = gen[v['id']]
            elif art.exists():
                src = art
            else:
                first = next(s for s in stories[v['id']]['scenes'] if s['text'].strip())
                src = lib.photo_image(job['photos'][first['photo']] | {'key': first['photo']}, cache)
            im = Image.open(src).convert('RGB')
            w, h = im.size; th = round(w * 9 / 16)
            if th <= h:
                im = im.crop((0, (h - th) // 2, w, (h - th) // 2 + th))
            im.resize((640, 360), Image.Resampling.LANCZOS).save(out2 / f"{v['id']}.jpg", quality=84, optimize=True)
        git('fetch', '-q', 'origin', 'video-medya'); parent = git('rev-parse', 'origin/video-medya')
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(td) / 'index'))
        git('read-tree', parent, env=env); git('--work-tree', td, 'add', '-f', f'kutuphane/{a.folder}', env=env)
        tree = git('write-tree', env=env)
    sha = git('commit-tree', tree, '-p', parent, '-m', f'Add {len(todo)} subtitle-free library video posters\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01GwQsQamrKgY1snz75JvFhF')
    if not a.no_push:
        git('push', 'origin', f'{sha}:refs/heads/video-medya')
    for v in todo:
        m['videos'][v['id']]['poster'] = RAW.format(sha=sha, folder=v.pop('_folder'), id=v['id'])
    mpath.write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n')
    order = {s['id']: i for i, s in enumerate(job['stories'])}
    vids = sorted(m['videos'].values(), key=lambda v: order.get(v['id'], 9999))
    (ROOT / 'assets' / 'video-library-data.js').write_text("'use strict';\nwindow.MERAK_VIDEO_LIBRARY = " + json.dumps({'version': m['version'], 'videos': vids}, ensure_ascii=False, indent=2) + ';\n')
    print(f'{len(todo)} kapak yenilendi (medya {sha[:7]})')


if __name__ == '__main__':
    main()
