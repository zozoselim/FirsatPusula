# FırsatPusula

Dev3pack için burs ve staj ilanı kontrolü. Uygulama bir ilan URL’sini okur, metinde gösterilebilen alanları çıkarır ve aynı program ile döneme ilişkin resmî kaynakları alan alan karşılaştırır. Kaynaklar erişim zamanı ve birebir alıntıyla gösterilir. Ücret isteği ve aciliyet, dikkat uyarıları olarak sunulur.

## Çalıştırma

Node.js 22 veya üzeri gerekir. Bu dizinde PowerShell ile şu komutları çalıştırın.

```powershell
npm ci
npm run dev
```

Tarayıcıdan `http://127.0.0.1:3000` adresine gidin. Üst menüdeki **Sonuçlar nasıl okunur?** bağlantısı sentetik örnek raporu açar. İlan ve kurum duyurusunun bağlantıları yerel örnek sayfalara gider. Örnek için API anahtarı gerekmez.

Tek kutuya bir kurum veya fırsat adı yazıp Enter’a basın ya da bir HTTP(S) bağlantısı yapıştırın. İsimle arama `/?q=…` adresini günceller ve kartları aynı sayfada gösterir. Kart başlığı ve yapıştırılan URL ayrıntılı `/incele` sayfasını açar. Başarıyla tamamlanan raporlar aynı tarayıcı sekmesinde yenilemeden sonra tekrar açılabilir.

### Hesap ve kaydedilen ilanlar

Arama ve inceleme misafirlere açıktır. **Kaydet**, ilanı hesaba bağlı listeye ekler. Aynı ilan için ikinci kayıt oluşturulmaz. **Kaydedildi** düğmesine tekrar basarak ilanı kaldırabilirsiniz. Misafirken seçilen ilan, aynı sekmede giriş tamamlandığında kaydedilir.

1. Supabase projesinde Email sağlayıcısını ve e-posta doğrulamasını etkinleştirin. `supabase/migrations/202611280001_saved_opportunities.sql` ve `supabase/migrations/202611280002_profiles.sql` dosyalarını bir kez uygulayın. Yerel Supabase için `npx.cmd --yes supabase migration up` yeterlidir.
2. `.env.local` dosyasında `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` ve kullandığınız tam site adresini `APP_ORIGIN` olarak ayarlayın. Yerelde bu adres `http://127.0.0.1:3000` olabilir. Next.js’i yeniden başlatın.
3. Supabase Auth ayarlarında **Site URL** için aynı adresi kullanın ve **Redirect URLs** listesine `http://127.0.0.1:3000/auth/dogrula**` veya yayındaki karşılığını ekleyin. Varsayılan doğrulama ve sıfırlama e-postalarındaki bağlantıları işlemi başlattığınız tarayıcıdan açın. [Supabase parola tabanlı giriş](https://supabase.com/docs/guides/auth/passwords)

Kaydedilen ilanlar hesap bazında saklanır. Açılmış rapor aynı sekmede duruyorsa yeniden kullanılabilir. **Özel raporu kaydet** ile ayrı olarak saklanmış bir rapor, erişim anahtarının bulunduğu tarayıcıdan açılır. Erişim anahtarı başka cihazlara aktarılmaz. Orada ilan yeniden incelenebilir.

Docker Desktop ile yerel hesap denemesi için proje dizininde şu komutları çalıştırın.

```powershell
docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 firsatpusula-accounts
npx.cmd --yes supabase start --network-id firsatpusula-accounts --exclude realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta
npx.cmd --yes supabase status
```

Docker ağını bir kez oluşturun. Komutun verdiği yerel Project URL ve Publishable anahtarını yukarıdaki değişkenlere girin. Kayıt ve parola sıfırlama e-postaları gerçek adrese gönderilmez. Bağlantıları `http://127.0.0.1:54324` adresindeki Mailpit’ten açabilirsiniz. [Yerel Supabase belgeleri](https://supabase.com/docs/guides/local-development)

Windows Docker Desktop, ağ ayarına rağmen yerel Supabase portlarını ağ arayüzüne açabilir. Bu kurulumu test verisiyle güvenilen bir ağda kullanın ve deneme bitince `npx.cmd --yes supabase stop` çalıştırın. Yayındaki hesaplar için ayrı bir Supabase projesi kullanın.

### Profil ve ayarlar

**Profil** sayfasında görünen ad, profil fotoğrafı, bölüm, sınıf, ilgi alanları ve takip edilen fırsat türleri düzenlenir. Hepsi isteğe bağlıdır. Fotoğraf tarayıcıda 512 piksele küçültülür. Sunucu dosyanın baytlarından JPEG, PNG veya WebP olduğunu ve 1 MB sınırını doğrular. Fotoğraf `profiles` tablosunda satır düzeyi güvenlikle saklanır ve yalnızca hesap sahibine `/api/profil/foto` üzerinden verilir. Projede Supabase Storage çalışmadığı için ayrı bir depolama alanı gerekmez.

**Ayarlar** sayfasında mevcut parola ayrı, oturum saklamayan bir istemciyle doğrulanır ve doğrulama oturumu hemen kapatılır. Arama tercihleri:
- *Profilime göre öneriler göster*: ana sayfada ilgi alanı ve fırsat türünden en fazla iki arama kısayolu çıkar. Arama sağlayıcısına yalnızca bu anahtar kelimeler gider.
- *Süresi geçmiş ilanları gizle*: yalnızca son tarihi kartın kendi resmî sayfasında görülen ve geçmiş ilanlar gizlenir. Kaydedilenler etkilenmez.
- *Arka plan hareketini azalt*: mor arka plan ışıkları durur. İşletim sisteminin hareket azaltma ayarı ayrıca uygulanır.

Rapordaki uygunluk alıntısında “2. ve 3. sınıf” gibi tek ve açık bir sınıf listesi varsa ve profildeki sınıf bu listedeyse **Sınıf koşulu profilinle eşleşiyor** etiketi alıntıyla birlikte gösterilir. Belirsiz veya istisnalı ifadelerde etiket çıkmaz. Bu etiket genel başvuru uygunluğu anlamına gelmez.

Sonraki iş: Kayıtlı ve son tarihi doğrulanmış ilanlar için üç gün önce e-posta hatırlatması. Bunun için zamanlanmış bir görev (ör. Supabase Cron veya Vercel Cron), bir e-posta gönderim hizmeti ve kullanıcı onay alanı gerekir. Bu altyapı kurulmadığı için ekranda hatırlatma ayarı yoktur.

### Geniş web araması

SearXNG uygulama genelinde bir kez yapılandırılır. Bu bilgisayarda hizmet hazır. Sonraki oturumlarda Docker Desktop’ı açıp proje klasöründe aşağıdaki komutları çalıştırın.

```powershell
docker compose -f compose.search.yaml up -d
npm run dev
```

İlk kez başka bir bilgisayarda kurarken proje dizininde bir SearXNG hizmet sırrı üretin ve arama adresini `.env.local` dosyasına ekleyin.

```powershell
if (!(Test-Path -LiteralPath .env.searxng.local)) {
  $key = node -p "require('node:crypto').randomBytes(32).toString('hex')"
  Set-Content -LiteralPath .env.searxng.local -Value ("SEARXNG_SECRET=" + $key)
}
if (!(Test-Path -LiteralPath .env.local)) {
  Set-Content -LiteralPath .env.local -Value "SEARXNG_BASE_URL=http://127.0.0.1:8888"
}
```

`.env.local` dosyası zaten varsa mevcut ayarları koruyarak `SEARXNG_BASE_URL=http://127.0.0.1:8888` satırını ekleyin veya güncelleyin. Compose yalnızca bu bilgisayardan erişilen 8888 portunu açar ve JSON çıktı ayarını içerir. Uzak bir SearXNG örneği kullanıyorsanız JSON formatını etkinleştirin ve HTTPS temel adresini yazın. [SearXNG API belgeleri](https://docs.searxng.org/dev/search_api.html)

Aday sayfalar paralel açılır. Uygulama, fırsat türünü ve ilan ya da program bilgisini sayfa içeriğinden çıkarabildiği sonuçları gösterir. Bir fırsat dizini bulunursa ilgili ilan bağlantıları izlenir. **Canlı web araması** etiketi sağlayıcıdan keşfedilen kartları belirtir. SearXNG yoksa kayıtlı kaynaklar sınırlı arama kapsamı sağlar.

Yerel SearXNG ayarında Bing ve Brave’in web motorları da etkin. Motorlardan biri yanıt veremediğinde SearXNG erişebildiği motorların sonuçlarını döndürebilir. Motor ayarını değiştirdikten sonra `docker compose -f compose.search.yaml restart searxng` ile yeniden yükleyin.

### İsteğe bağlı model

- Yerel AI için Ollama'yı çalıştırın, yapılandırılmış çıktı destekleyen bir model kurun ve `ollama list` çıktısındaki model adını `.env.local` içindeki `OLLAMA_MODEL` değerine yazın. Uygulama yalnızca sabit yerel `127.0.0.1:11434` adresine bağlanır. Bu seçenek OpenAI anahtarı istemez.
- Bu bilgisayarda Docker kapsayıcısı ve `qwen2.5:1.5b` modeli hazır. Docker’ı yeniden açtığınızda `docker start firsatpusula-ollama` ile kapsayıcıyı başlatabilirsiniz. Ollama, alıntılardan ilgili alanları seçer ve karşılaştırılabilir çiftleri inceler. Rapor, modelin kurallarla aynı sonuca vardığı alan sayısını gösterir. Model kullanılamazsa kurallı rapor gösterilir.
- Bulut AI için `OPENAI_API_KEY` kullanın. Varsayılan model `gpt-4.1-mini`. `OPENAI_MODEL` ile yapılandırılmış çıktı destekleyen başka bir model seçilebilir. `OLLAMA_MODEL` doluysa yerel sağlayıcı kullanılır.
- Resmî kaynak araması, model ayarından bağımsız olarak SearXNG’yi kullanır. `FIRECRAWL_API_KEY` isteğe bağlı arama yedeğidir. İlandaki kayıtlı düzenleyici bağlantıları da incelenir. Ortam değişkeni ekledikten sonra sunucuyu yeniden başlatın.

Üretim derlemesi için `npm run build`, yerel olarak sunmak için `npm start` kullanın.

## Dosyalar

- `app/page.tsx`, `app/globals.css`, `app/ornek/` arayüzü ve sentetik örneği sunar.
- `app/home-search.tsx`, eski `app/sonuclar/` rotası ve `app/opportunity-cards.tsx` ana sayfadaki akışı ve kartları yönetir.
- `app/account-actions.ts`, `app/auth/`, `lib/account.ts` ve `proxy.ts` e-posta doğrulaması ile sunucu oturumunu yönetir.
- `app/favorites.tsx`, `app/api/saved/` ve `supabase/migrations/202611280001_saved_opportunities.sql` hesap bazlı ilan kaydetmeyi sağlar.
- `app/api/check/route.ts`, `lib/public-page.ts` ve `lib/providers.ts` istek doğrulamasını, güvenli sayfa alımını ve sunucu tarafı API erişimini yürütür.
- `app/api/discover/route.ts`, `lib/discovery.ts` ve `lib/discovery-provider.ts` isimle aramayı, canlı sayfa kartlarını ve isteğe bağlı SearXNG bağlantısını yürütür.
- `lib/check.ts`, `lib/page-scan.ts`, `lib/official-source.ts`, `lib/official-domains.ts`, `lib/deadline.ts` ve `lib/report.ts` alan çıkarımını, düzenleyici kaynağının keşfini, tarih kıyasını ve rapor şemasını tanımlar.
- `app/memo-actions.tsx`, `lib/report-json.ts`, `lib/devnet-memo.ts` ve `app/api/verify-memo/route.ts` JSON indirme, SHA-256 özeti, kullanıcı cüzdanıyla Devnet Memo kaydı ve işlem doğrulamasını sağlar.
- `app/api/reports/`, `lib/report-storage.ts` ve `supabase/migrations/` isteğe bağlı özel saklamayı sağlar.

## Kaynak ve kanıt kapsamı

- Herkese açık bir HTTP(S) bağlantısı yapıştırıldığında inceleme otomatik başlar. TÜBİTAK 2209-B program sayfası ve 2026 çağrı duyurusu paralel okunur. Uzatma açıklaması ile ilk çağrı tarihi ayrı gösterilir. Program görseli varsa kaynağıyla gösterilir. Anahtarsız genel tarama `lib/page-scan.ts` içinde çalışır.

- Başlangıç listesinde Türk Eğitim Vakfı, TÜBİTAK, ABAD ve TUSAŞ var. Canlı arama sonuçlarında kayıtlı alan adı, sayfanın kuruma ait olduğunu belirtir. Alanların doğruluğu ayrı kaynak kanıtıyla değerlendirilir.
- Uygulama en fazla iki resmî adayın metnini alır ve aynı program ile döneme ait kanıt arar. Arama özeti aday bulmaya yarar. Karşılaştırma, açılan sayfaların metnine dayanır. Web motorları erişilemezse mevcut kayıtlı program sayfalarından uygun adaylar canlı okunabilir. Program ve dönemin aynı olduğu kesinleşmezse alan sonucu belirsiz kalır. Kod, alıntı ve değerlerin normalleştirilmiş metindeki varlığını denetler. AI yanıtı doğrulanamadığında anahtarsız tarama kullanılabilir.
- Sayfa önizlemesi sunucudan görülen HTML veya düz metinle sınırlıdır. Tarayıcıda JavaScript çalışması, üyelik veya PDF gerektiren sayfalar desteklenmez. HTTP(S) bağlantılarının her yönlendirmesinde alan adı ve DNS/IP kontrolü yapılır. En fazla üç yönlendirme, sayfa alımı başına sekiz saniye, 1,5 MB yanıt ve 24.000 karakter çıkarım sınırı uygulanır. HTML’de bulunan uygun bağlantıların temizlenmiş hedefi metne eklenir. Konumlar bu normalleştirilmiş metinde UTF-16 başlangıç ve bitiş indeksleridir.
- Son başvuru tarihi için açık gün, ay ve yıl aranır. Saat dilimi belirsizse tarih ve saat kıyası ertelenir. SearXNG’ye kurum ve program bilgileriyle üretilen arama sorgusu gider. İsteğe bağlı OpenAI kullanılırsa okunan sayfa metni çıkarım için OpenAI’a gönderilir.
- Bu sürüm yerel çalışmaya yöneliktir. Eşzamanlı inceleme sınırı Next.js süreci başına uygulanır. Resmî alan adı güveni kayıtlı düzenleyicilerle sınırlıdır. Başvuru yolu ve uygunluk bilgileri farklı ifadelerle verilirse anahtarsız kıyas kesin sonuç vermeyebilir.

## Özel rapor saklama

Mevcut Supabase projesinin SQL Editor ekranında `supabase/migrations/202611270001_private_reports.sql` dosyasını bir kez çalıştırın. Proje adresini `SUPABASE_URL`, sunucuya özel service-role anahtarını `SUPABASE_SERVICE_ROLE_KEY` olarak `.env.local` dosyasına ekleyin ve Next.js’i yeniden başlatın. Etkin yapılandırmayla açılan yeni raporlarda **Özel raporu kaydet** görünür. Raporu oluşturmak için siteye verilen URL herkese açık olmalıdır.

Arayüz bu tarayıcıda rastgele bir erişim anahtarı tutar. Yer imi bağlantısındaki rapor kimliği tek başına erişim vermez. Yeniden açma, anahtarın üretildiği tarayıcı profili ve uygulama adresinde çalışır. Tarayıcı verileri silinirse JSON yedeğini kullanın. Supabase kurulmadan da rapor incelemesi ve JSON indirme kullanılabilir.

## Rapor özeti ve Devnet

Canlı bir raporu **JSON indir** ile kaydedin. İndirilen dosyanın SHA-256 değeri **SHA-256 göster** düğmesindeki değerle aynı olmalıdır. Örneğin PowerShell’de `Get-FileHash -Algorithm SHA256 .\firsatpusula-RAPOR-ID.json` kullanın. Dosyanın baytları üzerinde hesaplama yapılır.

Devnet kaydı için Phantom masaüstü tarayıcı eklentisinde test ağını etkinleştirin ve işlem ücreti için Devnet SOL bulundurun. **Phantom ile Devnet’e kaydet** düğmesi imzayı cüzdanda ister. Uygulama imzalı işlemi sabit Devnet RPC adresine gönderir. Memo yalnızca sürüm, rastgele rapor kimliği ve SHA-256 özeti taşır. Kontrol için hem JSON dosyasını hem Explorer işlem bağlantısını saklayın. Devnet bir test ağıdır ve kayıtlar ağ sıfırlamalarından etkilenebilir.

**Devnet bütünlüğünü kontrol et** bölümüne işlem imzasını girin. Açık raporu veya seçilen bir JSON dosyasını kontrol edebilirsiniz. Sunucu Devnet’ten başarılı işlemi, Memo programını, rapor kimliğini, şema sürümünü ve özeti doğrular. Özel olarak saklanmış bir raporun doğrulanmış imzası da saklanır. Mühür raporun oluşturulduktan sonra değişip değişmediğini kontrol etmeye yarar.

## Hackathon kapsamı

Dev3pack Global Hackathon 27–29 Kasım 2026 tarihlerinde yapıldı. Araştırma ve MVP raporu (`FirsatPusula_Arastirma_ve_MVP_Raporu.pdf`) 27 Kasım’da hazırlandı. Uygulama kodunun tamamı (arama, ilan inceleme, kaynak karşılaştırması, hesaplar, JSON özeti ve Devnet Memo kaydı) etkinlik süresince, 27–28 Kasım’da yazıldı. Daha önceki bir projeden kod alınmadı. Kullanılan açık kaynak paketler `package.json` içinde listelidir. Logo ve karakter görselleri ekip tarafından sağlandı. Yayına alma adımları [docs/DEPLOY.md](docs/DEPLOY.md), teslim bilgileri [docs/TESLIM.md](docs/TESLIM.md) dosyasındadır.

Örnek gerçek Devnet kaydı: [Explorer](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet).

## Demo ve değerlendirme

90 saniyelik akış ve ölçümler [docs/DEMO.md](docs/DEMO.md) dosyasında. `npm run evaluate` 20 sentetik alan vakasını, kanonik JSON bütünlüğünü, Memo doğrulamasını ve özel rapor yetki kontrollerini tekrar çalıştırır. Canlı arama veya kurum sitesi kesintisinde tarayıcıdan `http://127.0.0.1:3000/?ornek=tev` adresini açın. Arayüz, önceden alınan TEV raporunu **Kayıtlı canlı tarama · Demo yedeği** olarak etiketler.

Teknik başvurular için [Next.js Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [Firecrawl Search](https://docs.firecrawl.dev/api-reference/endpoint/search) ve [Solana Memo](https://www.solana-program.com/docs/memo).
