import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { calendarDate } from "./deadline";
import { findPublisher } from "./official-domains";
import { ProviderError, structuredOutput, type AiProvider } from "./providers";
import { locateQuote, publicWebUrl, readPublicPage, type CapturedPage } from "./public-page";
import { fields, type Claim, type Evidence, type Field, type FieldResult, type Report } from "./report";
import { checkOfficialProgram, isSupportedProgram } from "./official-program";
import { matchProgram, scanListing } from "./page-scan";
import { isCollectionPage, relatedOnPage } from "./discovery";
import { classifyOpportunity } from "./opportunity";
import { officialCandidates, officialHost } from "./official-source";
import { reviewWithOllama } from "./local-model";

const promptVersion = "2026-11-27.1";

const claimSchema = z.strictObject({ value: z.string(), quote: z.string() });
const verdictSchema = claimSchema.extend({ relation: z.enum(["match", "conflict", "insufficient"]) });

const claimsSchema = z.strictObject({
  organization: claimSchema.nullable(),
  deadline: claimSchema.nullable(),
  compensation: claimSchema.nullable(),
  applicationFee: claimSchema.nullable(),
  eligibility: claimSchema.nullable(),
  application: claimSchema.nullable(),
});

const extractionSchema = z.strictObject({
  category: z.enum(["scholarship", "internship", "competition", "research_support", "game_jam", "hackathon", "other", "unknown"]),
  opportunity: claimSchema.nullable(),
  fields: claimsSchema,
  feeWarning: z.string().nullable(),
  urgencyWarning: z.string().nullable(),
});
const verificationSchema = z.strictObject({
  opportunityQuote: z.string().nullable(),
  fields: z.strictObject({
    organization: verdictSchema.nullable(),
    deadline: verdictSchema.nullable(),
    compensation: verdictSchema.nullable(),
    applicationFee: verdictSchema.nullable(),
    eligibility: verdictSchema.nullable(),
    application: verdictSchema.nullable(),
  }),
});

function groundedClaim(page: CapturedPage, candidate: z.infer<typeof claimSchema> | null): Claim | null {
  if (!candidate) return null;
  const value = candidate.value.trim();
  const evidence = locateQuote(page, candidate.quote);
  return evidence && value && value.length <= 350 && evidence.quote.includes(value)
    ? { value, evidence } : null;
}

function samePageKey(url: URL) {
  return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/+$/, "");
}

type Verified = {
  source: Report["officialSources"][number];
  fields: Map<Field, { claim: Claim; relation: "match" | "conflict" | "insufficient" }>;
  image?: Report["image"];
};

function checkRelation(
  field: Field, listing: Claim | null, official: Claim, modelRelation: "match" | "conflict" | "insufficient",
) {
  if (!listing) return "insufficient";
  if (field !== "deadline") return modelRelation;
  if (modelRelation === "insufficient") return "insufficient";
  const a = calendarDate(listing.value, listing.evidence.quote);
  const b = calendarDate(official.value, official.evidence.quote);
  if (!a || !b) return "insufficient";
  return a === b ? "match" : "conflict";
}

export async function checkListing(inputUrl: string): Promise<Report> {
  const url = publicWebUrl(inputUrl);
  if (isSupportedProgram(url)) return checkOfficialProgram(url);
  const aiKey = process.env.OPENAI_API_KEY?.trim();
  const localModel = process.env.OLLAMA_MODEL?.trim();
  const provider: AiProvider | null = localModel ? { name: "ollama", model: localModel }
    : aiKey ? { name: "openai", key: aiKey, model: process.env.OPENAI_MODEL?.trim() || "gpt-4.1-mini" } : null;

  const listing = await readPublicPage(url.href);
  const category = classifyOpportunity(listing.headline + " " + listing.description);
  const related = await relatedOnPage(listing);
  if (isCollectionPage(listing) || (category === "unknown" && related.length) || related.length >= 2) {
    const report = await scanListing(listing);
    return { ...report, pageKind: "collection", related,
      sourceNote: related.length ? "Bu program listesinden ulaşılabilen çağrılar aşağıda. Her kart kendi kaynağını ve takvimini gösterir."
        : "Bu bağlantı bir program listesine ait. Son başvuru tarihi için kurumun ilgili çağrı duyurusunu aç." };
  }
  if (!provider) return scanListing(listing);
  if (provider.name === "ollama") return reviewWithOllama(await scanListing(listing), provider);
  const extraction = await structuredOutput(extractionSchema, "opportunity_extraction",
    "Burs, staj, yarışma, araştırma desteği, game jam, hackathon veya diğer somut fırsatlar için alan çıkar. Belirsiz veya çoklu ilanda category unknown olsun ve alanlar null olsun. " +
    "opportunity ilan/program adı ve varsa dönemi temsil eder. Kurum için organizatörün adını seç. " +
    "Her value, quote içinde aynen geçen kısa bir parça olsun. quote, sayfa metninden birebir ve bitişik en fazla 700 karakter olsun. " +
    "Son tarih value açık gün/ay/yıl ifadesi olsun. Saat ya da saat dilimi verilirse quote içinde koru. " +
    "compensation öğrenciye ödenen tutar, ücretlilik veya yarışma ödülüdür. applicationFee başvurandan istenen başvuru ücretidir. " +
    "Başvuru yolu için görünür form URL'si, e-posta veya yönergeyi çıkar. Belirtilmeyen alanlar null olsun. " +
    "feeWarning yalnızca açık ödeme isteğinde, urgencyWarning yalnızca olağan son tarih bildirimi dışındaki acele baskısında birebir alıntı olsun.",
    { text: listing.text }, provider).catch((error: unknown) => {
      if (error instanceof ProviderError) return null;
      throw error;
    });
  if (!extraction) {
    const report = await scanListing(listing);
    return { ...report, sourceNote: "AI yanıtı alınamadı veya doğrulanamadı. " + report.sourceNote };
  }
  if (extraction.category === "unknown") return scanListing(listing);

  const opportunity = groundedClaim(listing, extraction.opportunity);
  if (!opportunity) {
    const report = await scanListing(listing);
    return { ...report, sourceNote: "Model program adını geçerli bir alıntıyla bağlayamadı. " + report.sourceNote };
  }
  const claims = new Map(fields.map((field) => [
    field, groundedClaim(listing, extraction.fields[field]),
  ]));
  const publisher = findPublisher(claims.get("organization")?.value);
  const warnings: Report["warnings"] = [];
  const warningCandidates = [["fee", extraction.feeWarning], ["urgency", extraction.urgencyWarning]] as const;
  for (const [kind, quote] of warningCandidates) {
    const evidence = quote ? locateQuote(listing, quote) : null;
    if (evidence) warnings.push({ kind, evidence });
  }

  let sourceNote: string;
  let missingSource = false;
  const verified: Verified[] = [];
  if (!claims.get("organization")) {
    sourceNote = "İlanı düzenleyen kurum metinden kanıtla çıkarılamadı.";
  } else if (!publisher) {
    missingSource = true;
    sourceNote = "Kurumun resmî alan adı bu sürümün doğrulanmış kurum listesinde bulunamadı.";
  } else {
    const allows = (url: URL) => officialHost(url, publisher);
    try {
      const { candidates, unavailable } = await officialCandidates(listing, [publisher], opportunity.value);

      const outcomes = await Promise.allSettled(candidates.map(async ({ url: candidate }): Promise<Verified | null> => {
        const page = await readPublicPage(candidate.href, allows);
        if (samePageKey(new URL(page.source.url)) === samePageKey(new URL(listing.source.url))) return null;
        const scope = matchProgram(listing, page, publisher, listing.headline);
        if (!scope?.samePeriod) return null;
        const comparison = await structuredOutput(verificationSchema, "opportunity_verification",
          "Aynı program ve aynı başvuru dönemi olduğuna dair resmî sayfadan birebir alıntı opportunityQuote ver. " +
          "Program ve dönem eşleşmesini metinlerden çıkaramıyorsan opportunityQuote ve tüm alanlar null olsun. " +
          "Genel kurum tanıtımı, geçmiş dönem ve benzer isimli program kanıt sayılmaz. " +
          "Her resmî value, en fazla 700 karakterlik birebir quote içinde aynen bulunsun. " +
          "Her alan için yalnızca açık anlam eşitliğinde match, açık ve aynı bağlamda uyuşmazlıkta conflict, diğer durumda insufficient seç. " +
          "İki taraftan biri sessizse yokluk çıkarımı yapma. Öğrenciye ödeme ve öğrenciden ücret talebini ayır. " +
          "Birden çok farklı koşul veya tarih varsa ve hangisinin geçerli olduğu belirsizse insufficient seç. " +
          "Son başvuru tarihinin value alanını gün, ay ve yıl içeren tek bir tarih olarak kopyala, varsa saat ve saat dilimini quote içinde koru.",
          { listingOpportunity: opportunity.evidence.quote,
            listingClaims: Object.fromEntries([...claims].map(([field, claim]) => [
              field, claim ? { value: claim.value, quote: claim.evidence.quote } : null,
            ])), officialText: page.text }, provider);
        const opportunityEvidence = comparison.opportunityQuote && locateQuote(page, comparison.opportunityQuote);
        if (!opportunityEvidence) return null;
        const programName = opportunity.value.toLocaleLowerCase("tr-TR");
        const image = programName.length >= 10
          ? page.images.find(({ alt }) => alt.toLocaleLowerCase("tr-TR").includes(programName))
          : undefined;
        const official: Verified = {
          source: { page: page.source, publisher: publisher.publisher, opportunityEvidence,
            reason: "Kayıtlı HTTPS alan adı ve sayfadaki program/dönem alıntısı." },
          image: image ? { ...image, source: page.source } : undefined,
          fields: new Map(),
        };

        for (const field of fields) {
          const result = comparison.fields[field];
          const claim = groundedClaim(page, result);
          if (result && claim) official.fields.set(field, {
            claim, relation: checkRelation(field, claims.get(field) ?? null, claim, result.relation),
          });
        }
        return official;
      }));

      for (const outcome of outcomes) {
        if (outcome.status !== "fulfilled" || !outcome.value) continue;
        const page = outcome.value;
        const key = samePageKey(new URL(page.source.page.url));
        if (!verified.some(({ source }) => samePageKey(new URL(source.page.url)) === key)) {
          verified.push(page);
        }
      }
      const incomplete = outcomes.some(({ status }) => status === "rejected");
      missingSource = candidates.length === 0 && !unavailable;
      sourceNote = unavailable && !candidates.length ? "Resmî kaynak arama sağlayıcısına ulaşılamadı."
        : missingSource ? "Kayıtlı resmî alan adında ilandan ayrı bir aday sayfa bulunamadı."
        : !verified.length ? "Aday sayfalarda aynı program ve dönem için doğrulanabilir kanıt elde edilemedi."
        : "Kaynaklar kayıtlı kurum alan adlarından alındı ve aynı program ile dönem için incelendi.";
      if (incomplete) sourceNote += " Bazı aday sayfalar okunamadı veya AI yanıtı doğrulanamadı.";
    } catch {
      sourceNote = "Resmî kaynak araması tamamlanamadı. Arama sağlayıcısının erişimini kontrol edin.";
    }
  }

  if (publisher && !verified.length) {
    const report = await scanListing(listing);
    return { ...report, sourceNote: "AI, ortak program ve dönem için karşılaştırma kanıtını tamamlayamadı. " + report.sourceNote };
  }

  const results: FieldResult[] = fields.map((field) => {
    const entry = claims.get(field) ?? null;
    const comparisons = verified.flatMap((page) => page.fields.get(field) ?? []);
    const official = comparisons.map(({ claim }) => claim);
    const relations = new Set(comparisons.map(({ relation }) => relation));
    const base = { field, listing: entry, official };
    if (!entry) return { ...base, status: "insufficient", note: "Bu alan için ilanda doğrulanabilir bir alıntı bulunamadı." };
    if (missingSource) return { ...base, status: "no_source", note: sourceNote };
    if (relations.has("match") && relations.has("conflict")) {
      return { ...base, status: "insufficient", note: "Resmî kaynaklar bu alan için farklı bilgiler veriyor." };
    }
    if (relations.has("match")) return { ...base, status: "match", note: "İlan bilgisi resmî kaynak alıntısıyla tutarlı." };
    if (relations.has("conflict")) return { ...base, status: "conflict", note: "İlan bilgisi aşağıdaki resmî kaynak alıntısıyla çelişiyor." };
    return { ...base, status: "insufficient",
      note: official.length ? "Bulunan alıntılar kesin bir alan karşılaştırmasına yetmedi." : "Bu alan için karşılaştırılabilir resmî kanıt bulunamadı." };
  });
  return {
    schemaVersion: 1, id: randomUUID(), checkedAt: new Date().toISOString(),
    category: extraction.category, title: opportunity?.value ?? listing.source.title,
    listing: listing.source, officialSources: verified.map(({ source }) => source),
    results, warnings, sourceNote, model: provider.name + ":" + provider.model, method: "ai", promptVersion,
    image: verified.find(({ image }) => image)?.image,
  };
}
