/*
 * DİJİTAL İÇERİKLER · DERSLER
 * -----------------------
 * Videolar sınıflara değil derslere göre ayrılır. Her ders kendi rengiyle görünür.
 * Ana sayfada yalnızca en az bir videosu olan dersler gösterilir.
 *
 * dersler[]  : id, kademe (ilkokul/ortaokul/lise), ad, renk, ikon.
 * kaynakVideolar : Nazmi Bozoğlan'ın metinlerinden yapılan videoların hangi derslerde görüneceği.
 *              Bir video birden çok derste görünebilir.
 */
window.MERAK_DERSLER = {
  kademeler: [
    { id: 'ilkokul', ad: 'İlkokul' },
    { id: 'ortaokul', ad: 'Ortaokul' },
    { id: 'lise', ad: 'Lise' }
  ],
  dersler: [
    // İlkokul
    { id: 'ilk-turkce', kademe: 'ilkokul', ad: 'Türkçe', renk: '#e8590c', ikon: '📝' },
    { id: 'ilk-matematik', kademe: 'ilkokul', ad: 'Matematik', renk: '#1c7ed6', ikon: '➗' },
    { id: 'hayat-bilgisi', kademe: 'ilkokul', ad: 'Hayat Bilgisi', renk: '#2f9e44', ikon: '🌱' },
    { id: 'ilk-fen', kademe: 'ilkokul', ad: 'Fen Bilimleri', renk: '#0c8599', ikon: '🔬' },
    { id: 'ilk-sosyal', kademe: 'ilkokul', ad: 'Sosyal Bilgiler', renk: '#c2255c', ikon: '🗺️' },
    { id: 'din-ilkokul', kademe: 'ilkokul', ad: 'Din Kültürü ve Ahlak Bilgisi', renk: '#099268', ikon: '📖' },
    // Ortaokul
    { id: 'din-ortaokul', kademe: 'ortaokul', ad: 'Din Kültürü ve Ahlak Bilgisi', renk: '#099268', ikon: '📖' },
    { id: 'fen', kademe: 'ortaokul', ad: 'Fen Bilimleri', renk: '#0c8599', ikon: '🔬' },
    { id: 'turkce', kademe: 'ortaokul', ad: 'Türkçe', renk: '#e8590c', ikon: '📝' },
    { id: 'matematik', kademe: 'ortaokul', ad: 'Matematik', renk: '#1c7ed6', ikon: '➗' },
    { id: 'sosyal', kademe: 'ortaokul', ad: 'Sosyal Bilgiler', renk: '#c2255c', ikon: '🗺️' },
    { id: 'peygamberimizin-hayati', kademe: 'ortaokul', ad: 'Peygamberimizin Hayatı', renk: '#5f3dc4', ikon: '🕊️' },
    // Lise
    { id: 'din-lise', kademe: 'lise', ad: 'Din Kültürü ve Ahlak Bilgisi', renk: '#099268', ikon: '📖' },
    { id: 'biyoloji', kademe: 'lise', ad: 'Biyoloji', renk: '#2b8a3e', ikon: '🧬' },
    { id: 'fizik', kademe: 'lise', ad: 'Fizik', renk: '#364fc7', ikon: '🪐' },
    { id: 'kimya', kademe: 'lise', ad: 'Kimya', renk: '#d9480f', ikon: '⚗️' },
    { id: 'cografya', kademe: 'lise', ad: 'Coğrafya', renk: '#a5680a', ikon: '🌍' },
    { id: 'edebiyat', kademe: 'lise', ad: 'Türk Dili ve Edebiyatı', renk: '#c92a2a', ikon: '📚' },
    { id: 'tarih', kademe: 'lise', ad: 'Tarih', renk: '#862e9c', ikon: '🏛️' },
    { id: 'felsefe', kademe: 'lise', ad: 'Felsefe', renk: '#495057', ikon: '💭' },
    { id: 'lise-matematik', kademe: 'lise', ad: 'Matematik', renk: '#1c7ed6', ikon: '➗' }
  ],
  kaynakVideolar: {
    'su': ['fen', 'cografya', 'kimya'],
    'padisahin-sarayi': ['din-lise', 'tarih'],
    'organlar': ['fen', 'biyoloji'],
    'merhamet': ['din-ortaokul', 'din-lise'],
    'kullanma-kilavuzu': ['din-ortaokul', 'din-lise'],
    'yorungeler': ['din-lise', 'fizik'],
    'yoku-ispat': ['din-lise', 'felsefe'],
    'yaratilis-evreleri': ['din-lise', 'biyoloji'],
    'tesekkur': ['din-ilkokul', 'din-ortaokul'],
    'tarih-sinavi': ['din-lise', 'tarih'],
    'sinavin-tekrari': ['din-ortaokul', 'din-lise'],
    'sinav-hakki': ['din-lise', 'felsefe'],
    'atmosfer-tavan': ['din-lise', 'cografya'],
    'robot-yapan': ['din-ortaokul', 'din-lise', 'felsefe'],
    'ol-der': ['din-ortaokul', 'din-lise'],
    'kaldiramayacagi-yuk': ['din-lise'],
    'isi-egim': ['din-lise', 'fen', 'cografya'],
    'iki-deniz': ['din-lise', 'cografya'],
    'ibadetin-hikmetleri': ['din-ortaokul', 'din-lise'],
    'hayvanlar': ['hayat-bilgisi', 'fen', 'biyoloji'],
    'asilayici-ruzgarlar': ['din-lise', 'biyoloji'],
    'genisleyen-evren': ['din-lise', 'fizik'],
    'dunya-cennet': ['din-ortaokul', 'din-lise'],
    'elementler': ['fen', 'kimya'],
    'sefkatli-sultan': ['din-ilkokul', 'din-ortaokul'],
    'deizm-nedir': ['din-lise', 'felsefe'],
    'atmosfer': ['fen', 'cografya'],
    'bahce-duvari': ['din-ortaokul', 'fen'],
    'allahin-yaraticisi': ['din-ortaokul', 'din-lise'],
    'toprak-bitkiler': ['din-ortaokul', 'fen', 'biyoloji'],
    'ateizm-nedir': ['din-lise', 'felsefe'],
    'is-adami': ['din-ortaokul', 'din-lise'],
    'allah-buyuk': ['din-ortaokul', 'din-lise'],
    'tebesir': ['biyoloji'],
    'insan': ['fen', 'biyoloji'],
    'aspirin': ['fen', 'kimya'],
    'igne': ['fen', 'kimya'],
    'gunes-scuti': ['fen', 'fizik'],
    'galaksi': ['fen', 'fizik'],
    'dunya': ['fen', 'cografya']
  }
};
