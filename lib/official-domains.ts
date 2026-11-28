// Add only hostnames confirmed from the institution's own public channel.
import type { OpportunityCategory } from "./report";

export const officialDomains = [
  { publisher: "Türk Eğitim Vakfı", aliases: ["Türk Eğitim Vakfı", "TEV"], hosts: ["tev.org.tr", "www.tev.org.tr"] },
  { publisher: "TÜBİTAK", aliases: ["TÜBİTAK", "TUBITAK", "Türkiye Bilimsel ve Teknolojik Araştırma Kurumu"],
    hosts: ["tubitak.gov.tr", "www.tubitak.gov.tr"] },
  { publisher: "Anadolu Bilgelerini Araştırma Derneği", aliases: ["ABAD", "Anadolu Bilgelerini Araştırma Derneği"],
    hosts: ["abad.org.tr", "www.abad.org.tr"] },
  { publisher: "Türk Havacılık ve Uzay Sanayii", aliases: ["TUSAŞ", "TAI", "Türk Havacılık ve Uzay Sanayii"],
    hosts: ["tusas.com", "www.tusas.com", "kariyer.tusas.com", "liftup.tai.com.tr"] },
  { publisher: "Baykar", aliases: ["Baykar", "Baykar Teknoloji"], hosts: ["baykartech.com", "www.baykartech.com", "kariyer.baykartech.com"] },
  { publisher: "T3 Vakfı", aliases: ["T3 Vakfı", "Türkiye Teknoloji Takımı Vakfı"],
    hosts: ["t3vakfi.org", "www.t3vakfi.org", "bursiyer.t3vakfi.org"] },
];

// Names and terms guide discovery. Cards use information read from the live URLs.
export const discoverySources: ReadonlyArray<{
  terms: string; url: string; collection?: boolean; category?: OpportunityCategory; programInfo?: boolean;
  relatedUrls?: readonly string[];
}> = [
  { terms: "TÜBİTAK lisans önlisans burs araştırma desteği", collection: true,
    url: "https://tubitak.gov.tr/tr/burslar/lisans-onlisans" },
  { terms: "TÜBİTAK 2209-A üniversite öğrencileri araştırma projeleri destekleme programı",
    url: "https://tubitak.gov.tr/tr/burslar/lisans-onlisans/destek-programlari/2209-universite-ogrencileri-arastirma-projeleri-destekleme-programi" },
  { terms: "TÜBİTAK 2209-B üniversite öğrencileri sanayiye yönelik araştırma projeleri desteği programı",
    url: "https://tubitak.gov.tr/tr/burslar/lisans-onlisans/destek-programlari/2209-b-universite-ogrencileri-sanayiye-yonelik-arastirma-projeleri-destegi-programi" },
  { terms: "ABAD Gençlik Romanı Yarışması Anadolu Bilgilerini Araştırma Derneği",
    url: "https://www.abad.org.tr/competition/yunus-genclik-roman-yarismasi" },
  { terms: "TUSAŞ TAI LIFT UP sanayi odaklı lisans bitirme projeleri programı",
    url: "https://liftup.tai.com.tr/liftup" },
  { terms: "TUSAŞ TAI LIFT UP akademik araştırma araştırma desteği",
    url: "https://kariyer.tusas.com/liftup" },
  { terms: "TEV Türk Eğitim Vakfı Üniversite Eğitim Bursu üniversite bursu",
    url: "https://www.tev.org.tr/burs/tr/39/Universite-Egitim-Bursu" },
  { terms: "T3 Vakfı Türkiye Teknoloji Takımı Vakfı burs programları",
    url: "https://bursiyer.t3vakfi.org/programlar", collection: true, relatedUrls: [
      "https://www.t3vakfi.org/tr/news/ozdemir-bayraktar-milli-teknoloji-burs-programi-basvurulari-uzatildi-2",
    ] },
  { terms: "TUSAŞ SKY Discover SKY Experience yaz stajı kısa dönem uzun dönem staj programı",
    url: "https://kariyer.tusas.com/sky", category: "internship", programInfo: true },
  { terms: "Baykar yaz bahar dönemi üniversite öğrencisi staj programı",
    url: "https://kariyer.baykartech.com/tr/staj/", category: "internship", programInfo: true },
];

export const officialImageHosts: Record<string, string[]> = {
  "www.abad.org.tr": ["api.abad.org.tr"],
  "abad.org.tr": ["api.abad.org.tr"],
};

export function findPublisher(organization: string | undefined) {
  if (!organization) return undefined;
  const name = organization.trim().normalize("NFC").toLocaleLowerCase("tr-TR");
  return officialDomains.find(({ aliases }) => aliases.some(
    (alias) => alias.toLocaleLowerCase("tr-TR") === name,
  ));
}

