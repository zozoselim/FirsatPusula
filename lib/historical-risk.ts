export type HistoricalRisk = { displayHost: string; description: string; sourceUrl: string };

export function historicalRiskFor(url: string): HistoricalRisk | null {
  if (new URL(url).hostname.toLowerCase().replace(/\.$/, "") !== "cloudflare-okta.com") return null;
  return {
    displayHost: "cloudflare-okta[.]com",
    description: "Cloudflare, bu alan adının Temmuz 2022’de kimlik avı için kullanıldığını ve sahte sayfanın o tarihte kapatıldığını bildirdi.",
    sourceUrl: "https://blog.cloudflare.com/2022-07-sms-phishing-attacks/",
  };
}
