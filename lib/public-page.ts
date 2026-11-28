import "server-only";

import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { loadBuffer } from "cheerio";
import ipaddr from "ipaddr.js";
import type { Evidence, PageSource } from "./report";
import { officialImageHosts } from "./official-domains";
import { classifyOpportunity } from "./opportunity";

const MAX_BYTES = 1_500_000;
const MAX_TEXT = 24_000;
const REDIRECTS = [301, 302, 303, 307, 308];
const TIMEOUT = 8_000;

export type CapturedPage = {
  source: PageSource; text: string; headline: string;
  links: string[]; images: { url: string; alt: string }[];
  description: string;
  headings?: string[];
  navigation: { url: string; label: string }[];
  structured?: { name: string; description?: string; deadline?: string; organizer?: string };
};

export class PageError extends Error {}

export function publicWebUrl(raw: string, base?: URL): URL {
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    throw new PageError("Geçerli bir web bağlantısı girin.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) {
    throw new PageError("Yalnızca standart portlu, kullanıcı bilgisi içermeyen HTTP ve HTTPS bağlantıları desteklenir.");
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (ipaddr.isValid(host.replace(/^\[|\]$/g, "")) || !host.includes(".") ||
      /(?:^|\.)(localhost|local|internal|localhostdomain|lan|home|onion)$/.test(host)) {
    throw new PageError("Herkese açık bir alan adı girin.");
  }
  url.hostname = host;
  url.hash = "";
  if (url.href.length > 2_048) throw new PageError("Bağlantı çok uzun.");
  return url;
}

function isPublicAddress(address: string) {
  const parsed = ipaddr.parse(address);
  if (parsed.range() !== "unicast") return false;
  if (parsed.kind() === "ipv4") return true;
  return (parsed as ipaddr.IPv6).match(ipaddr.IPv6.parse("2000::"), 3)
    && !(parsed as ipaddr.IPv6).match(ipaddr.IPv6.parse("2001::"), 23);
}

async function resolvePublicHost(host: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const addresses = await new Promise<Awaited<ReturnType<typeof lookupAll>>>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    lookupAll(host).then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new PageError("Yerel, özel veya ayrılmış ağ adreslerine erişilemez.");
  }
  return addresses.find(({ family }) => family === 4) ?? addresses[0];
}

function lookupAll(host: string) {
  return lookup(host, { all: true });
}

type PageResponse = { redirect: string } | { body: Buffer; contentType: string };

async function readHop(url: URL, signal: AbortSignal): Promise<PageResponse> {
  const { address, family } = await resolvePublicHost(url.hostname, signal);
  return new Promise((resolve, reject) => {
    const request = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = request(url, {
      agent: false,
      signal,
      family,
      // Connect to the validated address while retaining the URL host for Host/TLS.
      lookup: (_hostname, _options, callback) => callback(null, address, family),
      headers: { Accept: "text/html, text/plain", "Accept-Encoding": "identity" },
    }, (res) => {
      res.on("error", reject);
      const status = res.statusCode ?? 0;
      if (REDIRECTS.includes(status) && res.headers.location) {
        resolve({ redirect: res.headers.location });
        res.destroy();
        return;
      }

      const contentType = res.headers["content-type"] ?? "";
      const mediaType = contentType.split(";")[0].trim().toLowerCase();
      const reason = status < 200 || status >= 300
        ? "Sayfa sunucusu HTTP " + status + " yanıtı verdi" + (status === 403 || status === 429 ? "; otomatik okumayı engelliyor olabilir." : ".")
        : mediaType === "application/pdf" ? "Bağlantı bir PDF dosyası açıyor. Bu sürüm yalnızca HTML ve düz metin sayfalarını okuyor."
        : !["text/html", "text/plain"].includes(mediaType) ? "Sayfanın içerik türü desteklenmiyor (" + (mediaType || "belirtilmemiş") + ")."
        : (res.headers["content-encoding"] && res.headers["content-encoding"] !== "identity") ? "Sayfa desteklenmeyen sıkıştırılmış içerik gönderdi."
        : Number(res.headers["content-length"]) > MAX_BYTES ? "Sayfa 1,5 MB okuma sınırını aşıyor." : null;
      if (reason) {
        reject(new PageError(reason));
        res.destroy();
        return;
      }

      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) {
          reject(new PageError("Sayfa içerik boyutu sınırını aşıyor."));
          res.destroy();
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => resolve({ body: Buffer.concat(chunks), contentType }));
    });
    req.on("error", reject);
    req.end();
  });
}

function normalized(text: string) {
  return text.replace(/[^\S\n]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function pageStructuredData(entries: string[]): CapturedPage["structured"] {
  const pending: unknown[] = [];
  for (const entry of entries) {
    if (entry.length > 64_000) continue;
    try { pending.push(JSON.parse(entry)); } catch { /* Ignore malformed markup. */ }
  }
  const records = new Map<string, NonNullable<CapturedPage["structured"]>>();
  const literal = (value: unknown, limit: number) =>
    typeof value === "string" ? normalized(value.replace(/<[^>]*>/g, " ")).slice(0, limit) || undefined : undefined;
  for (let index = 0; index < pending.length && index < 100; index++) {
    const item = pending[index];
    if (Array.isArray(item)) { pending.push(...item.slice(0, 100)); continue; }
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    pending.push(record["@graph"], record.mainEntity);
    const types = Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]];
    const name = literal(record.name ?? record.title, 240);
    if (!name || !types.some((type) => typeof type === "string" &&
      /^(?:Event|EducationEvent|JobPosting|Grant|Scholarship|Competition)$/.test(type))) continue;
    const owner = record.organizer ?? record.hiringOrganization ?? record.funder;
    const organizer = owner && typeof owner === "object" && "name" in owner ? literal(owner.name, 150) : literal(owner, 150);
    records.set(name, { name, description: literal(record.description, 550),
      deadline: literal(record.applicationDeadline ?? record.validThrough, 80), organizer });
  }
  return records.size === 1 ? records.values().next().value : undefined;
}

function capture(url: URL, body: Buffer, contentType: string): CapturedPage {
  const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1];
  let title = url.hostname;
  let headline = "";
  let description = "";
  let headings: string[] = [];
  let structured: CapturedPage["structured"];
  let publishedAt: string | null = null;
  const images: CapturedPage["images"] = [];
  const links = new Set<string>();
  const navigation = new Map<string, string>();
  let pageText: string;
  if (/^text\/plain\b/i.test(contentType)) {
    pageText = new TextDecoder(charset || "utf-8").decode(body);
  } else {
    const $ = loadBuffer(body, { encoding: { transportLayerEncodingLabel: charset, defaultEncoding: "UTF-8" } });
    title = normalized($("title").first().text()).slice(0, 240) || url.hostname;
    const metadataTitle = $("meta[property='og:title']").attr("content") ?? "";
    structured = pageStructuredData($("script[type='application/ld+json']").slice(0, 12).map((_, node) =>
      $(node).text()).get());
    description = structured?.description || normalized($("meta[property='og:description']").attr("content") ??
      $("meta[name='description']").attr("content") ?? "").slice(0, 550);
    const publication = $('meta[property="article:published_time"]').attr("content");
    if (publication && /^\d{4}-\d{2}-\d{2}/.test(publication) && Number.isFinite(Date.parse(publication))) {
      publishedAt = new Date(publication).toISOString();
    }

    $("script, style, noscript, template, svg, iframe, nav, footer, aside, [hidden], [aria-hidden='true']").remove();
    const main = $("main, [role=main]").first();
    const article = $("article").first();
    const content = main.length ? main : article.length ? article : $("body");
    const headers = [content.find("h1").first().text(), metadataTitle, title].map((value) => normalized(value).slice(0, 240));
    headings = [...new Set([...headers, ...content.find("h1,h2,h3").slice(0, 24).map((_, node) =>
      normalized($(node).text()).slice(0, 240)).get()].filter(Boolean))];
    headline = structured?.name || (headers[0].length >= 8 && classifyOpportunity(headers[0]) !== "unknown" ? headers[0]
      : headings.find((value) => classifyOpportunity(value) !== "unknown") || headers.find((value) => value.length >= 8) || title);
    function addImage(raw: string, alt: string) {
      alt = normalized(alt);
      if (!alt || alt.length > 180) return;
      try {
        const image = publicWebUrl(raw, url);
        const hosts = [url.hostname, ...(officialImageHosts[url.hostname] ?? [])];
        if (image.protocol === "https:" && hosts.includes(image.hostname) &&
            /\.(?:webp|png|jpe?g|gif|avif)$/i.test(image.pathname)) images.push({ url: image.href, alt });
      } catch {
        // Ignore unsupported image URLs.
      }
    }
    $("img[src][alt]").slice(0, 80).each((_, element) => {
      addImage($(element).attr("src") ?? "", $(element).attr("alt") ?? "");
    });
    const shareImage = $("meta[property='og:image']").attr("content");
    if (shareImage) addImage(shareImage, $("meta[property='og:image:alt']").attr("content") || headline);
    content.find("a[href]").slice(0, 700).each((_, element) => {
      try {
        const href = $(element).attr("href")?.trim();
        if (!href || href.startsWith("#")) return;
        const link = publicWebUrl(href, url);
        for (const key of [...link.searchParams.keys()]) {
          if (/^(utm_|fbclid$|gclid$)/i.test(key)) link.searchParams.delete(key);
        }
        const label = normalized($(element).text() || $(element).attr("aria-label") || "").slice(0, 240);
        if (navigation.size < 350 && label) navigation.set(link.href, label);
        const clean = new URL(link);
        clean.search = "";
        if (links.size < 350 && clean.hostname !== url.hostname) links.add(clean.href);
        $(element).append($("<span>").text(" (" + clean.href + ")"));
      } catch {
        // Unsupported link targets are excluded from the extracted text.
      }
    });
    content.find("p, div, section, li, br, h1, h2, h3, h4, td, tr, dt, dd").after("\n");
    pageText = [headline, description, structured?.organizer, structured?.deadline, content.text()].filter(Boolean).join("\n");
  }

  const normalizedText = normalized(pageText);
  const text = normalizedText.slice(0, MAX_TEXT);
  if (!text) throw new PageError("Sayfadan okunabilir metin alınamadı.");
  return {
    source: {
      url: url.href, title, retrievedAt: new Date().toISOString(), publishedAt,
      truncated: normalizedText.length > MAX_TEXT,
    },
    text, images, headline: headline || title, links: [...links], description, structured, headings,
    navigation: [...navigation].map(([url, label]) => ({ url, label })),
  };
}

export async function readPublicPage(raw: string, allow?: (url: URL) => boolean, cancellation?: AbortSignal): Promise<CapturedPage> {
  let url = publicWebUrl(raw);
  const timeout = AbortSignal.timeout(TIMEOUT);
  const signal = cancellation ? AbortSignal.any([timeout, cancellation]) : timeout;
  try {
    for (let hop = 0; hop <= 3; hop++) {
      if (allow && !allow(url)) throw new PageError("Yönlendirme kayıtlı resmî kanalın dışına çıkıyor.");
      const response = await readHop(url, signal);
      if ("body" in response) return capture(url, response.body, response.contentType);
      url = publicWebUrl(response.redirect, url);
    }
    throw new PageError("Sayfa yönlendirme sınırını aşıyor.");
  } catch (error) {
    if (error instanceof PageError) throw error;
    throw new PageError(signal.aborted ? "Sayfaya erişim zaman aşımına uğradı." : "Sayfaya erişilemedi.");
  }
}

export function locateQuote(page: CapturedPage, quote: string): Evidence | null {
  if (quote !== quote.trim() || quote.length < 4 || quote.length > 700) return null;
  const start = page.text.indexOf(quote);
  if (start < 0) return null;
  return { source: page.source, quote, start, end: start + quote.length };
}
