<?php
/*
 * DİJİTAL İÇERİKLER · VİDEO YORUMLARI
 * gencbeyinler.net üzerinde çalışır. Yorumlar yorum/veri/yorumlar.php dosyasında saklanır
 * (dosya PHP olarak çalıştırılırsa boş 404 döner; yorumlar yalnızca bu API üzerinden verilir).
 *
 * GET  api.php?video=<id>       -> o videonun yorumları
 * GET  api.php?video=hepsi      -> tüm yorumlar (gözden geçirme için)
 * POST api.php  {video, ad, yorum, site}  -> yeni yorum ('site' boş olmalı: bot tuzağı)
 * POST api.php  {sil: <yorum id>, anahtar: <veri/anahtar.txt içeriği>} -> yorumu siler
 *      (anahtar.txt yoksa silme kapalıdır; dosyayı sunucuda kendiniz oluşturun, depoya koymayın)
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$izinli = ['https://gencbeyinlernet.github.io', 'https://gencbeyinler.net', 'https://www.gencbeyinler.net'];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $izinli, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') { http_response_code(204); exit; }

$DIR = __DIR__ . '/veri';
if (!is_dir($DIR)) { @mkdir($DIR, 0750, true); }
if (!file_exists($DIR . '/.htaccess')) {
    @file_put_contents($DIR . '/.htaccess', "Require all denied\nDeny from all\n");
}
$DOSYA = $DIR . '/yorumlar.php';
$HIZ = $DIR . '/hiz.php';
const KORUMA = "<?php http_response_code(404); exit; ?>\n";
$EN_FAZLA_YORUM = 20000;

function cevap($kod, $veri) { http_response_code($kod); echo json_encode($veri, JSON_UNESCAPED_UNICODE); exit; }
function oku($f) {
    if (!file_exists($f)) return [];
    $s = (string)file_get_contents($f);
    if (strncmp($s, KORUMA, strlen(KORUMA)) === 0) $s = substr($s, strlen(KORUMA));
    $j = json_decode($s, true);
    return is_array($j) ? $j : [];
}
function temizle($s, $max) {
    $s = (string)$s;
    if (!mb_check_encoding($s, 'UTF-8')) return '';
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s);
    $s = preg_replace("/\r\n?/", "\n", $s);
    $s = preg_replace("/\n{3,}/", "\n\n", $s);
    $s = trim($s);
    return mb_substr($s, 0, $max);
}
function kilitli($dosya, $islem) {
    $fp = fopen($dosya . '.lock', 'c');
    if (!$fp) cevap(500, ['hata' => 'Sunucu dosyası açılamadı.']);
    flock($fp, LOCK_EX);
    try { return $islem(); } finally { flock($fp, LOCK_UN); fclose($fp); }
}
function yaz($f, $veri) {
    $tmp = $f . '.tmp';
    file_put_contents($tmp, KORUMA . json_encode($veri, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    rename($tmp, $f);
}
function disari($y) { return ['id' => $y['id'], 'video' => $y['video'], 'ad' => $y['ad'], 'yorum' => $y['yorum'], 'zaman' => $y['zaman']]; }

$yontem = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($yontem === 'GET') {
    $video = strtolower((string)($_GET['video'] ?? ''));
    if (!preg_match('/^[a-z0-9-]{2,60}$/', $video)) cevap(400, ['hata' => 'Video belirtilmedi.']);
    $hepsi = oku($DOSYA);
    $liste = [];
    foreach ($hepsi as $y) {
        if ($video === 'hepsi' || $y['video'] === $video) $liste[] = disari($y);
    }
    cevap(200, ['yorumlar' => $liste]);
}

if ($yontem !== 'POST') cevap(405, ['hata' => 'Desteklenmeyen istek.']);

$ham = file_get_contents('php://input', false, null, 0, 20000);
$g = json_decode((string)$ham, true);
if (!is_array($g)) cevap(400, ['hata' => 'Geçersiz istek.']);

// Silme (yalnızca sunucudaki anahtar dosyası varsa)
if (isset($g['sil'])) {
    $anahtarDosya = $DIR . '/anahtar.txt';
    $dogru = file_exists($anahtarDosya) ? trim((string)file_get_contents($anahtarDosya)) : '';
    if ($dogru === '' || strlen($dogru) < 16 || !hash_equals($dogru, (string)($g['anahtar'] ?? ''))) cevap(403, ['hata' => 'Yetki yok.']);
    $id = (string)$g['sil'];
    $kalan = kilitli($DOSYA, function () use ($DOSYA, $id) {
        $hepsi = array_values(array_filter(oku($DOSYA), fn($y) => $y['id'] !== $id));
        yaz($DOSYA, $hepsi);
        return count($hepsi);
    });
    cevap(200, ['tamam' => true, 'kalan' => $kalan]);
}

// Bot tuzağı: görünmeyen alan doldurulmuşsa sessizce kabul edilmiş gibi dön
if (!empty($g['site'])) cevap(200, ['tamam' => true]);

$video = strtolower((string)($g['video'] ?? ''));
if (!preg_match('/^[a-z0-9-]{2,60}$/', $video) || $video === 'hepsi') cevap(400, ['hata' => 'Video bilgisi geçersiz.']);
$ad = temizle($g['ad'] ?? '', 40);
if ($ad === '') $ad = 'Misafir';
$yorum = temizle($g['yorum'] ?? '', 1500);
if (mb_strlen($yorum) < 3) cevap(400, ['hata' => 'Yorum en az 3 karakter olmalı.']);

// Hız sınırı: aynı bağlantıdan 10 dakikada en fazla 8 yorum (IP saklanmaz, yalnızca özeti tutulur)
$ip = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? ($_SERVER['REMOTE_ADDR'] ?? '');
$ipOzet = substr(hash('sha256', 'dijital-icerikler|' . $ip), 0, 20);
$simdi = time();

$sonuc = kilitli($DOSYA, function () use ($DOSYA, $HIZ, $ipOzet, $simdi, $video, $ad, $yorum, $EN_FAZLA_YORUM) {
    $hiz = oku($HIZ);
    foreach ($hiz as $k => $zamanlar) {
        $hiz[$k] = array_values(array_filter((array)$zamanlar, fn($t) => $t > $simdi - 600));
        if (!$hiz[$k]) unset($hiz[$k]);
    }
    if (count($hiz[$ipOzet] ?? []) >= 8) return ['kod' => 429, 'veri' => ['hata' => 'Çok sık yorum gönderildi. Birkaç dakika sonra tekrar deneyin.']];
    $hepsi = oku($DOSYA);
    if (count($hepsi) >= $EN_FAZLA_YORUM) return ['kod' => 503, 'veri' => ['hata' => 'Yorum kutusu dolu.']];
    $y = ['id' => bin2hex(random_bytes(8)), 'video' => $video, 'ad' => $ad, 'yorum' => $yorum, 'zaman' => gmdate('c', $simdi)];
    $hepsi[] = $y;
    yaz($DOSYA, $hepsi);
    $hiz[$ipOzet][] = $simdi;
    yaz($HIZ, $hiz);
    return ['kod' => 201, 'veri' => ['tamam' => true, 'yorum' => disari($y)]];
});
cevap($sonuc['kod'], $sonuc['veri']);
