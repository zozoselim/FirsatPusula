import "server-only";

import { randomUUID } from "node:crypto";
import { calendarDate } from "./deadline";
import { locateQuote, PageError, readPublicPage, type CapturedPage } from "./public-page";
import { fields, type Claim, type FieldResult, type Report } from "./report";

const programPath = "/tr/burslar/lisans-onlisans/destek-programlari/2209-b-universite-ogrencileri-sanayiye-yonelik-arastirma-projeleri-destegi-programi";
const announcementPath = "/tr/duyuru/2209-universite-ogrencileri-arastirma-projeleri-destekleme-programi-ve-2209-b-universite-ogrencileri-sanayiye-yonelik-arastirma-projeleri-destegi-programi-2026-yili-cagrilari-acildi";
const officialOrigin = "https://tubitak.gov.tr";

function allowedHost(url: URL) {
  return url.protocol === "https:" && ["tubitak.gov.tr", "www.tubitak.gov.tr"].includes(url.hostname);
}

export function isSupportedProgram(url: URL) {
  return allowedHost(url) && url.pathname.replace(/\/$/, "") === programPath;
}

function readClaim(page: CapturedPage, pattern: RegExp): Claim | null {
  const match = pattern.exec(page.text);
  if (!match) return null;
  const quote = match[0].trim();
  const evidence = locateQuote(page, quote);
  return evidence ? { value: match[1]?.trim() ?? quote, evidence } : null;
}

export async function checkOfficialProgram(url: URL): Promise<Report> {
  // The second source is a separately published call announcement on the same official site.
  const [programResult, announcementResult] = await Promise.allSettled([
    readPublicPage(url.origin + programPath, isSupportedProgram),
    readPublicPage(officialOrigin + announcementPath,
      (candidate) => allowedHost(candidate) && candidate.pathname === announcementPath),
  ]);
  if (programResult.status === "rejected") throw programResult.reason;

  const program = programResult.value;
  const programTitle = readClaim(program, /2209-B\s*-?\s*Üniversite Öğrencileri Sanayiye Yönelik Araştırma Projeleri Desteği Programı/u);
  if (!programTitle) throw new PageError("Resmî sayfada 2209-B program başlığı bulunamadı.");

  const extension = /2209-B[^\n]{0,180}?(\d{4}) yılı çağrısına ilişkin başvuru süresi,?\s+(\d{1,2} [\p{L}]+ \d{4})[^\n]{0,110}?saat (\d{1,2}[.:]\d{2})[^\n]{0,35}?uzatılmıştır[.]?/u;
  const extended = extension.exec(program.text);
  const deadline = readClaim(program, extension);
  if (deadline && extended) deadline.value = extended[2] + " · " + extended[3].replace(".", ":");

  const organization = readClaim(program, /Başvurular,\s*(TÜBİTAK) Yönetim Bilgi Sistemi/u);
  const application = readClaim(program, /Başvurular,\s*(TÜBİTAK Yönetim Bilgi Sistemi \(TYBS\))[^\n]{0,300}?üzerinden[^\n]{0,170}/u);
  const amount = readClaim(program, /Destek tutarı en fazla (\d[\d. ]* TL)[^\n]{0,25}/u);
  const eligible = readClaim(program, /Türkiye’de (lisans veya ön lisans derecesi veren bir programda\*? kayıtlı olmak)[,.]?/u);

  const announcement = announcementResult.status === "fulfilled" ? announcementResult.value : null;
  const call = announcement && readClaim(announcement,
    /2209-B Üniversite Öğrencileri Sanayiye Yönelik Araştırma Projeleri Desteği Programı.{0,12}(\d{4}) yılı çağrıları başvuruya açılmıştır[.]?/u);
  const sameYear = Boolean(call && (!extended || call.value === extended[1]));
  const earlierDeadline = sameYear && announcement ? readClaim(announcement,
    /başvurular (\d{1,2} [\p{L}]+ \d{4}) tarihine kadar devam edecek[.]?/u) : null;
  const earlierDay = earlierDeadline ? calendarDate(earlierDeadline.value, earlierDeadline.value) : null;
  const extendedDay = extended ? calendarDate(extended[2], extended[2]) : null;
  const superseded = Boolean(earlierDay && extendedDay && earlierDay < extendedDay);
  const secondOrganization = sameYear && announcement ? readClaim(announcement,
    /Türkiye Bilimsel ve Teknolojik Araştırma Kurumu \((TÜBİTAK)\)/u) : null;
  const secondApplication = sameYear && announcement ? readClaim(announcement,
    /Başvurular,[^\n]{0,170}(TÜBİTAK Yönetim Bilgi Sistemi)[^\n]{0,200}?üzerinden çevrim içi olarak alınacaktır[.]?/u) : null;

  const claims = { organization, deadline, compensation: amount, applicationFee: null, eligibility: eligible, application };
  const corroboration = { organization: secondOrganization, application: secondApplication };
  const results: FieldResult[] = fields.map((field) => {
    const listing = claims[field];
    const second = field === "organization" || field === "application" ? corroboration[field] : null;
    const confirmed = Boolean(listing && second);
    return {
      field, listing, official: second ? [second] : [],
      status: confirmed ? "match" : "insufficient",
      note: confirmed ? "Program sayfası ve çağrı duyurusu aynı bilgiyi veriyor."
        : field === "deadline" && superseded ? "Program sayfası çağrı duyurusundaki ilk tarihi uzatıyor. Güncel tarih için uzatma metni esas alındı."
        : listing ? "Bilgi resmî program sayfasında yayımlanmış. Karşılaştırılabilir ikinci bir alıntı bulunamadı."
        : "İncelenen sayfalarda bu alan için açık bilgi bulunamadı.",
    };
  });

  const details: NonNullable<Report["details"]> = [];
  const otherDetails = [
    ["Destek süresi", readClaim(program, /Araştırma projeleri en çok \d+ aylık süre ile desteklenir[.]?/u)],
    ["Desteklenen giderler", readClaim(program, /makine\/teçhizat, sarf malzeme, seyahat, hizmet alımı giderleri için destek sağlanır[.]?/u)],
    ["Danışman koşulu", readClaim(program, /Proje bir akademik danışman[^\n]{0,130}sanayi danışmanı rehberliğinde[^\n]{0,60}/u)],
    ["Ekip sınırı", readClaim(program, /Bir projede proje yürütücüsü dışında en fazla \d+ proje ortağı yer alabilir[.]?/u)],
    ["Kapsam dışı öğrenciler", readClaim(program, /Açık Öğretim ve Hazırlık Sınıfı öğrencileri projede yürütücü ya da proje ortağı olarak yer alamaz[.]?/u)],
    ["Kuruluş yetkilisi e-imza takvimi", readClaim(program, /Kuruluş Yetkilisi e-İmza\s+\d{2}\/\d{2}\/\d{4}\s+\d{2}\/\d{2}\/\d{4}/u)],
    [superseded ? "Çağrı duyurusundaki ilk son tarih" : "Çağrı duyurusundaki son tarih", earlierDeadline],
  ] as const;
  for (const [label, claim] of otherDetails) {
    if (claim) details.push({ label, evidence: claim.evidence });
  }

  const image = program.images.find(({ alt }) => /\b2209-B\b/i.test(alt));
  return {
    schemaVersion: 1, id: randomUUID(), checkedAt: new Date().toISOString(),
    category: "research_support", title: programTitle.value, listing: program.source,
    officialSources: sameYear && announcement && call
      ? [{ page: announcement.source, publisher: "TÜBİTAK", opportunityEvidence: call.evidence,
        reason: "TÜBİTAK’ın kayıtlı HTTPS alan adında yayımlanan ayrı çağrı duyurusu, programı ve çağrı yılını açıkça belirtiyor." }] : [],
    results, details, warnings: [], method: "official_program", model: null,
    image: image ? { ...image, source: program.source } : undefined,
    sourceNote: sameYear
      ? "Bağlantı TÜBİTAK’ın resmî 2209-B program sayfasına ait. Program sayfası ve ayrı çağrı duyurusu birlikte okundu."
      : "Bağlantı TÜBİTAK’ın resmî 2209-B program sayfasına ait. Aynı dönem için ikinci bir duyuru doğrulanamadı.",
  };
}
