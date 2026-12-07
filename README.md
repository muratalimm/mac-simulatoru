# xG Lab — Gerçekçi Futbol Maç Simülatörü (Sıfır Kurulum Paketi)

Bu paket bilgisayarınıza hiçbir program kurmadan doğrudan **GitHub + Vercel** üzerinden ücretsiz yayınlanmak ve **her Salı & Cuma sabah 05:00'te** otomatik veri çekmek için hazırlanmıştır.

## 3 Dakikada Yayına Alma (Kurulumsuz)

1. **GitHub'a Yükle:**
   - [github.com](https://github.com) hesabında **"New repository"** de, adını `mac-simulatoru` koy (Public seç) ve oluştur.
   - Açılan sayfada **"uploading an existing file"** linkine tıkla ve bu ZIP'in içinden çıkardığın tüm dosya/klasörleri (`.github`, `data`, `scripts`, `index.html`, `manifest.json`, `sw.js`) sürükleyip bırak, **"Commit changes"** de.

2. **İlk Otomatik Veri Çekimini Tetikle (Bot Korumasız):**
   - GitHub deponda üst menüden **Actions** sekmesine tıkla.
   - Soldan **Haftalik Otomatik Veri Guncelleme** iş akışını seç ve **"Run workflow"** butonuna bas.
   - Bot yaklaşık 30 saniyede 10 Avrupa liginin güncel açık CSV verilerini (`football-data.co.uk`) çekip **30/70 son 10 maç + %50 kırmızı kart/penaltı filtresi** ile `data/teams.json` dosyasını güncelleyecek.
   - *(Opsiyonel)* Kadro ve oyuncu yaşlarını da resmi ücretsiz API'den otomatik çekmek istersen [football-data.org](https://www.football-data.org/client/register) üzerinden ücretsiz token alıp GitHub deponda **Settings → Secrets and variables → Actions → New repository secret** kısmına `FOOTBALL_DATA_API_KEY` adıyla eklemen yeterli.

3. **Vercel'de Ücretsiz Yayınla:**
   - [vercel.com](https://vercel.com) adresine GitHub ile gir → **Add New Project** → `mac-simulatoru` deponu seç → **Deploy** butonuna bas.
   - 15 saniye içinde mobil uygulama (PWA) destekli canlı siten hazır! Her Salı ve Cuma 05:00'te bot yeni veriyi bastığında Vercel siteyi otomatik günceller.
