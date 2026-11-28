import "server-only";

import { randomUUID } from "node:crypto";
import { calendarDate } from "./deadline";
import { officialCandidates, officialHost, pageKey, publisherPattern, publishersOn, type Publisher } from "./official-source";
import { classifyOpportunity, fold, words } from "./opportunity";
import { locateQuote, readPublicPage, type CapturedPage } from "./public-page";
import { fields, type Claim, type Field, type FieldResult, type OpportunityCategory, type Report } from "./report";

const date = /\d{1,2} [\p{L}]+ \d{4}|\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2}/gu;
const clock = /\b(?:saat\s*)?(\d{1,2})[.:](\d{2})(?![\d./])/iu;
const applicationRange = new RegExp(
  String.raw`başvurular(?:ı)?[^\n]{0,310}?(?:${date.source})(?:\s*\(saat\s+\d{1,2}[:.]\d{2}\))?\s*[-–—]\s*(?:${date.source})(?:\s*\(saat\s+\d{1,2}[:.]\d{2}\))?\s+tarihleri arasında`,
  "iu",
);

function pageClaim(page: CapturedPage, pattern: RegExp, valueFrom?: (quote: string) => string | undefined): Claim | null {
  const match = pattern.exec(page.text);
  if (!match) return null;
  const end = match.index + match[0].length;
  const continuedWord = /[\p{L}\p{N}]$/u.test(match[0]) && /^[\p{L}\p{N}]/u.test(page.text.slice(end, end + 1));
  const quote = (continuedWord ? match[0].replace(/\s+\S+$/u, "") : match[0]).trim();
  const value = valueFrom ? valueFrom(quote) : match[1]?.trim() ?? quote;
  const evidence = locateQuote(page, quote);
  return value && evidence ? { value, evidence } : null;
}

function extractDeadline(page: CapturedPage) {
  const closingDate = (quote: string) => {
      const found = [...quote.matchAll(date)].filter((match) => calendarDate(match[0], match[0])).at(-1);
      if (!found) return;
      const time = clock.exec(quote.slice(found.index + found[0].length));
      return time ? found[0] + " · " + time[1].padStart(2, "0") + ":" + time[2] : found[0];
  };
  const labelled = [
    /(?:son başvuru(?: tarihi)?|başvuru (?:bitiş|kapanış|son) tarihi)[^\S\n]*[:–-]?[^\n]{0,95}(?:\n{1,2}[^\n]{1,75})?/iu,
    /^başvuru tarih(?:leri|i)[^\n]{4,145}/imu,
    applicationRange,
    /^[^\n]{0,120}başvurular[^.\n]{0,180}(?:tarihleri arasında|tarihine kadar)[^\n]{0,70}/imu,
  ];
  const extensions = [...page.text.matchAll(/^[^\n]{0,170}(?:uzatılmıştır|uzatıldı)[^\n]{0,50}|^(?:başvuru süresi uzatıldı|süre uzatımı)[^\n]*(?:\n{1,2}[^\n]{1,170})?/gimu)]
    .flatMap(([line]) => {
      if (!/başvur|son tarih|süre uzat/iu.test(line)) return [];
      const value = closingDate(line);
      const evidence = value && locateQuote(page, line.trim());
      return value && evidence ? [{ value, evidence }] : [];
    });
  if (extensions.length === 1) return extensions[0];
  if (extensions.length > 1 && new Set(extensions.map(({ value }) => value)).size > 1) return null;
  for (const pattern of labelled) {
    const claim = pageClaim(page, pattern, (quote) => closingDate(quote.split("\n")[0]) ?? closingDate(quote));
    if (claim) return claim;
  }
  const url = new URL(page.source.url);
  if (/\/(?:haberler|news)\//.test(url.pathname) && publishersOn(page).some((owner) => officialHost(url, owner))) {
    // Some dated official updates specify the new day and month in the same announcement.
    const updated = /^(\d{1,2}\.\d{1,2}\.(20\d{2}))[ \t]*\n[\s\S]{0,420}?başvur[\p{L} ]{0,50}son gün\s+(\d{1,2} [\p{L}]+) olarak güncellendi/imu.exec(page.text.slice(0, 3500));
    if (updated) {
      const published = calendarDate(updated[1], updated[1]);
      const value = updated[3] + " " + updated[2];
      const closing = calendarDate(value, value);
      const days = published && closing ? (Date.parse(closing) - Date.parse(published)) / 86_400_000 : -1;
      const evidence = days >= 0 && days <= 60 ? locateQuote(page, updated[0].trim()) : null;
      if (evidence) return { value, evidence };
    }
  }
  return pageClaim(page,
    /\b(?:submissions (?:close|are due)|application deadline)[ \t:]*(?:on |at )?(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)?)/iu)
    ?? pageClaim(page, /\bsubmissions open from[^\n]{8,65}?\bto\s+(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)?)/iu);
}

const fieldPatterns = {
  compensation: /^(?:yarışma ödülleri|ödüller)[ \t]*[:–-]?(?:\n{1,2}(?:birincilik|[İi]kincilik|üçüncülük|birinciye|[İi]kinciye|üçüncüye)[^\n]{1,130}){1,3}|^(?:birincilik|birinciye|burs (?:tutarı|miktarı|kapsamı)|bursun kapsamı|staj ücreti|destek tutarı)[^\n]{1,200}/imu,
  applicationFee: /^(?:başvuru|katılım) (?:ücreti[^\n]{0,140}|ücretsizdir[^\n]{0,100})|^ücretsiz katılım[ \t]*$/imu,
  eligibility: /^(?:[^\n]{0,120}(?:18 yaşını doldurmuş|18 yaş ve üzeri|18 yaş üstü|vatandaşı olmak|öğretimde öğrenim görüyor olmak)[^\n]{0,200}|(?:kimler (?:başvurabilir|katılabilir)|başvuru koşulları)[ \t:?]*(?:\n{1,2}(?![^\n]*https?:)[^\n]{4,175}))/imu,
  application: /^(?:başvuru (?:yeri|şekli|yöntemi|usulü)|çevrim içi başvuru)[^\n]{0,160}(?:\n{1,2}[^\n]{3,230})?|^(?:başvurular[^\n]{12,275}|[\p{L}\p{N}-]{4,45}[’'](?:i|ı|u|ü)[^\n]{0,150}başvuru[^\n]{0,100})/imu,
} satisfies Partial<Record<Field, RegExp>>;

export function extractField(page: CapturedPage, field: Field, organization?: RegExp) {
  if (field === "deadline") {
    const label = page.structured?.deadline;
    const evidence = label && locateQuote(page, label);
    return evidence && label ? { value: label, evidence } : extractDeadline(page);
  }
  if (field === "organization") {
    const name = page.structured?.organizer;
    const evidence = name && locateQuote(page, name);
    if (evidence && name) return { value: name, evidence };
    return organization ? pageClaim(page, organization)
      : pageClaim(page, /^(?:düzenleyen|organizatör|kurum)\s*:\s*([^\n]{3,150})/imu);
  }
  return pageClaim(page, fieldPatterns[field]);
}

export function pageSummary(page: CapturedPage, category: OpportunityCategory = "unknown") {
  return locateQuote(page, page.description) ?? page.text.split(/\n+/)
    .filter((line) => line.length >= 85 && line.length <= 550 && !/https?:\/\//.test(line) &&
      (classifyOpportunity(line) !== "unknown" || (category !== "unknown" && /[.!?]$/.test(line))))
    .map((line) => locateQuote(page, line)).find((quote) => quote) ?? null;
}

function titleKey(title: string, publisher: string) {
  return fold(title.split("|")[0]).replace(fold(publisher), "").replace(/\b\d{4}\b/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function canonicalDeadline(claim: Claim) {
  const [rawDate, time = ""] = claim.value.split(" · ");
  const parsed = calendarDate(rawDate, claim.evidence.quote);
  return parsed ? { parsed, time } : null;
}

const filler = new Set(["basvuru", "basvurulari", "basvurular", "basladi", "acildi",
  "duyuru", "duyurusu", "donemi", "yili", "programi", "icin", "ve"]);

function programWords(text: string, publisher: Publisher) {
  const ownerWords = new Set(publisher.aliases.flatMap(words));
  return words(text).filter((word) => !ownerWords.has(word) && !filler.has(word) && !/^\d{4}$/.test(word));
}

function programTitle(page: CapturedPage, publisher: Publisher) {
  const candidates = [page.headline, ...(page.headings ?? []), ...page.text.slice(0, 2800).split("\n")];
  return candidates.find((value) => value.length >= 14 && value.length <= 160 && !/https?:\/\//i.test(value) &&
    classifyOpportunity(value) !== "unknown" &&
    !/^(?:burs bilgileri|basvuru kosullari|burs tanimi|burs turleri|.*takvimi)$|(?:^| - )yurt (?:ici|disi) burslar$/u.test(fold(value)) &&
    programWords(value, publisher).length >= 2 && locateQuote(page, value))
    ?? page.headline;
}

export function matchProgram(listing: CapturedPage, official: CapturedPage, publisher: Publisher, title: string) {
  const wanted = programWords(title, publisher);
  if (wanted.length < 2) return null;
  const matching = programTitle(official, publisher);
  if (programWords(matching, publisher).join(" ") !== wanted.join(" ")) return null;
  const inputYear = /\b20\d{2}\b/.exec(title)?.[0] ?? /\b20\d{2}\b/.exec(extractDeadline(listing)?.value ?? "")?.[0];
  const sourceYear = /\b20\d{2}\b/.exec(matching)?.[0] ?? /\b20\d{2}\b/.exec(extractDeadline(official)?.value ?? "")?.[0];
  if (inputYear && sourceYear && inputYear !== sourceYear) return null;
  const schoolPeriod = /\b(20\d{2})\s*[-–/]\s*(20\d{2})\s+(?:akademik|öğretim|eğitim)/iu;
  const left = schoolPeriod.exec(listing.text.slice(0, 7800));
  const right = schoolPeriod.exec(official.text.slice(0, 7800));
  if (left && right && (left[1] !== right[1] || left[2] !== right[2])) return null;
  const evidence = locateQuote(official, matching);
  return evidence ? { evidence, samePeriod: Boolean(inputYear && inputYear === sourceYear) ||
    Boolean(left && right) } : null;
}

function amount(value: string) {
  const match = /(?<![\d.,])(\d{1,3}(?:[.\s]\d{3})+|\d+)(,\d{2})?\s*(TL|TRY|EUR|USD|₺|€|\$)(?![\p{L}])/iu.exec(value);
  if (!match || [...value.matchAll(/\b(?:TL|TRY|EUR|USD)\b|[₺€$]/giu)].length !== 1) return null;
  const unit = match[3].toUpperCase();
  const currency = ({ TL: "TRY", "₺": "TRY", "€": "EUR", "$": "USD" } as Record<string, string>)[unit] ?? unit;
  const cadence = /\baylık\b|\/\s*ay\b|her ay/iu.test(value) ? "month"
    : /\byıllık\b|\/\s*yıl\b|her yıl/iu.test(value) ? "year" : "";
  const amount = Number(match[1].replace(/[.\s]/g, "") + (match[2]?.replace(",", ".") ?? ""));
  const qualifier = /en fazla|azami|kadar|üst sınır/iu.test(value) ? "maximum"
    : /en az|asgari|alt sınır/iu.test(value) ? "minimum" : "exact";
  return { currency, cadence, amount, qualifier };
}

function compare(field: Field, left: Claim | null, right: Claim | null): FieldResult["status"] {
  if (!left || !right) return "insufficient";
  if (field === "deadline") {
    const a = canonicalDeadline(left);
    const b = canonicalDeadline(right);
    if (!a || !b || a.time || b.time) return "insufficient";
    return a.parsed === b.parsed && a.time === b.time ? "match" : "conflict";
  }
  if (field === "compensation") {
    const a = amount(left.value);
    const b = amount(right.value);
    if (a && b && a.cadence === b.cadence && a.currency === b.currency && a.qualifier === b.qualifier) {
      if (a.amount === b.amount) return "match";
      if (a.cadence) return "conflict";
    }
  }
  if (field === "applicationFee") {
    const explicitlyFree = /^(?:(?:başvuru|katılım) ücretsizdir|ücretsiz katılım|(?:başvuru|katılım) ücreti[ \t:]*(?:yok|alınma[zm]))/iu;
    const a = explicitlyFree.test(left.value) ? 0 : amount(left.value);
    const b = explicitlyFree.test(right.value) ? 0 : amount(right.value);
    if (a === 0 && b === 0) return "match";
    if ((a === 0 && b && b.amount > 0) || (b === 0 && a && a.amount > 0)) return "conflict";
    if (a && b && a.currency === b.currency && a.qualifier === "exact" && b.qualifier === "exact") {
      return a.amount === b.amount ? "match" : "conflict";
    }
  }
  return fold(left.value) === fold(right.value) ? "match" : "insufficient";
}

function riskWarnings(page: CapturedPage): Report["warnings"] {
  const patterns = [
    ["fee", /^[^\n]{0,100}(?:başvuru|katılım|işlem|kayıt) (?:için )?(?:ücreti|ücret|ödeme)[^\n]{0,100}(?:ödeyin|ödenmelidir|yatırın|yatırılmalıdır|talep edilmektedir|istenmektedir)[^\n]{0,100}/imu],
    ["urgency", /^(?:[^\n]{0,120})?(?:hemen (?:ödeme yapın|ücreti yatırın)|bu fırsatı kaçırmamak için hemen ödeyin|şimdi ödeme yapın)[^\n]{0,100}/imu],
  ] as const;
  return patterns.flatMap(([kind, pattern]) => {
    const claim = pageClaim(page, pattern);
    return claim ? [{ kind, evidence: claim.evidence }] : [];
  });
}

export async function scanListing(listing: CapturedPage, dependencies = {
  findCandidates: officialCandidates, readPage: readPublicPage,
}): Promise<Report> {
  const input = new URL(listing.source.url);
  const publishers = publishersOn(listing);
  const publisher = publishers.length === 1 ? publishers[0] : undefined;
  const listingPublisher = publisher && officialHost(input, publisher);
  const title = publisher ? programTitle(listing, publisher) : listing.headline;
  const { candidates, unavailable } = await dependencies.findCandidates(listing, publishers, title);

  const outcomes = await Promise.allSettled(candidates.map(async ({ url, publisher }) => {
    const page = await dependencies.readPage(url.href, (target) => officialHost(target, publisher));
    if (pageKey(new URL(page.source.url)) === pageKey(input)) return null;
    const matched = matchProgram(listing, page, publisher, title);
    if (!matched) return null;
    return { page, publisher, quote: matched.evidence, samePeriod: matched.samePeriod };
  }));
  const sources = outcomes.flatMap((outcome) =>
    outcome.status === "fulfilled" && outcome.value ? [outcome.value] : [])
    .filter((source, index, all) => all.findIndex(({ page }) => pageKey(new URL(page.source.url)) === pageKey(new URL(source.page.source.url))) === index);
  const source = sources[0];
  const unreadable = outcomes.some((outcome) => outcome.status === "rejected");

  const results: FieldResult[] = fields.map((field) => {
    const owner = source?.publisher ?? publisher;
    const entry = extractField(listing, field, owner ? publisherPattern(owner) : undefined);
    const comparisons = sources.flatMap((candidate) => {
      const official = extractField(candidate.page, field, publisherPattern(candidate.publisher));
      if (!official) return [];
      const status = field === "organization" && entry && publisherPattern(candidate.publisher).test(entry.value) &&
        publisherPattern(candidate.publisher).test(official.value) ? "match" : compare(field, entry, official);
      if (!candidate.samePeriod) return [{ official, status: "insufficient" as const }];
      return [{ official, status }];
    });
    const matches = comparisons.some(({ status }) => status === "match");
    const conflicts = comparisons.some(({ status }) => status === "conflict");
    const status = !listingPublisher && !source && entry && !candidates.length && !unavailable ? "no_source"
      : matches && conflicts ? "insufficient" : matches ? "match" : conflicts ? "conflict" : "insufficient";
    return {
      field, listing: entry, official: comparisons.map(({ official }) => official), status,
      note: status === "match" ? "Bilgi düzenleyicinin sayfasındaki alıntıyla eşleşiyor."
        : status === "conflict" ? "Bu alan için ilan ve düzenleyici sayfası farklı bilgiler veriyor."
        : status === "no_source" ? "İlan metninde bulundu. Aynı duyuru için kayıtlı bir düzenleyici sayfası doğrulanamadı."
        : matches && conflicts ? "Aynı dönem için bulunan resmî kaynaklar birbiriyle farklı bilgiler veriyor."
        : entry ? "Alan ilanda bulundu. Düzenleyici sayfasında aynı döneme ait karşılaştırılabilir kanıt bulunamadı."
        : "Bu alan için açık bir ilan alıntısı çıkarılamadı.",
    };
  });

  const officialImage = source?.page.images.find(({ alt }) =>
    titleKey(alt, source.publisher.publisher) === titleKey(source.page.headline, source.publisher.publisher));
  const listingImage = listing.images.find(({ alt }) => fold(alt) === fold(listing.headline));
  const category = classifyOpportunity(title + " " + listing.description);
  const details: NonNullable<Report["details"]> = [];
  const summary = pageSummary(listing);
  if (summary) details.push({ label: "Sayfadaki açıklama", evidence: summary });
  if (source) {
    // Show the matched publisher link separately without treating it as a verified application method.
    const lead = listing.links.find((link) => new URL(link).hostname === new URL(source.page.source.url).hostname
      && new URL(link).pathname === new URL(source.page.source.url).pathname);
    if (lead) {
      const evidence = locateQuote(listing, lead);
      if (evidence) details.push({ label: "İlanda verilen düzenleyici sayfası", evidence });
    }
  }
  return {
    schemaVersion: 1, id: randomUUID(), checkedAt: new Date().toISOString(), category,
    title, listing: listing.source, method: "page_scan", model: null, results, details, warnings: riskWarnings(listing),
    officialSources: sources.map((item) => ({ page: item.page.source, publisher: item.publisher.publisher, opportunityEvidence: item.quote,
      reason: "Sayfa düzenleyicinin kayıtlı HTTPS alan adında ve program başlığıyla eşleşiyor." })),
    image: officialImage && source ? { ...officialImage, source: source.page.source }
      : listingImage ? { ...listingImage, source: listing.source, fromListing: !listingPublisher } : undefined,
    sourceNote: source
      ? "Anahtarsız tarama. Düzenleyicinin alan adında ilgili program bulundu. Dönem ve her alanın kanıtı ayrı kontrol edildi." +
        (unavailable ? " Bu taramada web arama sağlayıcısına ulaşılamadı. Bağlantı veya kayıtlı kaynaklar kullanıldı." : "")
      : unavailable || unreadable ? "Anahtarsız tarama. Resmî kaynak araması veya aday sayfalardan bazıları erişim hatası nedeniyle tamamlanamadı."
      : listingPublisher ? "Bağlantı kayıtlı kurumun alan adında. Ayrı bir karşılaştırma kaynağı doğrulanamadı."
      : results.some(({ listing }) => listing) ? "Anahtarsız tarama. Bilgiler bağlantıdaki sayfadan çıkarıldı. İlgili bir düzenleyici sayfası doğrulanamadı."
      : "Sayfa açıldı. Başvuru bilgileri için okunabilir ve yeterince açık metin bulunamadı.",
  };
}
