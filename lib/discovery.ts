import "server-only";

import { searchWeb } from "./discovery-provider";
import { discoverySources, officialDomains } from "./official-domains";
import { classifyOpportunity, fold, words } from "./opportunity";
import { extractField, pageSummary } from "./page-scan";
import { locateQuote, publicWebUrl, readPublicPage, type CapturedPage } from "./public-page";
import { fields, type DiscoveryEvent, type OpportunityCard, type OpportunityCategory } from "./report";

type Candidate = { url: string; label?: string; collection?: boolean; category?: OpportunityCategory; programInfo?: boolean };
const stopWords = new Set(["ve", "ile", "icin", "ilgili", "hakkinda", "firsatlari", "ilanlari"]);
const internshipTerms = /^(?:staj|staji|stajlar|stajlari|internships?)$/;
const genericInternshipTerms = /^(?:universite|universiteli|ogrenci|ogrencisi|ogrencileri|ilan|ilani|basvuru)$/;
const batches = 3;

function relevance(query: string[], text: string) {
  const target = new Set(words(text));
  const matched = query.filter((word) => target.has(word) || (word === "jam" && target.has("jams")) ||
    (word.length >= 4 && /[a-z]/.test(word) &&
    [...target].some((term) => term.length >= 4 && Math.abs(term.length - word.length) <= 3 &&
      (term.startsWith(word) || word.startsWith(term)))));
  return matched.length === query.length ? matched.length : 0;
}

function sourceKey(raw: string) {
  try {
    const url = publicWebUrl(raw);
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/$/, "") + url.search;
  } catch {
    return "";
  }
}

function isOpportunityIndex(url: URL) {
  return /\/(?:jams|hackathons|competitions|internships|scholarships|opportunities|etkinlikler|yarisma[l]?ar|burslar|stajlar)\/?$/i.test(url.pathname);
}

function isReferencePage(url: URL, headline: string) {
  return /\/(?:glossary|sozluk|wiki|dictionary)(?:\/|$)/i.test(url.pathname)
    || /\/(?:login|log-in|signin|sign-in|authentication|giris|giris-yap|oturum-ac)(?:\/|$)/i.test(url.pathname)
    || /^(?:what (?:is|are)|how to (?:run|host|organize))\b|\bnedir[?]?$|\bstaj(?:i)? (?:rehberi|nasil bulunur)\b/.test(fold(headline.trim()));
}

function isDirectoryHeading(headline: string) {
  const title = fold(headline);
  return /^(?:(?:yurt ici|yurt disi)\s+)?(?:burslar|burs basvurulari|burs olanaklari|burs yonetmeligi|burs programi kapsami|stajlar|yarisma[l]?ar|game jams?|hackathons?|events|etkinlikler)$/.test(title)
    || /\bburs programlari$/.test(title)
    || /^(?:tum|all|upcoming)\b.*\b(?:etkinlikleri|etkinlikler|events|hackathons|jams)\b/.test(title);
}

function opportunitiesOn(page: CapturedPage, query: string[] = [], internshipsOnly = false): Candidate[] {
  const url = new URL(page.source.url);
  const owner = officialDomains.find(({ hosts }) => hosts.includes(url.hostname));
  const originHosts = owner?.hosts ?? [url.hostname];
  const currentKey = sourceKey(url.href);
  const jamIndex = classifyOpportunity(page.headline + " " + page.description) === "game_jam";
  return page.navigation.flatMap((link) => {
    const target = new URL(link.url);
    const explicitCategory = classifyOpportunity(link.label);
    const jamEvent = jamIndex && /\/jams?\/[^/]+\/?$/i.test(target.pathname);
    const category = jamEvent ? "game_jam" : explicitCategory;
    const evidence = link.label + " " + (owner?.publisher ?? "") + (jamEvent ? " game jam" : "");
    return originHosts.includes(target.hostname) && target.pathname !== "/" && sourceKey(link.url) !== currentKey &&
      !/\.(?:pdf|docx?|xlsx?|zip|png|jpe?g|webp|svg)$/i.test(target.pathname) &&
      link.label.length >= (jamEvent ? 5 : 12) && category !== "unknown" && (!internshipsOnly || category === "internship") &&
      !isDirectoryHeading(link.label) &&
      (!query.length || relevance(query, evidence)) ? [{ ...link, category }] : [];
  }).slice(0, 8);
}

function toCard(page: CapturedPage, candidate: Candidate, query: string[], internshipsOnly = false): OpportunityCard | null {
  const { hostname: host, pathname } = new URL(page.source.url);
  const owner = officialDomains.find(({ hosts }) => hosts.includes(host));
  const jamPage = host === "itch.io" && /^\/jam\/[^/]+\/?$/i.test(pathname);
  const jamTitle = jamPage && page.source.title.replace(/\s+-\s+itch\.io$/i, "").trim();
  const headline = (candidate.programInfo ? page.headline : page.headline.split(/\s+\|\s+/)[0]).trim();
  const title = jamTitle || (classifyOpportunity(headline) === "unknown" && candidate.label ? candidate.label : headline);
  const titleType = classifyOpportunity(title);
  const detected = titleType === "unknown" ? classifyOpportunity(page.description) : titleType;
  const programEvidence = owner && candidate.programInfo && words(page.text.slice(0, 5500)).some((word) => internshipTerms.test(word));
  const hinted = !candidate.programInfo || programEvidence ? candidate.category : undefined;
  const category = jamPage ? "game_jam"
    : detected === "unknown" || (detected === "other" && programEvidence) ? hinted ?? detected : detected;
  if (category === "unknown" || isDirectoryHeading(title)) return null;
  if (internshipsOnly && category !== "internship") return null;
  const organizer = extractField(page, "organization")?.value;
  const publisher = organizer ?? owner?.publisher;
  const summary = pageSummary(page, category);
  const strongMatch = relevance(query, title + " " + (publisher ?? ""));
  const descriptionMatch = relevance(query, title + " " + (publisher ?? "") + " " + (summary?.quote ?? "")
    + (jamPage || candidate.category === "game_jam" ? " game jam" : "")
    + (programEvidence ? " " + page.text.slice(0, 5500) : ""));
  if (query.length && !descriptionMatch) return null;
  const cardFields: OpportunityCard["fields"] = {};
  for (const field of fields) {
    const claim = extractField(page, field);
    if (claim) cardFields[field] = claim;
  }
  const applicationLink = page.navigation.find(({ label }) =>
    /^(?:basvur(?:u yap|uya git|u formu|u sayfasi)?|hemen basvur|apply(?: now)?)$/.test(fold(label).trim()));
  const applicationUrl = applicationLink && locateQuote(page, applicationLink.label) ? applicationLink.url : undefined;
  const hasApplicantDetails = fields.some((field) => field !== "organization" && cardFields[field]);
  const describedOpportunity = Boolean(summary && category !== "other" &&
    (classifyOpportunity(title) === category || candidate.category === category) &&
    classifyOpportunity(summary.quote) === category);
  const namedOfficialProgram = Boolean(owner && category !== "other" && locateQuote(page, headline) &&
    (classifyOpportunity(headline) === category || programEvidence));
  const namedJam = jamTitle && locateQuote(page, jamTitle);
  if (!hasApplicantDetails && !applicationUrl && !page.structured && !describedOpportunity && !namedOfficialProgram && !namedJam) return null;
  const image = page.images.find(({ alt }) => fold(alt) === fold(page.headline)) ??
    page.images.find(({ alt }) => classifyOpportunity(alt) === category);
  const exact = query.length > 0 && words(title).join(" ").includes(query.join(" "));
  return {
    title, source: page.source, category, publisher, official: Boolean(owner),
    programInfo: programEvidence ? true : undefined,
    summary: summary ?? undefined, fields: cardFields, applicationUrl,
    image: image ? { ...image, source: page.source, fromListing: !owner } : undefined,
    rank: (owner ? 3 : 0) + (exact ? 10 : 0) + strongMatch * 3 + descriptionMatch,
  };
}

export function isCollectionPage(page: CapturedPage) {
  return isOpportunityIndex(new URL(page.source.url)) || isDirectoryHeading(page.headline) ||
    discoverySources.some(({ url, collection }) => collection && sourceKey(url) === sourceKey(page.source.url));
}

function collectionLeads(page: CapturedPage, query: string[] = [], internshipsOnly = false) {
  const leads = opportunitiesOn(page, query, internshipsOnly);
  if (leads.length || internshipsOnly) return leads;
  const { hostname } = new URL(page.source.url);
  const programLinks = discoverySources.find(({ url, collection, relatedUrls }) => collection && relatedUrls &&
    (sourceKey(url) === sourceKey(page.source.url) ||
      (isDirectoryHeading(page.headline) && new URL(url).hostname === hostname)))?.relatedUrls;
  return programLinks?.map((url) => ({ url })) ?? [];
}

export async function relatedOnPage(page: CapturedPage) {
  const current = new URL(page.source.url);
  if (current.pathname !== "/" && !isCollectionPage(page) && classifyOpportunity(page.headline) !== "unknown") return [];
  const leads = collectionLeads(page);
  const cards = await Promise.allSettled(leads.slice(0, 5).map(async (lead) => {
    const target = publicWebUrl(lead.url);
    const owner = officialDomains.find(({ hosts }) => hosts.includes(target.hostname));
    const child = await readPublicPage(target.href,
      (candidate) => owner ? candidate.protocol === "https:" && owner.hosts.includes(candidate.hostname) : candidate.hostname === target.hostname);
    return toCard(child, lead, []);
  }));
  const seen = new Set([sourceKey(page.source.url)]);
  return cards.flatMap((result) => {
    if (result.status !== "fulfilled" || !result.value) return [];
    const key = sourceKey(result.value.source.url);
    if (seen.has(key)) return [];
    seen.add(key);
    return [result.value];
  });
}

export async function discover(queryText: string, signal: AbortSignal, emit: (event: DiscoveryEvent) => void) {
  const query = [...new Set(words(queryText).filter((word) => !stopWords.has(word)))];
  const internshipsOnly = query.some((word) => internshipTerms.test(word)) && classifyOpportunity(queryText) === "internship";
  const criteria = internshipsOnly
    ? query.filter((word) => !internshipTerms.test(word) && !genericInternshipTerms.test(word))
    : query;
  const base = process.env.SEARXNG_BASE_URL?.trim();
  let scope: Extract<DiscoveryEvent, { type: "complete" }>["scope"] = base ? "web" : "registered";
  let unreadable = 0;
  const visited = new Set<string>();
  const emitted = new Set<string>();

  async function visit(candidate: Candidate, origin: "web" | "registered"): Promise<Candidate[]> {
    if (signal.aborted) return [];
    const key = sourceKey(candidate.url);
    if (!key || visited.has(key)) return [];
    visited.add(key);
    let page: CapturedPage;
    try {
      const url = publicWebUrl(candidate.url);
      if (isReferencePage(url, "")) return [];
      const owner = officialDomains.find(({ hosts }) => hosts.includes(url.hostname));
      page = await readPublicPage(url.href,
        owner ? (target) => target.protocol === "https:" && owner.hosts.includes(target.hostname) : undefined, signal);
    } catch {
      unreadable++;
      return [];
    }
    if (signal.aborted) return [];
    const actual = new URL(page.source.url);
    if (isReferencePage(actual, page.headline)) return [];
    if (candidate.collection || isOpportunityIndex(actual) || isDirectoryHeading(page.headline.split(/\s+\|\s+/)[0].trim()) ||
        (actual.pathname === "/" && classifyOpportunity(page.headline) === "unknown")) {
      const leads = collectionLeads(page, criteria, internshipsOnly);
      if (leads.length || candidate.collection) return leads;
    }
    const card = toCard(page, candidate, criteria, internshipsOnly);
    const finalKey = sourceKey(page.source.url);
    if (card && !emitted.has(finalKey)) {
      emitted.add(finalKey);
      emit({ type: "result", card: { ...card, discovery: origin } });
    }
    return [];
  }

  async function visitCandidates(candidates: Candidate[], origin: "web" | "registered") {
    const follow: Candidate[] = [];
    for (let index = 0; index < candidates.length && !signal.aborted; index += batches) {
      const results = await Promise.all(candidates.slice(index, index + batches).map((candidate) => visit(candidate, origin)));
      follow.push(...results.flat());
    }
    return follow;
  }

  const registered = discoverySources.filter((item) => query.length > 0 &&
    (!internshipsOnly || item.category === "internship") &&
    (!criteria.length || relevance(criteria, item.terms) > 0));
  if (query.length) {
    await Promise.all([
      (async () => {
        const follow = await visitCandidates(registered, "registered");
        await visitCandidates(follow.slice(0, 4), "registered");
      })(),
      (async () => {
        if (!base) return;
        let urls: string[];
        try {
          urls = await searchWeb(queryText, base, signal);
        } catch {
          scope = "unavailable";
          return;
        }
        const unique = new Set<string>();
        const webCandidates = urls.flatMap((url) => {
          const key = sourceKey(url);
          if (!key || unique.has(key)) return [];
          unique.add(key);
          return [{ url }];
        });
        const follow = await visitCandidates(webCandidates.slice(0, 8), "web");
        await visitCandidates(follow.slice(0, 3), "web");
      })(),
    ]);
  }
  if (!signal.aborted) emit({ type: "complete", scope, unreadable, count: emitted.size });
}
