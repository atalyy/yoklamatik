# Yoklamatik

[Uygulamayı aç](https://atalyy.github.io/yoklamatik/) · [English](README.en.md) · [MIT](LICENSE)

Üniversite öğrencileri için Türkçe, çevrimdışı çalışan kişisel devamsızlık takip uygulaması. Üyelik, sunucu veya ücretli API gerektirmez. Üniversitenin sistemine bağlanmaz ve resmî yoklama kaydı yerine geçmez.

![Örnek dönemle masaüstü paneli](screenshots/masaustu.png)

[Telefon görünümü](screenshots/mobil.png) · [Koyu temada aylık takvim](screenshots/takvim.png)

## Başlangıç

1. Tanıtımı tamamla veya örnek dönemle keşfet. Kendi programına geçmek için dönem menüsünden yeni dönem başlat. Önceki dönemler arşivde kalır.
2. **Ders ekle** ile dönem tarihlerini, haftalık günü, saati ve devam kuralını gir. Teori ve uygulama için bağımsız haftalık oturumlar tanımlayabilirsin.
3. Günlük programdan veya takvimden oturumu seç. Tam, kısmi veya sıfır katılımı kaydet. Ders iptalini aynı yerden, resmî tatili takvimden ekle. İşareti kaldırmak için **Henüz işaretlenmedi** seçeneğini kullan.
4. **İstatistikler** bölümünden geçmişi incele ve düzelt. **Ayarlar** üzerinden tüm dönemleri JSON olarak yedekle veya seçili dönemin işaretli kayıtlarını CSV olarak indir.

## Hesaplama

Dönemin ilk ve son günleri dahildir. Tatiller ve iptaller planlanan saatlerden çıkarılır. Tatil kaldırılırsa o tarihteki önceki işaretler geri gelir. Otomatik hak, toplam saatin devam zorunluluğu dışında kalan yüzdesinin aşağı yuvarlanmasıyla bulunur. Örneğin 42 saat ve %70 devam için hak 12 saattir. Manuel saat sınırı girildiğinde bu değer kullanılır. Üniversitenin yönetmeliğini kontrol et.

Kullanılan hak %60’ın altında yeşil, %60’tan itibaren sarı, %80’den itibaren turuncudur. Hak tam bittiğinde “Sınırda”, aşıldığında kırmızı “Sınır aşıldı” görünür. Genel devam oranı yalnızca işaretlenen ve iptal edilmeyen saatlere göre hesaplanır.

## Cihaz ve gizlilik

İlk çevrimiçi yüklemeden sonra çevrimdışı kullanılabilir. iOS Safari’de paylaşım menüsünden Ana Ekrana Ekle, Android Chrome’da menüden Uygulamayı yükle seçeneğini kullan. İzin verilen cihazlarda uygulama açıkken güncel dönemin dersleri için 10 dakika önceden bildirim verilir. Arka planda gecikme olabilir. Kapalıyken bildirim gönderilmez.

Veriler tarayıcının localStorage alanında tutulur. Cihazlar arasında eşitlenmez. Site verilerini silmeden önce yedek al. JSON yedekleri şifrelenmez. Geri yükleme mevcut verilerin yerini alır ve bildirimleri kapatır.

## Geliştirme

React, TypeScript, Vite, Tailwind CSS, Lucide ve Zod kullanılır. Node.js 24 ile çalıştırın.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Önizleme çalışırken ikinci terminalde `node check.mjs` ile kurulu Chrome üzerinde Playwright testlerini çalıştırabilirsiniz. Ekran görüntüleri örnek verilerle yenilenir. Servis çalışanı yalnızca üretim derlemesinde oluşturulur. GitHub Pages kaynağını GitHub Actions olarak seçin. main dalına gönderimler test ve derlemeden sonra yayınlanır. Depo adı değişirse vite.config.ts içindeki base yolunu güncelleyin.

Uygulama [MIT](LICENSE), Inter yazı tipi [OFL](public/Inter-LICENSE.txt) lisanslıdır.
