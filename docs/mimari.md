# Mimari

## Klasörler
```
shared/   Protokol tipleri ve oyun sabitleri (istemci + sunucu ortak)
server/   Express + Socket.io: oda, faz, kimlik, can, hasar, yeniden doğma
client/   Vite + React
  net/      Soket, oturum, saat farkı
  screens/  Home, Lobby, Introduce (tanıtma), Match, Market, Settings, Results, Practice
  ui/       Ortak bileşenler
  vision/   Kamera, PoseLandmarker, hitbox, tanıtma ekranındaki iskelet çizimi
  settings.ts  Nişangâh ve düğme yerleri (telefonda saklanır)
  weapon/   Şarjör kuralları, silah katmanları ve animasyonlar
  audio/    Gerçek silah kayıtları (`samples.ts`) ve sentezlenen öteki sesler (`sounds.ts`)
  hud/      Can, skor, kill feed, düğmeler, hitmarker, hasar efekti
```

## Kim neye karar verir?
| Konu | Karar yeri | Neden |
|---|---|---|
| Nişangâh bir kişinin üstünde mi, hangi bölge | İstemci | Görüntü telefondan çıkmaz |
| 3+ kişide hedefin kim olduğu | İstemci (HSV eşleşmesi) | Aynı neden |
| Para, satın alma, silah sahipliği, hasar, can, mermi, atış hızı, respawn, skor, süre | Sunucu | Telefonlar farklı sonuç göstermesin |

Sunucu, isabet iddiasını görüntüyle doğrulayamaz; yalnızca mermi, atış hızı, faz ve
can kurallarını denetler. Değiştirilmiş bir istemci yine de hile yapabilir.

## Maç fazları
`lobby -> prep (30 sn) -> playing (5 dk) -> ended -> lobby`

- **lobby:** oyuncular birbirini görür, takım seçer, kameraya tanıtılır. Herkes hazır olunca hazırlık başlar.
- **prep:** kamera açık, ateş kapalıdır. Market burada ve maçta yeniden doğmayı beklerken açıktır. Herkes "Yerleştim" derse kalan süre 3 saniyeye iner.
- Kopan oyuncunun yeri 30 sn tutulur, gizli token ile geri döner.
- Maçta rakip kalmazsa maç biter. Hazırlıkta rakip kalmazsa lobiye dönülür. Oda sahibi çıkarsa yetki devredilir.

## Modlar
| Mod | Kişi | Kural |
|---|---|---|
| `duel` | 2 | Tanıtma zorunludur; tanınmayan kişi vurulamaz |
| `teams` | 2–8 | Sol ve sağ takım, en fazla 4'er kişi. Takım arkadaşı hasar almaz, skor takımındır |
| `multi` | 3–8 | Herkes tek |

## Oyun döngüsü (Faz 2+)
Kamera kareleri, iskelet ve silah React durumuna yazılmaz; `requestAnimationFrame`
döngüsünde ref üzerinden çalışır. React yalnızca HUD değerleri değişince çizer.

## Para ve market
- Tutarlar `shared/src/config.ts` (`ECONOMY`, `MEDKIT`), fiyatlar `shared/src/weapons.ts` içindedir.
- Oda sahibi başlangıç parasını lobide seçer (800, 2.400, 6.000). Değişince cüzdanlar ve hazır durumu sıfırlanır.
- Oyuncu bir ana silah ve tabanca taşır. Yeni ana silah alınınca eskisinin parası tam geri verilir.
- Sağlık kiti maç başına bir tanedir; can 75'in altındayken canı 75 yapar (`game:heal`).
- Eleme 300, ölüm 150 kazandırır. Para maçta yeniden doğmayı beklerken harcanabilir; harcanmayan kazanç sonraki maça eklenir.

## Süre uzatma
- Maçın son 60 saniyesinde `game:extend` ile oy verilir veya oy geri alınır.
- Bağlı oyuncuların yarısından fazlası isteyince süre 2 dakika uzar ve oylar sıfırlanır (1v1'de iki oy gerekir).
- Yeni sürenin son dakikasında oylama yeniden açılır; uzatma sayısında sınır yoktur.

## Hedef algılama (`client/src/vision/`)
- **Kafa:** kulakların ortasına yerleşen, kafayla birlikte yatan elips (landmark 0–10).
- **Gövde:** omuz (11–12) ve kalça (23–24) dörtgeni. Yan duran kişide en az gövde boyunun %40'ı kadar geniştir.
- **Kol ve bacak (`limb`):** iki eklemi de görünen her parça, gövde boyuna göre kalınlığı olan bir çubuktur.
  Gövdenin önündeki kol gövde sayılır. Hasarı gövdenin yaklaşık %60'ıdır (`weapons.ts`).
- **Duvardan çıkan kol:** model yalnızca kolu veya bacağı görünen kişiyi bulamaz (çizilmiş insanla ölçüldü;
  güven eşiğini düşürmek de bulmadı). Biri görüldükten sonraki 5 sn boyunca nişan noktasında tanıtılmış,
  canlı renkli bir kıyafet varsa ve çevresi aynı renk değilse kol vuruşu sayılır (`clothInSight`).
  Çıplak kol, bacak, siyah, gri ve beyaz kıyafet bu yolla tanınmaz.
- Nişan noktası kare merkezidir. Üst üste binen kişilerde kameraya yakın olan seçilir.
- Model küçük görünen kişiyi bulamaz. Kimse bulunamazsa sonraki kare, ortası 2 kat yakınlaştırılarak
  taranır. Dürbün de aynı yolla karenin ortasını kırpar. Örnek fotoğrafla, 720 piksel yüksek karede
  bulunan en küçük boy: tek bakışta 306, iki bakışla 92, dürbünle 49 piksel.
- Kilit, tek karelik kayıplarda titremesin diye 120 ms korunur.
- Kamera ve model lobide "Hazırım" ile hazırlanır, odadan çıkınca kapanır.

## Atış akışı
1. Parmak düğmeye değdiği an (`pointerdown`) o anki hedef okunur.
2. `Magazine` mermi, atış hızı ve şarjör kurallarını uygular.
3. Silah animasyonu, ses ve titreşim çalışır; hedef varsa hitmarker görünür.
4. `game:fire` sunucuya gider. Sunucu faz, can, mermi, şarjör ve atış hızını denetler, hasarı uygular.
5. Can bitince `game:kill` yayınlanır; oyuncu 5 sn sonra tam can ve dolu şarjörle döner.

Son mermi atılınca şarjör kendiliğinden değişir; önce atış, sonra `game:reload` gönderilir.
Şarjör animasyonu ve sesi `reloadCues.ts` içindeki aynı zamanları kullanır.

## Silahlar
On silahın adı, fiyatı, hasarı ve hızı `shared/src/weapons.ts` içindedir. Her silahın mermisi ayrı tutulur;
silah değiştirmek şarjörü doldurmaz ve yarım değişimi iptal eder.

- **Kaynak:** özgün kareler `silahlar/` içinde durur (112 MB, bu yüzden depoda yoktur), oyuna gönderilmez. `python tools/silah-kes.py [silah]`
  bunları gövde, sol kol, şarjör, sürgü ve bakış açıları olarak keser (`client/src/assets/guns/`).
- **Ölçüler:** `weapon/rigs.ts` namlu, el, şarjör ve sürgü noktalarını, ekrandaki yeri ve sesi tutar.
- **Hareket:** `weapon/motion.ts` saf fonksiyonlardır. Üç doldurma türü vardır: şarjör (`mag`), tek tek fişek
  (`shells`), kırma namlu (`break`). Pompalı ve sürgülü silahlar her atıştan sonra kurulur (`cycle`).
- **Nişan:** boşta silah yan durur. Ateşte `gunView.ts` onu nişangâha çevirir ve arkadan görünüşünü (`aim*.webp`)
  çizer; düğme bırakılınca yan duruşa döner. Bu görünüşler fotoğraf değildir: `python tools/nisan/sunucu.py`
  çalıştırıp `localhost:5199` açılınca `tools/nisan/silahlar.js` içindeki parçalardan yeniden çizilir.
- **Ağırlık:** `gunView.ts` bu hareketleri yaylardan (`spring.ts`) geçirir: el gecikir, tepme sarsar, namlu seri
  atışta yavaş yavaş kalkar. Son mermide sürgü geride kalır (`holdOpen`).
- **Ses:** `audio/samples.ts` her silahı bir kayda bağlar; dosyalar `assets/sounds/` içindedir. Çalma hızı düşük
  olan kayıt daha büyük çaplı duyulur. Kayıt inmemişse sentez sesi çalar. Doldurma anları `reloadCues.ts`ten gelir.
  Silahların kendi hattı vardır (`audio.ts`): sıkıştırıcı ilk patlamayı ezdiği için ondan geçmez, tavanda kırpılır.
  Kaynak ve lisans: README.
- **Ele alma:** silah çevrilerek öteki açılarından gösterilir. Yalnızca görüntüdür; ateş, şarjör ve dürbün keser.
- **Yeni silah:** kareyi `silahlar/`a koy, `silah-kes.py`, `weapons.ts`, `rigs.ts` ve `WeaponIcon.tsx`e ekle.

## Oyuncuyu tanıtma ve renkten tanıma
- Lobide "Tanıt" ile bir oyuncu kameraya bir kez tutulur; 15 okumanın ötekilere en yakını onun rengi olur
  (`Introduce.tsx`, `shared/src/color.ts`). Renk herkes için geçerlidir. Bütün modlarda zorunludur.
  Bacaklar görünürse pantolon rengi de okunur (`legs`).
- İskelet yalnızca bu ekranda çizilir. Kişi algılanmazsa renk yakından, halkanın içinden okunur.
- Atışta üst renk gövdeden, nişan noktasından, sonra kolun üst kısmından okunur (`recognize.ts`). Yüz rengi kullanılmaz.
- En yakın renk seçilir. Hiçbiri yeterince yakın değilse veya pantolon uymuyorsa kişi oyunda değildir: nişangâh
  kilitlenmez, atış boşa gider ("Oyunda olmayan kişi").
- Duvardan yalnızca kafası çıkanın kıyafeti okunamaz; son 5 sn içinde tanınan oyuncu olduğu varsayılır (`Match.tsx`).
- Sınır: benzer renkler ve çok loş ışık karışabilir. Lobi benzer renklerde uyarır.

## Ayarlar ve düğme yerleri
- `settings.ts` nişangâh biçimini, rengini, boyunu ve her düğmenin yerini (`localStorage`, `sobe.settings`) saklar.
- Yerler ekran yüzdesidir; `HudLayout` düğmeleri güvenli alanın içine dizer. Yeni düğme için `SLOTS` ve `DEFAULT_LAYOUT`a ekle.
- Kilit rengi kırmızıdır; oyuncu kırmızı seçtiyse beyaz olur.

## Mobil optimizasyonlar
- 1v1'de tek, öteki modlarda en fazla üç kişi aranır (ölçüm, Apple M4: 10 ms ve 23 ms).
  1v1'de kadraja üçüncü bir kişi girerse model onu izleyebilir.
- Algılama ayrı bir iş parçacığında çalışır (`pose.worker.ts`); silah animasyonu onu beklemez. Tarayıcı bunu
  desteklemezse ana iş parçacığına döner ve her algılamadan sonra süresinin yarısı kadar ara verir.
- Kare hızı düşerse silahın çözünürlüğü azalır. Ekran oyun boyunca açık tutulur.
- Model tarayıcı önbelleğinde saklanır. Yayında algılama motoru sıkıştırılmış gider (3,8 MB).

## Gizlilik
Kare, sunucuya veya başka yere gönderilmez. `client/index.html` içindeki CSP, sayfanın
yalnızca oyun sunucusuna ve model dosyasının adresine bağlanmasına izin verir. Bu,
`@mediapipe/tasks-vision` paketinin Google'a yolladığı kullanım metriklerini de engeller.
Algılama iş parçacığı sayfanın CSP'sini almaz; aynı kısıtı ona `server/src/app.ts` başlıkla verir.
Model (5,8 MB) Google'ın adresinden yüklenir; ilk açılış internet ister.

## HTTPS
Telefon tarayıcıları kamerayı yalnızca HTTPS'te açar. `npm run dev` iki adres açar:
bilgisayar için `http://localhost:5180`, telefon için kendinden imzalı sertifikayla
`https://<bilgisayar-ip>:5443`. Yayında gerçek sertifikalı bir alan adı gerekir.

## Yayın
Tek Node süreci hem sayfayı hem Socket.io'yu sunar (`npm run build && npm start`, port `PORT`). `render.yaml` bunu Render'da kurar.
Odalar sunucunun belleğindedir: sunucu yeniden başlarsa süren maçlar silinir ve birden fazla kopya çalıştırılamaz.
Bu yüzden bağlantıları farklı kopyalara dağıtabilen sunucusuz (serverless) ortamlara uygun değildir.
