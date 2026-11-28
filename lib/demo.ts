import { fields, type Claim, type PageSource, type Report } from "./report";

export const demoListing = `Kuzey Kampüs Vakfı 2026 Eğitim Bursu
Düzenleyen kurum Kuzey Kampüs Vakfı.
Son başvuru tarihi 15 Aralık 2026.
Yalnızca lisans 2. ve 3. sınıf öğrencileri başvurabilir.
Başvuru için 150 TL işlem ücreti yatırın.
Kontenjan kapanmadan hemen ödeme yapın.
Başvurular ilan sayfasındaki formdan alınır.`;

export const demoOfficial = `Kuzey Kampüs Vakfı 2026 Eğitim Bursu
Düzenleyen kurum Kuzey Kampüs Vakfı.
Son başvuru tarihi 12 Aralık 2026.
Yalnızca lisans 2. ve 3. sınıf öğrencileri başvurabilir.
Başvuru ücretsizdir.
Başvurular vakfın öğrenci portalından alınır.`;

export function makeDemoReport(): Report {
  const checkedAt = new Date().toISOString();
  const listing: PageSource = {
    title: "Sentetik ilan", url: "/ornek/ilan", retrievedAt: checkedAt, publishedAt: null, truncated: false,
  };
  const source: PageSource = {
    title: "Sentetik kurum duyurusu", url: "/ornek/kaynak", retrievedAt: checkedAt, publishedAt: null, truncated: false,
  };
  function claim(value: string, quote: string, official = false): Claim {
    const start = (official ? demoOfficial : demoListing).indexOf(quote);
    return { value, evidence: { source: official ? source : listing, quote, start, end: start + quote.length } };
  }

  const data = {
    organization: [claim("Kuzey Kampüs Vakfı", "Düzenleyen kurum Kuzey Kampüs Vakfı."),
      claim("Kuzey Kampüs Vakfı", "Düzenleyen kurum Kuzey Kampüs Vakfı.", true), "match", "Kurum adı iki metinde de aynı."],
    deadline: [claim("15 Aralık 2026", "Son başvuru tarihi 15 Aralık 2026."),
      claim("12 Aralık 2026", "Son başvuru tarihi 12 Aralık 2026.", true), "conflict", "İki metinde farklı son başvuru tarihleri yer alıyor."],
    compensation: [null, null, "insufficient", "İki metinde de burs tutarı belirtilmemiş."],
    applicationFee: [claim("150 TL", "Başvuru için 150 TL işlem ücreti yatırın."),
      claim("ücretsizdir", "Başvuru ücretsizdir.", true), "conflict", "İlanda işlem ücreti isteniyor. Kurum duyurusunda başvuru ücretsiz."],
    eligibility: [claim("lisans 2. ve 3. sınıf öğrencileri", "Yalnızca lisans 2. ve 3. sınıf öğrencileri başvurabilir."),
      claim("lisans 2. ve 3. sınıf öğrencileri", "Yalnızca lisans 2. ve 3. sınıf öğrencileri başvurabilir.", true), "match", "İki metin de lisans 2. ve 3. sınıf öğrencileriyle sınırlı."],
    application: [claim("ilan sayfasındaki form", "Başvurular ilan sayfasındaki formdan alınır."),
      claim("vakfın öğrenci portalı", "Başvurular vakfın öğrenci portalından alınır.", true), "conflict", "İki metin farklı başvuru kanalları gösteriyor."],
  } as const;

  return {
    schemaVersion: 1, id: crypto.randomUUID(), checkedAt, category: "scholarship",
    title: "Kuzey Kampüs Vakfı 2026 Eğitim Bursu", listing, model: null, method: "demo",
    sourceNote: "Bu örnek için iki sentetik sayfa kullanıldı.",
    officialSources: [{ page: source, publisher: "Kuzey Kampüs Vakfı",
      opportunityEvidence: claim("2026 Eğitim Bursu", "Kuzey Kampüs Vakfı 2026 Eğitim Bursu", true).evidence }],
    results: fields.map((field) => {
      const [listing, official, status, note] = data[field];
      return { field, listing, official: official ? [official] : [], status, note };
    }),
    warnings: [
      { kind: "fee", evidence: claim("150 TL", "Başvuru için 150 TL işlem ücreti yatırın.").evidence },
      { kind: "urgency", evidence: claim("hemen ödeme", "Kontenjan kapanmadan hemen ödeme yapın.").evidence },
    ],
  };
}
