"""Seslendirme için telaffuz ipuçları.

ElevenLabs bazı Türkçe kelimeleri İngilizce bir kelimeye benzetip yanlış okuyabiliyor
(ör. "can" → "ken"). Seslendirmeye giden metinde bu kelimeler aynı uzunlukta bir
yazımla değiştirilir ("can" → "cân"); altyazı ve sitede doğru yazım kalır.
Değişiklik harf sayısını korur, böylece ses–altyazı zaman hizalaması bozulmaz.
Kurallar videos/telaffuz.json dosyasındadır.
"""
import json, re
from pathlib import Path

_RULES = json.loads((Path(__file__).resolve().parents[1] / 'videos' / 'telaffuz.json').read_text())['kurallar']


def for_tts(text):
    out = text
    for r in _RULES:
        out = re.sub(r['desen'], r['yerine'], out)
    assert len(out) == len(text), 'telaffuz kuralı harf sayısını değiştirmemeli'
    return out
