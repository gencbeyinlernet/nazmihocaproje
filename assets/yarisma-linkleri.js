/*
 * DİJİTAL İÇERİKLER · KAHOOT YARIŞMA BAĞLANTILARI
 * -------------------------------------------
 * Kahoot bağlantısını ilgili satırdaki link:'' tırnaklarının arasına yapıştırın.
 * Örnek: link:'https://kahoot.it/challenge/01234567'
 * Boş bırakılan yarışmalar sitede "Yakında" olarak görünür.
 * Yeni yarışma eklemek için bir satırı kopyalayıp id'sini değiştirmeniz yeterli.
 */
window.MERAK_YARISMALAR = [
  { id: 'tebesir', grup: 'seri', baslik: 'Tebeşir Çizdi Hocam', alt: 'Sınıfta bir hikâye yarışması', video: 'tebesir', link: '' },
  // Yeni video serisi (video: videonun kimliği; yarışma düğmesi o videonun kartında da çıkar)
  { id: 'allah-buyuk', grup: 'seri', baslik: 'Allah Ne Kadar Büyüktür?', alt: '1. Bölüm yarışması', video: 'allah-buyuk', link: '' },
  { id: 'insan', grup: 'seri', baslik: 'İnsan ve Robot', alt: '2. Bölüm yarışması', video: 'insan', link: '' },
  { id: 'dunya', grup: 'seri', baslik: 'Hizmetçimiz Dünya', alt: '3. Bölüm yarışması', video: 'dunya', link: '' },
  { id: 'galaksi', grup: 'seri', baslik: 'Galaksiler ve Allahu Ekber', alt: '4. Bölüm yarışması', video: 'galaksi', link: '' },

  // Ders yarışmaları (ders: assets/dersler.js içindeki ders kimliği; düğme o dersin sayfasında da çıkar)
  { id: 'ders-din-ortaokul', grup: 'ders', baslik: 'Din Kültürü ve Ahlak Bilgisi (Ortaokul) Yarışması', alt: 'Din Kültürü ve Ahlak Bilgisi (Ortaokul) videolarından sorular', ders: 'din-ortaokul', link: '' },
  { id: 'ders-fen', grup: 'ders', baslik: 'Fen Bilimleri Yarışması', alt: 'Fen Bilimleri videolarından sorular', ders: 'fen', link: '' },
  { id: 'ders-din-lise', grup: 'ders', baslik: 'Din Kültürü ve Ahlak Bilgisi (Lise) Yarışması', alt: 'Din Kültürü ve Ahlak Bilgisi (Lise) videolarından sorular', ders: 'din-lise', link: '' },
  { id: 'ders-biyoloji', grup: 'ders', baslik: 'Biyoloji Yarışması', alt: 'Biyoloji videolarından sorular', ders: 'biyoloji', link: '' },
  { id: 'ders-fizik', grup: 'ders', baslik: 'Fizik Yarışması', alt: 'Fizik videolarından sorular', ders: 'fizik', link: '' },
  { id: 'ders-kimya', grup: 'ders', baslik: 'Kimya Yarışması', alt: 'Kimya videolarından sorular', ders: 'kimya', link: '' },
  { id: 'ders-cografya', grup: 'ders', baslik: 'Coğrafya Yarışması', alt: 'Coğrafya videolarından sorular', ders: 'cografya', link: '' }
];
