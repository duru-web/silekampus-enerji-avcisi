# ŞileKampüs: Enerji Avcısı

Işık Üniversitesi Şile Kampüsü'nde geçen, kurulum gerektirmeyen 3B tarayıcı oyunu ve interaktif web platformu.

## Özellikler

- **Giriş Hikâyesi (GSAP + ScrollTrigger):** Kaydırmaya bağlı "Elektrikler Kesiliyor" animasyonu, kararan gökyüzü, beliren yıldızlar ve soldan sağa sönen kampüs pencereleri.
- **3B Kampüs Oyunu (Three.js):**
  - 7 kampüs binası (`Yemekhane`, `LMF`, `AMF`, `DK`, `SFL`, `Sosyal`, `Yurtlar`), `CanvasTexture` pencereler ve görev tamamlandığında aydınlanma efekti.
  - Eklem pivotlu low-poly öğrenci karakteri (`WASD` / Ok tuşları, `SHIFT` koşu + hız partikülleri, `SPACE` zıplama), canlı kıyafet rengi değişimi.
  - X/Z eksenlerinde kayan AABB çarpışma kontrolü ve fareyle sürükle-döndür / tekerlek zoom destekli 3. şahıs kamera.
  - 12 adet enerji küresi, görev hedef ışını (beacon) ve `160x160` yuvarlak mini harita.
- **Görev Motoru & Web Audio API:** 3 aşamalı görev akışı, kronometre (son 15 sn kırmızı uyarı), toast bildirimler, oyun sonu rozet modalı ve harici `.mp3` gerektirmeyen synth ses efektleri.
- **Gerçek Kampüs Haritası (Leaflet + OpenStreetMap):** `41.1680, 29.5630` merkezli özel `DivIcon` markerlar, kesikli görev rotası ve popup detayları.
- **Skor & Enerji Analitiği (Chart.js + localStorage):** Gerçek oyun skorları, `Bar` / `Line` / `Pie` grafik geçişleri ve rastgele veri simülasyonu.

## Dosya Yapısı

```text
silekampus/
├── index.html
├── css/
│   └── style.css
└── js/
    ├── config.js
    ├── main.js
    ├── scrollIntro.js
    ├── game3d.js
    ├── missions.js
    ├── campusMap.js
    └── statsChart.js
```

## Yerel Çalıştırma

ES Modules (`type="module"`) kullanıldığı için dosyayı yerel bir HTTP sunucusuyla açman gerekir:

```bash
python3 -m http.server 8080
```

Ardından tarayıcıda `http://localhost:8080` adresini açabilirsin (veya VS Code **Live Server** eklentisini kullanabilirsin).

## GitHub Pages ile Yayınlama

Bu proje tamamen statik HTML/CSS/JS dosyalarından oluştuğu için doğrudan **Settings → Pages → Deploy from a branch (`main` / `/root`)** seçerek ücretsiz olarak yayınlanabilir.
