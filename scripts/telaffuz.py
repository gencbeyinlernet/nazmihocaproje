"""Seslendirme için telaffuz ipuçları.

ElevenLabs bazı Türkçe kelimeleri İngilizce okuyabiliyor (ör. "Ateistler" → "ey-ti-ist",
"can" → "ken"). Seslendirmeye giden metinde bu kelimeler Türkçe okunuş yazımıyla
değiştirilir ("Ateyistler", "De Ne A"); altyazı ve sitede asıl yazım kalır.
Kurallar videos/telaffuz.json dosyasındadır.

map_tts(text) → (seslendirme_metni, eşleme). eşleme[i], asıl metindeki i. harfin
seslendirme metnindeki [başlangıç, bitiş) aralığıdır; harf zamanlamaları bununla
asıl metne geri taşınır, böylece yazım uzunluğu değişse de altyazı kaymaz.
"""
import json, re
from pathlib import Path

_RULES = json.loads((Path(__file__).resolve().parents[1] / 'videos' / 'telaffuz.json').read_text())['kurallar']


def map_tts(text):
    cur, spans = text, [(i, i + 1) for i in range(len(text))]
    for r in _RULES:
        out, cmap, pos = [], [None] * len(cur), 0
        n = 0  # out uzunluğu
        for mo in re.finditer(r['desen'], cur):
            for k in range(pos, mo.start()):
                cmap[k] = (n + k - pos, n + k - pos + 1)
            out.append(cur[pos:mo.start()]); n += mo.start() - pos
            rep = mo.expand(r['yerine']); a, b = n, n + len(rep)
            out.append(rep); n = b
            L = mo.end() - mo.start()
            for q in range(L):
                s = a + (b - a) * q // L
                cmap[mo.start() + q] = (s, max(a + (b - a) * (q + 1) // L, s + 1))
            pos = mo.end()
        for k in range(pos, len(cur)):
            cmap[k] = (n + k - pos, n + k - pos + 1)
        out.append(cur[pos:]); n += len(cur) - pos
        new = ''.join(out)
        spans = [(min(cmap[s][0], len(new) - 1), min(cmap[e - 1][1], len(new))) for s, e in spans]
        cur = new
    return cur, spans


def for_tts(text):
    return map_tts(text)[0]


def remap_alignment(text, al):
    """ElevenLabs'ın seslendirme metnine ait harf zamanlamalarını asıl metne taşır."""
    _, spans = map_tts(text)
    st, en = al['character_start_times_seconds'], al['character_end_times_seconds']
    return {'characters': list(text),
            'character_start_times_seconds': [st[a] for a, b in spans],
            'character_end_times_seconds': [en[b - 1] for a, b in spans]}
