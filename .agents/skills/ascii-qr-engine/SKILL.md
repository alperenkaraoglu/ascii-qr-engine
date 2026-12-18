---
name: ascii-qr-engine
description: >-
  Converts text or image-based ASCII art into an interactive, animated component
  that transforms into a real, scannable QR code on hover, ready to embed into
  other websites. Use when creating, refining, or verifying ASCII-art-to-QR hover
  experiences.
---

# ASCII QR Engine

Metin veya görsel olarak verilen ASCII art'ları, üzerine gelindiğinde (hover) gerçek ve taranabilir bir QR koda dönüşen etkileşimli, animasyonlu bir yapıya çevir.

## Çerçeve (Zorunlu)

1. **Geçiş estetiği ve hareket hissi:** Animasyonun karakteri, ritmi ve geçiş hissi için `apple-design` skill'ini kullan.
2. **Gerçek QR doğrulaması:** Hover geçişi tamamlandığında oluşan QR kodun gerçekten okunabildiğini (ve beklenen veriyi ürettiğini) `playwright` ile test edip doğrula.
3. **Gömülebilir çıktı:** Üretilen sonuç başka sitelere kolayca gömülebilir olsun; teslimde kısa bir gömme/kullanım örneği ver.

## Serbest Alan

Yukarıdaki üç çerçeve kuralı dışındaki tüm teknik ve görsel detaylar (render yöntemi, animasyon tekniği, kütüphane seçimi, renk/tipografi, gömme mekanizması ve dosya yapısı) serbesttir; her görev için en temiz ve uygun çözümü seç.

## Tamamlanma Ölçütü

- Girdi (metin veya görsel ASCII art) etkileşimli ASCII-to-QR yapısına dönüştürülmüş olmalı.
- `apple-design` rehberliği geçiş estetiği ve hareket hissine yansıtılmış olmalı.
- Playwright testi, hover tamamlandıktan sonraki ekrandaki QR kodun gerçekten decode edildiğini ve hedef içerikle eşleştiğini göstermeli.
- Çıktı başka bir siteye kolayca gömülebilir durumda olmalı.
