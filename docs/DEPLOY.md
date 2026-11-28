# Yayına alma (jüri demo adresi)

Hedef: jüri giriş yapmadan bir ilan bağlantısını inceleyebilsin ve kaynak alıntılarını görebilsin. Bu yapılandırma için hesap hizmeti, SearXNG veya Ollama gerekmez.

## Yerel kurulum ile yayın arasındaki fark

| Hizmet | Yerelde | Yayında | Yoksa ne olur |
| --- | --- | --- | --- |
| İlan inceleme (`/api/check`) | Next.js sunucusu | Aynı, Node.js çalışma ortamı | Zorunlu |
| SearXNG (`SEARXNG_BASE_URL`) | Docker, `127.0.0.1:8888` | HTTPS ile erişilen ayrı bir SearXNG örneği gerekir | İsimle arama yalnızca kayıtlı kaynakları tarar ve bunu ekranda söyler. URL incelemesi çalışır. |
| Ollama (`OLLAMA_MODEL`) | Docker, sabit `127.0.0.1:11434` | Sunucusuz ortamda yoktur | **Boş bırakın.** Rapor anahtarsız kurallı taramayla üretilir. |
| OpenAI (`OPENAI_API_KEY`) | Kullanılmıyor | İsteğe bağlı | Kurallı tarama kullanılır. |
| Supabase hesapları (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) | Docker, `127.0.0.1:54321` | Barındırılan Supabase projesi gerekir | Giriş ekranı “Hesap hizmeti henüz yapılandırılmadı” der. Arama ve inceleme açık kalır. |
| Özel rapor saklama (`SUPABASE_SERVICE_ROLE_KEY`) | Yerel Supabase | İsteğe bağlı | **Özel raporu kaydet** düğmesi görünmez. JSON indirme çalışır. |
| Devnet doğrulama | `api.devnet.solana.com` | Aynı | Doğrulama “Devnet’e ulaşılamadı” der. |

Dış kaynak okunamazsa inceleme ekranı sebebi, kaynak bağlantısını ve TEV demo yedeğini (`/incele?ornek=tev`) gösterir. Arama hizmeti kesilirse sonuç alanında da aynı yedek bağlantısı görünür.

## Önerilen en kısa yol: Vercel

Bu adımlar sizin hesabınızla yapılmalıdır.

1. Kodu GitHub’da bir depoya gönderin. `.gitignore`, `.env*` dosyalarını dışarıda bırakır (yalnızca `.env.example` depoya girer). Göndermeden önce `git status` çıktısında `.env.local` olmadığını kontrol edin.
2. Vercel’de **Add New → Project** ile depoyu içe aktarın. Framework otomatik olarak Next.js seçilir. Build komutu `npm run build`, Node.js 22 veya üzeri.
3. **Environment Variables** bölümünde en az yapılandırma:

   | Değişken | Değer |
   | --- | --- |
   | `OLLAMA_MODEL` | boş bırakın |
   | `SEARXNG_BASE_URL` | boş bırakın veya HTTPS SearXNG adresi |
   | `APP_ORIGIN` | Yalnızca Supabase eklerseniz: `https://<proje-adı>.vercel.app` |

4. Deploy’a basın. Açılan adreste şunları deneyin:
   - `https://<adres>/?ornek=tev` → kayıtlı TEV raporu açılmalı.
   - Ana sayfaya TÜBİTAK 2209-B bağlantısını yapıştırın → rapor ve alıntılar görünmeli.
5. İnceleme süresi 90 saniyeye kadar çıkabilir (`app/api/check/route.ts` içindeki `maxDuration`). Vercel planınız bu süreyi kısıtlıyorsa uzun aramalar zaman aşımına düşebilir.

### Hesapları da açmak isterseniz

1. supabase.com’da yeni bir proje açın. SQL Editor’de sırayla `supabase/migrations/202611270001_private_reports.sql`, `supabase/migrations/202611280001_saved_opportunities.sql` ve `supabase/migrations/202611280002_profiles.sql` dosyalarını çalıştırın. Profil tablosu yoksa Profil ve Ayarlar sayfaları açılır, ancak bu bölümler için “şu anda ulaşılamıyor” mesajı gösterir.
2. Auth → URL Configuration: **Site URL** = yayın adresi, **Redirect URLs** listesine `https://<adres>/auth/dogrula**` ekleyin.
3. Vercel’e `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_ORIGIN` ve isterseniz `SUPABASE_SERVICE_ROLE_KEY` ekleyip yeniden deploy edin. Service-role anahtarı yalnızca sunucuda kalır. Tarayıcıya giden bir değişken adına koymayın.

`APP_ORIGIN` HTTPS olmalıdır. Uygulama kaydetme isteklerinde `Origin` başlığını bu değerle karşılaştırır ve e-posta bağlantılarını bu adrese yönlendirir.

## Yerel bilgisayardan geçici paylaşım

Yayına alma mümkün değilse, demo sırasında yerel sunucuyu ekranda gösterin veya videoya kaydedin. Yerel Supabase ve SearXNG portlarını internete açmayın.
