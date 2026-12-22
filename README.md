# Sobe

Telefon kamerasıyla, gerçek hayatta oynanan lazer tag oyunu. Telefonunu arkadaşına doğrult, nişan al, ateş et.
Uygulama indirmek gerekmez; tarayıcıda açılır.

![Sobe lobisi: sol ve sağ takım](docs/lobi.jpg)

## Özellikler

- **Gerçek nişan:** Kamera, rakibin vücudunu telefonda algılar. Kafa, gövde, kol ve bacak farklı hasar alır.
- **Üç mod:** 1v1, takım (4v4'e kadar) ve herkes tek (3–8 kişi).
- **On silah:** Tabanca, otomatik, pompalı ve keskin nişancı; her birinin kendi hasarı, şarjörü ve animasyonu var.
- **Market:** Maç başında 30 saniyede silah ve sağlık kiti alınır. Eledikçe para kazanılır, elenince beklerken yeniden alışveriş yapılır.
- **Kişisel ayarlar:** Nişangâhın biçimi ve rengi, bütün düğmelerin yeri ve boyu değişir.
- **Gizlilik:** Kamera görüntüsü telefondan çıkmaz. Sunucuya yalnızca "şu oyuncuyu gövdeden vurdum" gibi kısa bilgiler gider.

## Nasıl oynanır?

1. Herkes aynı adresi telefonunda açar ve kamera izni verir. iPhone'da Safari kullan.
   Tam ekran için ana sayfadaki **Tam ekran** düğmesine bas; iPhone'da oyunu ana ekrana eklemen gerekir.
2. Bir kişi oda kurar, ötekiler dört haneli kodla katılır.
3. Lobide **Tanıt**'a basıp her oyuncuyu bir kez kameraya okutun. Boydan görünsün ki pantolonu da okunsun.
   Oyun oyuncuları kıyafet renginden ayırır, tanıtılmayan kişi vurulmaz;
   birbirinden farklı, canlı renkler giyin.
4. Herkes **Hazırım** deyince 30 saniyelik hazırlık başlar. Yerine geç, silahını seç.
5. Beş dakika içinde en çok eleyen kazanır. Elenen 5 saniye sonra geri döner.

> Koşarken ekrana değil çevrene bak. Trafiğe açık yerde oynama ve oyunda olmayan kişileri çekme.

## İnternette yayınla

Telefonlar kamerayı yalnızca HTTPS adreslerinde açar. En kolay yol [Render](https://render.com):

[![Render'da yayınla](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/reiscankayaer/Sobe)

Render depodaki `render.yaml` dosyasını okur ve bir `https://….onrender.com` adresi verir.
Ücretsiz planda sunucu 15 dakika kullanılmazsa uyur; sonraki ilk açılış yaklaşık bir dakika sürer.

Odalar sunucunun belleğinde tutulduğu için tek ve sürekli çalışan bir sunucu gerekir.
Bu haliyle Vercel gibi sunucusuz ortamlara uygun değildir.

## Bilgisayarda çalıştır

Node 22.18 veya üstü gerekir.

```bash
git clone https://github.com/reiscankayaer/Sobe.git
cd Sobe
npm install
npm run dev
```

- Bilgisayar: `http://localhost:5180`
- Aynı Wi-Fi'daki telefon: `https://<bilgisayarın-ip-adresi>:5443`. Sertifika kendinden imzalı olduğu için tarayıcı uyarı gösterir.

| Komut | Ne yapar? |
|---|---|
| `npm test` | Testleri çalıştırır |
| `npm run typecheck` | TypeScript denetimi |
| `npm run build && npm start` | Yayın sürümünü `http://localhost:3001` adresinde açar |

## Bilinen sınırlar

- Gerçek telefonlarda kapsamlı denenmedi; ölçümler bilgisayarda, sahte kamera görüntüsüyle yapıldı.
- Loş ışık, uzak mesafe ve benzer renkli kıyafetler isabeti bozar.
- Yalnızca bacağı görünen kişi vurulamaz. Yalnızca kolu görünen kişi, canlı renkli ve uzun kolluysa vurulabilir.
- İsabete telefon karar verir; değiştirilmiş bir istemci hile yapabilir.

## Sesler

Hepsi CC0 (kullanımı serbest) kayıtlardır:
- Atışlar: [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) (Ben Jaszczak ve ekibi)
- AK-47 sürgüsü: [ceremonialchapstick](https://freesound.org/s/142892/); şarjörü (airsoft): [serøutōnin--deprivəd](https://freesound.org/s/674742/)
- M4 ve SCAR şarjörü, sürgüsü: [jackthemurray](https://freesound.org/s/393732/)
- Tabanca ve Uzi şarjörü: [handgun reload](https://opengameart.org/content/handgun-reload-sound-effect)
- Keskin nişancı sürgüsü (Mauser K98): [AugustSandberg](https://freesound.org/s/508747/)
- Pompa: [Zott820](https://freesound.org/s/370344/); fişek sürme: [Dentrabert](https://freesound.org/s/673317/)
- Çiftenin kapanması (airsoft): [gun reload sounds](https://opengameart.org/content/gun-reload-sounds)

## Teknik

React, Vite, Tailwind, Socket.io, Express ve [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker).
Mimari ve kararların nedenleri: [docs/mimari.md](docs/mimari.md)
