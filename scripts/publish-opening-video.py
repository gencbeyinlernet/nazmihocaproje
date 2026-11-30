#!/usr/bin/env python3
"""Ana sayfadaki tek anlatıcılı videoları (aspirin, gunes-scuti, igne) yayına alır.

build-narrator-video.py çıktısını (OUT/<video>/) video-medya dalına anlatici-v2/<video>/ olarak
ekler; sitedeki sahneler.json, altyazı, sahne atölyesi (index.html), video sayfası (video.html) ve
assets/intro-series.js içindeki adresleri, süreyi ve sahne sayısını günceller.

  python3 scripts/publish-opening-video.py --out ÇIKTI_KLASÖRÜ aspirin gunes-scuti igne [--no-push]
"""
import argparse, json, os, re, shutil, subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = 'https://raw.githubusercontent.com/gencbeyinlernet/nazmihocaproje/{sha}/anlatici-v2/{v}/'


def git(*a, env=None):
    return subprocess.run(['git', *a], cwd=ROOT, check=True, capture_output=True, text=True, env=env).stdout.strip()


def label(sec):
    sec = round(sec); return f'{sec // 60} dakika {sec % 60} saniye'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--out', type=Path, required=True); ap.add_argument('videos', nargs='+')
    ap.add_argument('--no-push', action='store_true'); ap.add_argument('--tag', default='uzun-2026')
    a = ap.parse_args()
    git('fetch', '-q', 'origin', 'video-medya'); parent = git('rev-parse', 'origin/video-medya')
    with tempfile.TemporaryDirectory() as td:
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(td) / 'index'))
        git('read-tree', parent, env=env)
        for v in a.videos:
            git('rm', '-r', '-q', '--cached', '--ignore-unmatch', f'anlatici-v2/{v}', env=env)
            dst = Path(td) / 'anlatici-v2' / v
            shutil.copytree(a.out / v, dst, copy_function=os.link)
            for junk in dst.glob('.sessiz*'):
                junk.unlink()
            git('--work-tree', td, 'add', '-f', f'anlatici-v2/{v}', env=env)
        tree = git('write-tree', env=env)
    sha = git('commit-tree', tree, '-p', parent, '-m', f"Longer homepage videos: {', '.join(a.videos)}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01GwQsQamrKgY1snz75JvFhF")
    if not a.no_push:
        git('push', 'origin', f'{sha}:refs/heads/video-medya')
    intro = ROOT / 'assets' / 'intro-series.js'; js = intro.read_text()
    for v in a.videos:
        site = ROOT / 'flow-hazirlik' / v
        old = json.loads((site / 'sahneler.json').read_text())
        old_base = old['mediaBase']; old_sha = re.search(r'/([0-9a-f]{40})/', old_base).group(1)
        new = json.loads((a.out / v / 'sahneler.json').read_text()); new['mediaBase'] = RAW.format(sha=sha, v=v)
        (site / 'sahneler.json').write_text(json.dumps(new, ensure_ascii=False, indent=2) + '\n')
        for name in ('altyazi.vtt', 'anlatim.txt', 'sahne-listesi.csv'):
            shutil.copyfile(a.out / v / name, site / name)
        n, dur = len(new['scenes']), new['durationSeconds']
        # Sahne atölyesi: gömülü sahne verisi ve medya adresleri
        idx = (site / 'index.html').read_text()
        idx = re.sub(r'(<script id="scene-data" type="application/json">)(.*?)(</script>)',
                     lambda m: m.group(1) + json.dumps(new, ensure_ascii=False) + m.group(3), idx, count=1, flags=re.S)
        idx = idx.replace(f'/{old_sha}/anlatici-v2/{v}/', f'/{sha}/anlatici-v2/{v}/')
        (site / 'index.html').write_text(idx)
        # Video sayfası: adresler, süre, sahne sayısı, altyazı sürümü
        vid = (site / 'video.html').read_text()
        vid = vid.replace(f'/{old_sha}/anlatici-v2/{v}/', f'/{sha}/anlatici-v2/{v}/')
        vid = re.sub(r'\d+ dakika \d+ saniye · HD · \d+ sahne', f'{label(dur)} · HD · {n} sahne', vid)
        vid = re.sub(r'altyazi\.vtt\?v=[\w-]+', f'altyazi.vtt?v={a.tag}', vid)
        (site / 'video.html').write_text(vid)
        # Ana sayfa listesi (intro-series.js)
        m = re.search(r"\{id:'[^']+',title:'[^']+',topic:'[^']*',durationLabel:'[^']*',format:'single-narrator',videoUrl:'[^']*/anlatici-v2/%s/[^}]*\}" % re.escape(v), js)
        assert m, v
        item = m.group(0).replace(f'/{old_sha}/anlatici-v2/{v}/', f'/{sha}/anlatici-v2/{v}/')
        item = re.sub(r"topic:'\d+ sahne", f"topic:'{n} sahne", item)
        item = re.sub(r"durationLabel:'[^']*'", f"durationLabel:'{label(dur)}'", item)
        item = re.sub(r"altyazi\.vtt\?v=[\w-]+", f"altyazi.vtt?v={a.tag}", item)
        js = js[:m.start()] + item + js[m.end():]
        print(f'{v}: {n} sahne, {label(dur)} ({dur:.1f} sn), ses {new.get("voiceName")}')
    intro.write_text(js)
    print('medya', sha[:7])


if __name__ == '__main__':
    main()
