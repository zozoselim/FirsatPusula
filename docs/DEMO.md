# Dev3pack demosu

## 90 saniyelik akış

| Süre | Ekran ve anlatım |
| --- | --- |
| 0–15 sn | “Öğrenci burs ilanı bulduğunda tarih ve tutarı kurumun duyurusunda tekrar arıyor.” Ankara Üniversitesi’nin TEV duyurusu adresini kutuya yapıştır. |
| 15–30 sn | Rapor gelince “FırsatPusula ilan metnini okudu ve TEV’in kendi sitesinde aynı programı buldu.” **Resmî kaynakların program kanıtı** bölümünü aç. |
| 30–55 sn | Kurum, 8 Ekim 2026 ve aylık 8.000 TL satırlarında iki tarafın alıntısını göster. Kaynak bağlantısını, kontrol zamanını ve metin konumunu işaret et. Dönemin başvuruya kapandığını belirt. |
| 55–68 sn | Başvuru ücreti satırındaki **Yetersiz kanıt** etiketini göster. “Bu alan için kesin karar vermek üzere yeterli karşılaştırma kanıtı yok.” |
| 68–90 sn | **JSON indir** ve **SHA-256 göster** adımlarını göster. Aşağıdaki gerçek Devnet işleminin Explorer sayfasını ve doğrulama sonucunu aç. “Memo raporun değişip değişmediğini kontrol etmek için kullanılan özeti taşır.” |

- [Ankara Üniversitesi ilanı](https://sks.ankara.edu.tr/2026/09/14/turk-egitim-vakfi-tev-universite-egitim-bursu-duyurusu/)
- [TEV Üniversite Eğitim Bursu](https://www.tev.org.tr/burs/tr/39/Universite-Egitim-Bursu)
- Çevrimdışı kaynak yedeğini açmak için yerel uygulamada `/?ornek=tev` yolunu kullan. Yedek, önceki canlı taramanın JSON raporudur. Ekrandaki kontrol zamanı yeniden tarama yapılmadığını gösterir.

## Ölçümler

| Kontrol | Ölçülen sonuç |
| --- | --- |
| Canlı TEV ilanı → kaynaklı rapor | İki anahtarsız API ölçümünde 2,57 ve 5,16 sn. TEV sayfası canlı aramayla bulundu ve açıldı. Altı alandan beşinde ilandan alıntı çıkarıldı. Kurum, son tarih ve aylık tutar iki kaynakta eşleşti. |
| Ollama ile canlı TEV kontrolü | 14,70 sn yerel API süresi. Qwen 2.5 dört alan seçti ve üç karşılaştırmada kurallarla aynı sonuca vardı. Bu tekrar sırasında arama motorları erişilemezdi. Önceden kayıtlı TEV adresinden kurum sayfası canlı okundu. |
| Sentetik alan çıkarımı | Önceden belirlenmiş 20 hedef alanın 20’si beklenen değeri verdi. |
| Sentetik kaynak isabeti | Doğru ve aynı döneme ait resmî aday verilen 16 vakada 16’sı eşleştirildi. Eski dönem olan 1 aday reddedildi. Aday bulma ve internet erişimi bu sette ölçülmedi. |
| Sentetik kanıt isabeti | Üretilen 54 alıntının 54’ü bildirilen kaynak metin konumuna birebir uydu. |
| Sentetik sonuç etiketi | 20/20. 10 eşleşme, 5 çelişki, 3 resmî kaynak bulunamadı ve 2 yetersiz kanıt. Ücret ve acele uyarıları test edilen metinde iki ayrı alıntıyla çıktı. |
| Sentetik gecikme | Medyan 0,67 ms, p95 5,30 ms. Yalnızca yerel kural ve karşılaştırma çalışması ölçüldü. |
| İsim araması | `game jam` canlı sonuçlar üretti (ör. [Level Up Game Jam](https://ideaincubation.com.tr/level-up-game-jam/)). `su` sıfır fırsat kartı üretti. |
| Var olan URL’ler | TÜBİTAK 2209-B’nin ayrı çağrı kaynağı, ABAD’ın düzenleyici kaynağı ve LIFT UP’ın üç program kartı açıldı. |
| 28 Kasım 2026 tekrar kontrolü | `TÜBİTAK bursu` 4 kart (3’ü tubitak.gov.tr), `staj` 3–8 kart, `game jam` 4 itch.io kartı verdi. `su` ve `kedi maması` kart üretmedi. 2209-B: kurum ve başvuru yolu iki resmî kaynakta eşleşti, 23 Kasım 2026 uzatılmış tarihi “Başvuru süresi geçti” gösterdi. LIFT UP (`liftup.tai.com.tr/liftup`): son tarih başvuru alt sayfasından “Resmî sayfada yayımlanmış” olarak geldi ve 18 Ekim 2026 nedeniyle süre geçti uyarısı çıktı. ABAD’ın kendi sayfası sunucudan yalnızca ~220 karakter verdiği için rapor kısa metin uyarısı ve kaynak bağlantısı gösterir. ABAD için `guncel-egitim.org` ilanı düzenleyici sayfasına bağlandı, dönem kanıtı olmadığından alanlar “Yetersiz kanıt” kaldı. |
| Rapor bütünlüğü | İndirilen kanonik JSON ile yeniden oluşturulan özet sentetik kontrolde eşleşti. Değiştirilen JSON reddedildi. Canlı Devnet’te alakasız mevcut bir Memo işlemi uyuşmazlık döndürdü. 28 Kasım 2026’da Phantom ile gerçek kayıt yapıldı, aşağıya bakın. |
| Özel rapor saklama | Yerel Supabase REST taklidiyle gerçek raporu kaydetme, tekrar kaydetme, yükleme, yanlış erişim anahtarını ve değiştirilmiş raporu reddetme doğrulandı. Bu bilgisayarda Supabase proje anahtarı yapılandırılmadı. |

20 vakanın girdileri ve beklenen etiketleri `scripts/evaluate.cjs` dosyasında kayıtlıdır. `npm run evaluate` gözlenen etiketleri, alıntı sayısını ve yerel süreleri yeniden hesaplar. Canlı örnek sayısı genel bir doğruluk oranı hesaplamaya yetmez.

## Gerçek Devnet kaydı

- Rapor: TÜBİTAK **2205 - Lisans Burs Programı**, rapor kimliği `812c0a60-5330-4c96-b8b0-1de2eafc0165`.
- İşlem: [51Ta5Pcp…RJAgrw (Explorer, Devnet)](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet)
- Zaman: 28 Kasım 2026 11:47:06 UTC. Ücret 0,000005 SOL. Talimatlar: işlem birimi sınırı 200.000, işlem birimi fiyatı 0 (imzadan önce uygulama tarafından eklendi), Memo.
- Memo: `{"v":1,"id":"812c0a60-5330-4c96-b8b0-1de2eafc0165","sha256":"755fc7199c991c347dc839ace086382a7f1595c4350797cd0e65ca1570aea311"}`
- Doğrulama (`/api/verify-memo`): doğru kimlik ve özet → `verified`, imzalayan cüzdan ve kayıt zamanı döndü. Özetin ilk karakteri değiştirilince → `mismatch`. Başka bir rapor kimliği → `mismatch`.
- Arayüzde de “Devnet kaydı raporun SHA-256 özetiyle eşleşiyor” mesajı görüldü.
- Eksik: Bu raporun JSON dosyası indirilmedi, bu yüzden dosya üzerinden “orijinal eşleşir, değiştirilmiş kopya eşleşmez” gösterimi henüz yapılmadı. Rapor açık sekmede duruyorsa **JSON indir** ile alın. Sekme kapandıysa yeni bir rapor için yeni kayıt gerekir.

## Kayıt programı (firsat-registry)

- Program ID: `8oDgCoUSnq4Uw7mJUFZowR2eiVbAYHYiVG6vAryC7ZmC` ([Explorer](https://explorer.solana.com/address/8oDgCoUSnq4Uw7mJUFZowR2eiVbAYHYiVG6vAryC7ZmC?cluster=devnet)).
- Test mühürü (betikle, yükleme anahtarıyla, Phantom değil): 2209-B raporu, [işlem](https://explorer.solana.com/tx/ycKmQLYmC217R9FEkVZrXs6994rrStNtWbKw2CwWb9JVqt2h2WufryRhymqZET4Lt14MBf4yKbaXGJQfmPeXtPc?cluster=devnet), kayıt hesabı `9aSJrpiQvihbyjRgivMWyiE6vbGhQir9PVvhAqWkBiSj`. Aynı raporu ikinci kez mühürleme “Report already sealed” ile reddedildi. Doğrulama orijinalde `verified`, tarihi değiştirilmiş kopyada `mismatch` verdi.
- Demoda Phantom ile yeni bir rapor mühürleyin. Explorer'da işlem içinde Memo ve “Unknown program 8oDg…” talimatı görünür; kayıt hesabının verisi raporun özetini taşır.

## Demo öncesi kontrol listesi

PowerShell’de proje klasöründe sırayla çalıştır. Docker Desktop açık olmalı.

```powershell
docker compose -f compose.search.yaml up -d
docker start firsatpusula-ollama
npx.cmd --yes supabase start --network-id firsatpusula-accounts --exclude realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta
npm run evaluate
npm run dev
```

1. `http://127.0.0.1:3000/?q=TÜBİTAK bursu` aç. Kartlar arama kutusunun altında görünmeli ve her kartta **Kaynağı aç** olmalı.
2. Kutuya 2209-B program bağlantısını yapıştır. İnceleme kendiliğinden açılır. **İki resmî kaynakta eşleşiyor** ve **Resmî sayfada yayımlanmış** etiketlerini, ayrıca **Başvuru süresi geçti** notunu göster.
3. Uyarı ve çelişki örneği için üst menüden **Sonuçlar nasıl okunur?** sayfasını aç. Bu sayfa sentetik bir test senaryosudur.
4. Misafirken bir kartta **Kaydet**’e bas. Kayıt veya giriş sonrası aynı aramaya dönülür ve ilan kaydedilir. Doğrulama e-postası `http://127.0.0.1:54324` (Mailpit) adresindedir. Bağlantıyı aynı sekmede aç.
5. Devnet: Phantom’u Devnet’e al ve bakiyeyi kontrol et. RPC faucet kapalı, test SOL için `https://faucet.solana.com` sayfasını kullan. **Phantom ile Devnet’e kaydet** → cüzdanda onayla → **Devnet işlemini Explorer’da aç**. Ardından **JSON indir**, **Devnet bütünlüğünü kontrol et** bölümünde imzayla dosyayı kontrol et. JSON’da bir değeri değiştirip tekrar kontrol edince “eşleşmiyor” sonucu görünmeli.
6. Canlı site veya arama kesilirse `http://127.0.0.1:3000/?ornek=tev` yedeğini aç.

## Dev3pack teslimi

Kurallar, form metinleri, organizatöre sorulacak soru ve bağlantı durumu: [docs/TESLIM.md](TESLIM.md). Yayına alma: [docs/DEPLOY.md](DEPLOY.md). Video 3 dakikayı geçmemeli; yukarıdaki 90 saniyelik akış uygundur.
