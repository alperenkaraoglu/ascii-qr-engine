# ASCII QR Engine

Metin ASCII art veya görsel girdilerini (`PNG`, `JPG`, `WebP`), üzerine gelindiğinde (`hover`) veya dokunulduğunda fiziksel piksel göçüyle gerçek ve taranabilir bir QR koda dönüştüren bağımsız Web Component (`<ascii-qr>`) ve vitrin arayüzü.

![ASCII QR Engine Vitrin Önizlemesi](./docs/preview.png)

## Öne Çıkan Özellikler

- **Tek Dosya, Sıfır Bağımlılık:** `ascii-qr.js` herhangi bir framework veya harici kütüphane gerektirmeden tüm modern tarayıcılarda çalışır.
- **Gerçek Fiziksel Piksel Göçü (`Uint32Array`):** Fade hilesi olmadan her mürekkep pikseli en yakın (`nearest-neighbor`) QR modülüne quadratic Bézier yörüngesiyle kayar; geri dönüşte 0 piksel farkla orijinal haline oturur.
- **Hız Korumalı Spring Fiziği:** `120 Hz` alt adımlı critically-damped spring fiziği sayesinde yarı yolda imleç çekilse bile momentum korunarak pürüzsüz geri dönüş sağlar; `prefers-reduced-motion` destekler.
- **Metin ASCII & Görsel (`src`) Desteği:** Hem `<pre>` içi metin ASCII art'ları hem görselleri destekler; şeffaf PNG'ler ve fotoğraf/gradyan sahneler (edge-clamp) dahil otomatik kırpar.
- **Otomatik Renk Paleti & Kontrast Kalibrasyonu (`theme="auto"`):** Yüklenen görselin zemin ve baskın rengini çıkarır, WCAG kontrastını koruyarak QR okunabilirliğini garanti eder.
- **9 Sabit Vitrin Kartı & Özel Yükleme ([index.html](./index.html)):** Sabit vitrin kartlarının yanı sıra `Kendi Görselini Dene` ile eklenen görseller (`PNG`, `JPG`, `WEBP` · en fazla `5 MB` · maks. `4096×4096 px` · en fazla `12` özel kart) anında palet uyumlu test edilebilir, tek tıkla kaldırılabilir ve iki biçimde gömme kodu üretir: **Tek Parça** *(görsel maks. `256 px` WebP `data:` URI olarak kodun içine gömülür, dosya eklemeden doğrudan yapıştırılır)* veya **Kısa Kod** *(`./assets/<dosya>` yolu)*.

## Hızlı Gömme (2 Satır)

Hiçbir dosya indirmeden şu iki satırı sitene yapıştırman yeterlidir:

```html
<script src="https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js"></script>
<ascii-qr value="https://github.com/alperenkaraoglu"></ascii-qr>
```

### Görsel ve Özel ASCII Kullanımı

```html
<!-- Görsel + otomatik zemin/renk paleti -->
<script src="https://alperenkaraoglu.github.io/ascii-qr-engine/ascii-qr.js"></script>
<ascii-qr src="https://alperenkaraoglu.github.io/ascii-qr-engine/assets/10-sky-bird.jpg" theme="auto" value="https://github.com/alperenkaraoglu"></ascii-qr>
```

Kendi sunucunda barındırmak istersen `ascii-qr.js` dosyasını indirip `<script src="./ascii-qr.js"></script>` biçiminde yerel yoldan da çağırabilirsin.

```html
<!-- Özel metin ASCII art -->
<ascii-qr theme="dark-gold" value="https://example.com" size="320">
  <pre>
   /\
  /  \
 /____\
  </pre>
</ascii-qr>
```

## Nitelikler

| Nitelik | Varsayılan | Açıklama |
| --- | --- | --- |
| `value` | `https://github.com/alperenkaraoglu` | QR kodun taşıyacağı URL veya metin |
| `src` | yok | Görsel yolu veya data URI (`PNG`, `JPG`, `WebP`) |
| `theme` | `dark-gold` (metin) / `auto` (görsel) | `auto`, `dark-gold`, `gold-dark`, `mono`, `light`, `dark-mono` |
| `size` | `360` | Piksel cinsinden kare boyut (`160..1024`) |
| `accent` | temaya göre | Başlangıç vurgu rengi |
| `bg` | temaya göre | Başlangıç arka plan rengi |
| `qr-fg` | temaya göre | QR modüllerinin rengi |
| `qr-bg` | temaya göre | QR arka plan (quiet zone) rengi |
| `label` | otomatik | Erişilebilirlik (`aria-label`) açıklaması |

## Workspace Skill'i

Bu repo aynı zamanda ajan iş akışı için [SKILL.md](./.agents/skills/ascii-qr-engine/SKILL.md) skill tanımını da içerir:

- Geçiş estetiği ve hareket hissi için `apple-design` ilkeleri
- Hover sonrası gerçek QR okunabilirliği için Playwright + `jsQR` doğrulaması
- Başka sitelere kolay gömülebilir tek dosya çıktısı

## Geliştirme ve Doğrulama

```bash
npm install
npm run build   # src/ascii-qr.template.js + qrcode-generator -> ascii-qr.js & assets-inline.js
npm test        # Playwright + jsQR ile vitrin, renk paleti, geri dönüş ve file:// testleri
```

## Lisans

[MIT](./LICENSE)
