import "server-only";

import { searchWeb } from "./discovery-provider";
import { discoverySources, officialDomains } from "./official-domains";
import { fold, words } from "./opportunity";
import { searchOfficialPages } from "./providers";
import { publicWebUrl, type CapturedPage } from "./public-page";

export type Publisher = (typeof officialDomains)[number];

export function publisherPattern(publisher: Publisher) {
  const aliases = [...publisher.aliases].sort((a, b) => b.length - a.length);
  return new RegExp("(?<![\\p{L}\\p{N}])(" + aliases.map((name) =>
    name.replace(/[.*+?^$\x7b}()|[\]\\]/g, "\\$&")).join("|") + ")(?![\\p{L}\\p{N}])", "iu");
}

export function publishersOn(page: CapturedPage) {
  const host = new URL(page.source.url).hostname;
  const owned = officialDomains.find(({ hosts }) => hosts.includes(host));
  if (owned) return [owned];
  return officialDomains.filter((publisher) => publisherPattern(publisher).test(page.text.slice(0, 5200)));
}

export function officialHost(url: URL, publisher: Publisher) {
  return url.protocol === "https:" && publisher.hosts.includes(url.hostname);
}

export function pageKey(url: URL) {
  return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/+$/, "") + url.search;
}

export async function officialCandidates(page: CapturedPage, publishers: Publisher[], title: string) {
  const seen = new Set([pageKey(new URL(page.source.url))]);
  const find = (value: string) => {
    try {
      const url = publicWebUrl(value);
      const publisher = publishers.find((owner) => officialHost(url, owner));
      const key = pageKey(url);
      if (!publisher || url.pathname === "/" || seen.has(key) || /\.(?:pdf|zip|docx?|xlsx?)$/i.test(url.pathname)) return [];
      seen.add(key);
      return [{ url, publisher }];
    } catch { return []; }
  };
  // A linked application portal is not automatically a program announcement.
  const leads = [...page.links, ...page.navigation.map(({ url }) => url)]
    .sort((a, b) => Number(!/(?:burs|staj|duyuru|program|competition|liftup)/i.test(a)) -
      Number(!/(?:burs|staj|duyuru|program|competition|liftup)/i.test(b))).flatMap(find);
  const base = process.env.SEARXNG_BASE_URL?.trim();
  const firecrawl = process.env.FIRECRAWL_API_KEY?.trim();
  const owner = publishers.length === 1 ? publishers[0] : undefined;
  const titleWords = title.replace(/[^\p{L}\p{N} -]/gu, " ").trim().split(/\s+/).slice(0, 12).join(" ");
  const domain = owner?.hosts[0];
  const query = [owner?.publisher, titleWords].filter(Boolean).join(" ");
  const signal = AbortSignal.timeout(8000);
  let unavailable = false;
  let discovered: string[] = [];
  if (owner && domain && titleWords) {
    if (base) {
      try { discovered = await searchWeb(query + " site:" + domain, base, signal); }
      catch { unavailable = true; }
    }
    if ((!base || unavailable) && firecrawl) {
      try { discovered = await searchOfficialPages(firecrawl, owner.hosts, query); unavailable = false; }
      catch { unavailable = true; }
    }
  }
  const titleTerms = words(title).filter((word) => word.length >= 4);
  const specificity = (url: URL) => titleTerms.filter((word) => fold(url.pathname).includes(word)).length;
  const results = discovered.flatMap(find).sort((a, b) => specificity(b.url) - specificity(a.url));
  const direct = leads.filter(({ url }) => /(?:burs|staj|duyuru|program|competition|liftup)/i.test(url.pathname));
  const registered = discoverySources
    .filter((source) => !("collection" in source) && specificity(new URL(source.url)) >= 2)
    .flatMap(({ url }) => find(url));
  const candidates = [...direct, ...registered, ...results, ...leads.filter((lead) => !direct.includes(lead))]
    .sort((a, b) => specificity(b.url) - specificity(a.url)).slice(0, 2);
  return { candidates, unavailable };
}
