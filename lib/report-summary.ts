import { deadlineCalendarDay, isPastCalendarDay } from "./deadline";
import { officialDomains } from "./official-domains";
import { classifyOpportunity } from "./opportunity";
import { fieldLabels, type Evidence, type FieldResult, type OpportunityCard, type Report } from "./report";

// A card deadline counts only when it was read from the card's own official page.
export function cardDeadlineDay(card: OpportunityCard) {
  const deadline = card.fields.deadline;
  return card.official && deadline?.evidence.source.url === card.source.url ? deadlineCalendarDay(deadline.value) : null;
}

export function cardExpired(card: OpportunityCard, now = new Date()) {
  const day = cardDeadlineDay(card);
  return Boolean(day && isPastCalendarDay(day, now));
}

function hasQuote(evidence: Evidence) {
  return Boolean(evidence.quote.trim() && evidence.end > evidence.start && evidence.start >= 0);
}

export function officialListingPublisher(report: Report) {
  if (report.method === "demo" || !URL.canParse(report.listing.url)) return undefined;
  const url = new URL(report.listing.url);
  if (url.protocol !== "https:" || url.username || url.password || url.port) return undefined;
  const publisher = officialDomains.find(({ hosts }) => hosts.includes(url.hostname))?.publisher;
  const headline = report.title.split("|")[0].trim();
  // Titles such as "Baykar Kariyer | Staj" name the opportunity type after the separator.
  const named = classifyOpportunity(headline);
  const category = named === "unknown" ? classifyOpportunity(report.title) : named;
  return report.pageKind === "collection" || (category !== "unknown" && category !== "other") ? publisher : undefined;
}

// Callers use this only when the listing itself is on the publisher's registered domain.
export function publishedOnListing(report: Report, row: FieldResult) {
  if (row.status !== "insufficient") return false;
  if (row.listing) {
    return row.official.length === 0 && row.listing.evidence.source.url === report.listing.url && hasQuote(row.listing.evidence);
  }
  return publishedOnOfficialPage(report, row);
}

// A field read only from another page of the same publisher, e.g. a program's application page.
export function publishedOnOfficialPage(report: Report, row: FieldResult) {
  const publisher = officialListingPublisher(report);
  if (!publisher || row.listing || row.status !== "insufficient" || !row.official.length) return false;
  const sources = new Set(report.officialSources
    .filter(({ publisher: name, opportunityEvidence }) => name === publisher && hasQuote(opportunityEvidence))
    .map(({ page }) => page.url));
  const values = new Set(row.official.map(({ value }) => row.field === "deadline" ? deadlineCalendarDay(value) ?? value : value));
  return values.size === 1 && row.official.every(({ evidence }) => sources.has(evidence.source.url) && hasQuote(evidence));
}

function officialEvidenceUrls(report: Report) {
  return new Set(report.officialSources
    .filter(({ opportunityEvidence }) => hasQuote(opportunityEvidence))
    .map(({ page }) => page.url));
}

export function confirmedApplicationDeadline(report: Report) {
  if (report.method === "demo" || report.pageKind === "collection") return null;
  const row = report.results.find(({ field }) => field === "deadline");
  if (!row || row.status === "conflict") return null;
  if (!row.listing) {
    // An official program page may publish its calendar on a linked page of the same publisher.
    return publishedOnOfficialPage(report, row)
      ? sharedDay(row.official) : null;
  }

  const listing = row.listing;
  const sources = officialEvidenceUrls(report);
  const dateClaims = officialListingPublisher(report) && listing.evidence.source.url === report.listing.url
    ? [listing, ...row.official.filter(({ evidence }) => sources.has(evidence.source.url))]
    : row.status === "match" ? row.official.filter(({ evidence }) => sources.has(evidence.source.url)) : [];
  return sharedDay(dateClaims);
}

// Compare calendar days conservatively. A deadline with an hour can only be
// reported as expired after its stated calendar day has passed.
function sharedDay(dateClaims: FieldResult["official"]) {
  const days = dateClaims.map(({ value, evidence }) => hasQuote(evidence) ? deadlineCalendarDay(value) : null);
  const [day] = days;
  if (!day || days.some((value) => value !== day)) return null;
  return { day, source: dateClaims[0].evidence.source };
}

export function expiredApplication(report: Report, now = new Date()) {
  const deadline = confirmedApplicationDeadline(report);
  if (!deadline || !isPastCalendarDay(deadline.day, now)) return null;
  return { date: new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(deadline.day + "T00:00:00Z")), source: deadline.source };
}

export function reportSummary(report: Report) {
  const sources = officialEvidenceUrls(report);
  const comparable = report.results.filter(({ listing, official }) => listing &&
    listing.evidence.source.url === report.listing.url && hasQuote(listing.evidence) &&
    official.some(({ evidence }) => sources.has(evidence.source.url) && hasQuote(evidence)));
  const conflict = comparable.find(({ status }) => status === "conflict");
  const warning = report.warnings.find(({ evidence }) => evidence.source.url === report.listing.url && hasQuote(evidence));
  const names = new Intl.ListFormat("tr", { type: "conjunction" });

  if (conflict || warning) {
    const reasons = [
      conflict && fieldLabels[conflict.field] + " ilan ile resmî kaynak arasında farklı",
      warning && (warning.kind === "fee" ? "ilan metninde başvuru için ödeme talebi var" : "ilan metninde acele etme baskısı var"),
    ].filter((reason) => typeof reason === "string");
    return { kind: "caution", title: "Dikkat gerekiyor", description: names.format(reasons) + "." };
  }

  const publisher = officialListingPublisher(report);
  const published = publisher ? report.results.filter((row) => publishedOnListing(report, row)) : [];
  const matches = comparable.filter(({ status }) => status === "match");
  if (report.pageKind !== "collection" && matches.some(({ field }) => field !== "organization")) {
    const uncertain = report.results.length - matches.length - published.length;
    const matchedFields = names.format(matches.map(({ field }) => fieldLabels[field]));
    return { kind: "aligned", title: "Resmî kaynakla uyumlu",
      description: matchedFields + " eşleşti." + (uncertain ? " " + uncertain + " alan belirsiz kaldı." : "") };
  }

  if (publisher) {
    return { kind: "aligned", title: report.pageKind === "collection" ? "Resmî kurum sayfası" : "Resmî program sayfası bulundu",
      description: report.pageKind === "collection" ? publisher + " tarafından yayımlanan programların resmî sayfası. Başvuru tarihleri çağrıya göre değişir."
        : "Program bilgileri doğrudan " + publisher + " tarafından yayımlanan sayfadan alındı." +
          (published.length ? " " + published.length + " alan doğrudan kurumun sayfalarından alındı." : "") };
  }

  return { kind: "incomplete", title: "Doğrulama tamamlanamadı",
    description: report.pageKind === "collection" ? "Bu sayfa birden fazla fırsat içeriyor. Ayrıntılar için bir programı aç."
      : sources.size ? "Karar açısından önemli alanlarda yeterli karşılaştırma kanıtı bulunamadı."
      : "Aynı program ve döneme ait karşılaştırılabilir resmî kaynak doğrulanamadı." };
}
