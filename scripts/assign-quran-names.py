#!/usr/bin/env python3
"""Hikâye karakterlerine Kur'an'da geçen isimleri atar; her videonun isim çifti farklıdır.

Kız isimleri: Kur'an'da adıyla geçen tek kadın Hz. Meryem'dir; diğerleri Kur'an'da geçen ve
Türkiye'de kız ismi olarak kullanılan kelimelerdir (Kevser, Tesnim, Selsebil ...).
Erkek isimleri: Kur'an'da adı geçen isimlerdir.
Bir peygamberi anlatan hikâyede çocuk karaktere o peygamberin adı verilmez.

Çıktı: videos/isimler.json ve assets/name-map.js. Türkçe ekler ünlü uyumuna göre düzeltilir.
  python3 scripts/assign-quran-names.py
"""
import json, re, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GIRLS = ['Kevser', 'Tesnim', 'Selsebil', 'Firdevs', 'Sidre', 'Hüda', 'Meryem', 'Nur', 'Şifa', 'Tuba',
         'Ravza', 'Saliha', 'Kamer', 'Sena', 'Rüya', 'Hilal']
BOYS = ['Yahya', 'Yunus', 'Lokman', 'Zeyd', 'İmran', 'İdris', 'Harun', 'Davut', 'Süleyman', 'İlyas',
        'Zekeriya', 'Yakup', 'İsmail', 'İshak', 'Salih', 'Eyüp', 'Yusuf', 'Musa', 'İbrahim', 'Âdem',
        'Nuh', 'Hud', 'Şuayp', 'Üzeyir', 'Ahmed', 'Elyesa', 'İsa']
OLD_GIRLS = {'Zehra', 'Elif', 'Duru', 'Asya', 'Defne', 'Selin', 'Eylül', 'Meryem', 'Zeynep'}
OLD_BOYS = {'Ömer', 'Deniz', 'Arda', 'Kerem', 'Can', 'Bora', 'Mert', 'Eymen', 'Yusuf', 'Emre'}
VOWELS = 'aıoueiöüâîû'
BACK = set('aıouâû')


def genitive(name):
    """İsim + ilgi hâli eki (’in, ’nın ...)."""
    last = [c for c in name.lower() if c in VOWELS][-1]
    if last in 'aı' or last == 'â': v = 'ı'
    elif last in 'ou' or last == 'û': v = 'u'
    elif last in 'ei' or last == 'î': v = 'i'
    else: v = 'ü'
    return name + '’' + ('n' if name[-1].lower() in VOWELS else '') + v + 'n'


def rename(text, mapping):
    for old, new in mapping.items():
        # Hz. Meryem gibi saygı ifadeleri değişmez; yalnız karakter adı değişir.
        pat = re.compile(rf'(?<!Hz\. )(?<![\wçğıöşüÇĞİÖŞÜÂÎÛ]){re.escape(old)}([’\'][a-zçğıöşü]+)?(?![\wçğıöşü])')
        def sub(m):
            if m.group(1):
                suf = m.group(1)[1:]
                if re.fullmatch(r'n?[ıiuü]n', suf):
                    return genitive(new)
                return new + m.group(1)  # bilinmeyen ek: olduğu gibi (kontrol listesine düşer)
            return new
        text = pat.sub(sub, text)
    return text


def main():
    stories = json.loads(subprocess.check_output(['node', 'scripts/export-video-jobs.cjs'], cwd=ROOT))['stories']
    out, used, prev = {}, set(), (None, None)
    gi = bi = 0
    for s in stories:
        chars = s.get('characters') or []
        if not chars:  # karakter listesi olmayan hikâyelerde isimleri metinden bul
            body = ' '.join(x['text'] for x in s['scenes'])
            chars = [o for o in sorted(OLD_GIRLS | OLD_BOYS) if re.search(rf'(?<!Hz\. )(?<![\wçğıöşü]){o}(?![\wçğıöşü])', body)]
        if not chars:
            continue
        ctx = ' '.join([s.get('topic', ''), s['title']] + [x['text'] for x in s['scenes']])
        banned = {n for n in BOYS + GIRLS if re.search(rf'Hz\. {n}\b', ctx) or (n in s.get('topic', ''))}
        girl_old = [c for c in chars if c in OLD_GIRLS]
        boy_old = [c for c in chars if c not in OLD_GIRLS]
        for _ in range(len(GIRLS) * len(BOYS)):
            g, b = GIRLS[gi % len(GIRLS)], BOYS[bi % len(BOYS)]
            gi += 1; bi += 7 if gi % len(GIRLS) == 0 else 1
            if (g, b) in used or g in banned or b in banned or g == prev[0] or b == prev[1]:
                continue
            break
        used.add((g, b)); prev = (g, b)
        mapping = {}
        for o in girl_old: mapping[o] = g
        for o in boy_old: mapping[o] = b
        out[s['id']] = mapping
    (ROOT / 'videos' / 'isimler.json').write_text(json.dumps({
        'aciklama': "Karakter adları Kur'an'da geçen isimlerden seçilmiştir; her videonun isim çifti farklıdır.",
        'kiz': GIRLS, 'erkek': BOYS, 'hikayeler': out}, ensure_ascii=False, indent=1) + '\n')
    (ROOT / 'assets' / 'name-map.js').write_text("'use strict';\n// Videolardaki karakter adları (scripts/assign-quran-names.py)\nwindow.MERAK_NAME_MAP = " + json.dumps(out, ensure_ascii=False) + ';\n')
    print(len(out), 'hikâyeye', len(used), 'farklı isim çifti atandı')


if __name__ == '__main__':
    main()
