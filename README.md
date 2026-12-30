# Yoklamatik

[Uygulamayı aç](https://atalyy.github.io/yoklamatik/) · [English](README.en.md) · [MIT](LICENSE)

Yoklamatik üniversite öğrencileri için haftalık ders programıdır. Kayıt gerektirmez. Programlar tarayıcıda tutulur ve ilk çevrimiçi yüklemeden sonra internet olmadan açılabilir.

![Örnek haftalık ders programı](screenshots/masaustu.png)

[Telefonda hafta](screenshots/mobil.png) · [Koyu temada gün](screenshots/gun.png)

## Programını oluştur

- Boş bir saate dokun veya **Ders ekle** düğmesini kullan. Birden çok gün seçersen her gün için bağımsız bir ders kaydı oluşur.
- Dersin kutusunu sürükleyerek gün ve saati, alt kenarını sürükleyerek süreyi değiştir. Sürükleme 15 dakikalık adımlarla çalışır. Kesin saat için kutuya dokun.
- Haftalık bir dersi düzenlerken **Sadece bu hafta** veya **Tüm haftalar** seç. Diğer haftalarda önceden yaptığın özel değişiklikler korunur. Tüm haftalardan silme o dersin istisnalarını da siler.
- İptal yalnızca seçili haftayı etkiler. İptal edilen derse dokunarak iptali kaldırabilir veya telafi ekleyebilirsin. Telafi tek seferliktir. Saatler çakışırsa kaydetmeden önce uyarı çıkar.
- Bir gün başlığına dokunarak günlük görünüme geç. Üç nokta menüsünden hafta sonunu açabilir, seçili haftayı PNG olarak indirebilir veya yazdırabilirsin. Çıktı hafta sonu tercihine uyar.
- Dönem adına dokunarak yeni dönem oluştur veya etkin dönemin tarihlerini düzenle. Tarihler boş bırakılırsa haftalık tekrarlar sınırsızdır. Tek oturum gece yarısından sonraya uzanamaz.

## Yoklama

- Aynı ad, kod ve türdeki oturumlar tek kartta toplanır. Oturum listesinden tarih seçerek kaydı değiştir veya temizle. İptaller takvime de yansır.
- Genel devam oranı, katıldığın sürenin işaretlediğin toplam süreye oranıdır. Devamsızlık oranı, kaçırdığın sürenin iptaller hariç planlanan süreye oranıdır. Hak kullanımı ise kaçırdığın sürenin devamsızlık hakkına oranıdır. Hesaplar dakika üzerinden yapılır.
- Devam zorunluluğu başlangıçta %70’tir. Hak kullanımında %60 sarı, %80 turuncu, %100 kırmızı eşiğidir. %80 ve üzeri risklidir.
- Kesin toplamlar için dönem tarihlerini gir. Tarihsiz haftalık programda ilk hesaplama, seçili haftadan altı hafta önce başlayan 14 haftayı kapsar. Tarihli kayıtlar ve sonraki haftalar bu aralığı genişletebilir.

## Veriler ve kurulum

Ayarlar bölümünden tüm dönemlerin JSON yedeğini indir. Yedek şifrelenmez. Geri yükleme mevcut programları değiştirir. Cihazlar arasında eşitleme yoktur. Site verilerini silmeden önce yedek al.

Eski v0.1.0 programları ilk açılışta ayrı bir anahtara aktarılır. Eski kayıtlar değiştirilmez. Eski derslerde bitiş saati, başlangıca haftalık saat eklenerek en geç gece yarısı olacak şekilde hesaplanır. Yoklamalar ve manuel haklar yeni yedeklere dahildir. Daha önce aktarılmış programlarda eski yerel kayıttan yalnızca tekil ve tam eşleşen derslerin yoklamaları alınır.

iPhone’da Safari paylaşım menüsünden **Ana Ekrana Ekle**, Android’de Chrome menüsünden **Uygulamayı yükle** seçeneğini kullan. Önceki sürümü görüyorsan açık uygulama sekmelerini kapatıp yeniden aç.

## Geliştirme

Node.js 24, React, TypeScript, Vite, Tailwind CSS, Lucide, Zod ve Vitest.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview -- --port 4191
```

Önizleme açıkken ikinci terminalde `npx playwright install chromium` ve ardından `node check.mjs` çalıştır. Tarayıcı testi ayrı bir profilde örnek verilerle çalışır ve ekran görüntülerini yeniler.

`src/schedule.ts` haftalık kayıtları tarihlere dönüştürür. Her oturumun kimliği kalıcı kayıt kimliği ve haftanın pazartesi tarihinden oluşur. Haftaya özel değişikliklerde bu kimlik korunur. Yoklamalar bu kimliğe bağlıdır. Önceki veri modeli `src/model.ts` içinde aktarım ve geriye dönük testler için korunur.

GitHub Pages kaynağı GitHub Actions olmalıdır. main dalına gönderim test, derleme ve yayını başlatır. Depo adı değişirse Vite base yolunu güncelle.

Kod [MIT](LICENSE), Inter [OFL](public/Inter-LICENSE.txt) lisanslıdır.
