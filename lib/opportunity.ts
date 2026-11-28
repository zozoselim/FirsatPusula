import type { OpportunityCategory } from "./report";

export function fold(value: string) {
  return value.toLocaleLowerCase("tr-TR").replaceAll("ı", "i").normalize("NFD").replace(/\p{M}/gu, "");
}

export function words(value: string) {
  return fold(value).match(/[a-z0-9]+/g) ?? [];
}

export function classifyOpportunity(text: string): OpportunityCategory {
  const value = fold(text);
  if (/\b(?:game[\s-]*jams?|oyun[\s-]+jami)\b/.test(value)) return "game_jam";
  if (/\b(?:hackathons?|hekaton|hackaton)\b/.test(value)) return "hackathon";
  if (/\b(?:burs programi|egitim bursu)\b/.test(value)) return "scholarship";
  if (/\b(?:staj\w*|internship\w*)\b/.test(value)) return "internship";
  if (/\b(?:bitirme projeler?i?|arastirma projeler?i?|arastirmalari programi|akademik ar.ge programlari)\b/.test(value)) return "research_support";
  if (/\b(?:yarisma\w*|competition)\b/.test(value)) return "competition";
  if (/\b(?:burs\w*|scholarship)\b/.test(value)) return "scholarship";
  if (/\b(?:etkinlik|atolye|konferans|egitim programi|basvuru cagrisi)\b/.test(value)) return "other";
  return "unknown";
}
