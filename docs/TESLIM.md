# Dev3pack teslim paketi

Kaynak: [Dev3pack SSS](https://hack.dev3pack.xyz/faq), 28 Kasım 2026’da okundu. Teslim portalı (dashboard) giriş gerektirdiği için okunmadı.

## Kurallar (SSS’ye göre)

| Konu | SSS’deki bilgi | FırsatPusula durumu |
| --- | --- | --- |
| Kategori | Ana kategori Solana. Her proje varsayılan olarak bu kategoride yarışır. Ortak kategoriler eklenirse kullanılanlar seçilebilir. | Solana (Devnet Memo) |
| Son teslim | Pazar, 29 Kasım 2026. Kesin UTC saati dashboard’da açıklanacak. Sonrasında teslim kilitlenir. | **Saati dashboard’dan kontrol edin.** |
| Açık kaynak | Zorunlu. | Henüz git deposu yok. |
| Önceden yazılmış kod | Kendi Solana projelerinizden önceki kod kullanılabilir, README’de neyin önce neyin hackathon sırasında yapıldığı açıkça yazılmalı. | README’ye bölüm eklendi, sizin onayınız gerekiyor. |
| Video | **3 dakikadan kısa, kesin.** Daha uzunsa ödül dışı kalır. Ürünü çalışırken göstermeli (sunum değil). YouTube, Loom veya herkese açık bağlantı. Her dil olabilir. | 90 saniyelik akış hazır, video çekilmedi. |
| Ağ | Mainnet veya Devnet akıllı sözleşme/program adresleri kabul ediliyor. | Devnet |
| Form | 1) Proje: ad, tek cümle, isteğe bağlı kategori, contract address, hub, açıklama. 2) Görseller. 3) Bağlantılar ve video: demo videosu, depo, canlı bağlantı. 4) Ekip. 5) Gözden geçir ve gönder. | Aşağıda |
| Değerlendirme | İki aşama, ürün ve teknik ölçütler. İlk 100’de kod incelemesi ve canlı demo doğrulaması. Sinyaller: uygunluk, ürün netliği, etki, demo kalitesi, deployment, depo kalitesi, Solana derinliği. | Canlı adres ve depo önemli |
| AI araçları | Serbest. Projeyi anlamanız ve anlatabilmeniz gerekiyor. | — |

## Memo programı ve “contract address” alanı

SSS, Devnet program adreslerinin kabul edildiğini söylüyor. Kendi yayımladığınız bir program şartı olup olmadığı veya hazır bir programın (SPL Memo) adresinin bu alana yazılıp yazılamayacağı açık değil. Bu doğrulanana kadar özel Anchor programı eklenmedi.

Organizatöre (SSS’deki Telegram grubu) gönderilebilecek soru:

> Projemiz rapor özetlerini Solana Devnet’te mevcut SPL Memo programıyla (MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr) kaydediyor; formdaki “contract address” alanına bu program adresini mi yoksa örnek bir Devnet işlem imzasını mı yazmalıyız, kendi yayımladığımız bir program şart mı?

Yanıt gelene kadar forma yazılabilecek en dürüst değer: Memo program adresi ve açıklamada örnek işlem bağlantısı.

## Form alanları

**Proje adı:** FırsatPusula

**Tek cümle (EN):** FırsatPusula checks scholarship and internship listings against the organizer's official pages, field by field with quoted evidence, and lets students timestamp the report's SHA-256 on Solana Devnet.

**Tek cümle (TR):** FırsatPusula burs ve staj ilanlarını kurumun resmî sayfalarıyla alan alan, alıntılı kanıtla karşılaştırır ve raporun SHA-256 özetini Solana Devnet’e kaydettirir.

**Kategori:** Solana (ana kategori)

**Contract address:** `MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr` (SPL Memo, Devnet). Organizatör yanıtına göre güncelleyin.

**Hub:** Sizin kayıtlı olduğunuz yerel istasyon veya “online”. Bu bilgi bende yok.

**Açıklama (EN):**

> Students find scholarship and internship offers on social media and copy sites, often outdated or inconsistent. FırsatPusula reads a listing URL, extracts the organization, deadline, stipend, application fee, eligibility and application path, then finds the organizer's own pages on registered official domains and compares each field. Every result shows the source link, an exact quote, its text position and the time it was checked. It never says "fake": missing sources or an expired deadline are reported as such. Fee requests and urgency are shown as caution signals.
>
> Solana role: the user's own Phantom wallet writes a Memo on Devnet containing only the schema version, a random report ID and the SHA-256 of the canonical report JSON. Anyone can later re-hash the downloaded JSON and the server checks it against the on-chain Memo. A changed field gives a mismatch. This proves the report was not altered after sealing; it does not claim the listing is genuine.
>
> Built with Next.js 16 (App Router), TypeScript, Zod, Cheerio, Supabase (optional accounts and private storage), @solana/web3.js, SearXNG (optional search) and Ollama (optional local model).

**Görseller (önerilen 3 ekran görüntüsü):** ana sayfa ve karakter, 2209-B raporunun alan karşılaştırması, Devnet doğrulama sonucu ile Explorer sayfası.

## Bağlantılar

| Bağlantı | Durum |
| --- | --- |
| Demo videosu | **Henüz yok.** 3 dakikadan kısa olmalı. Akış: `docs/DEMO.md`. |
| Kod deposu | **Henüz yok.** Klasör git deposu değil. Açık kaynak zorunlu. |
| Canlı bağlantı | **Henüz yok.** Adımlar: `docs/DEPLOY.md`. |
| Örnek Devnet işlemi | [Explorer: 51Ta5Pcp…RJAgrw](https://explorer.solana.com/tx/51Ta5PcpqJfgJXBHG2W6AYwssxx6CU74PeuXQQ7xyaT4YX42wcnK84PyYHCbCVKet9anxUNmNUJihTghQ6RJAgrw?cluster=devnet) (doğrulandı) |
