import { z } from "zod";
import { fold } from "./opportunity";
import type { Evidence, Report } from "./report";

export const studyYears = {
  hazirlik: "Hazırlık", "1": "1. sınıf", "2": "2. sınıf", "3": "3. sınıf", "4": "4. sınıf",
  "5": "5. sınıf", "6": "6. sınıf", yuksek_lisans: "Yüksek lisans", doktora: "Doktora", mezun: "Mezun",
} as const;
export type StudyYear = keyof typeof studyYears;
// Object keys like "1" are iterated before "hazirlik", so the display order is explicit.
export const studyYearOrder: StudyYear[] = ["hazirlik", "1", "2", "3", "4", "5", "6", "yuksek_lisans", "doktora", "mezun"];

// Opportunity types a student can follow, with the search keyword and the shortcut wording.
export const followedTypes = {
  internship: { label: "Staj", query: "staj", plural: "stajlarını" },
  scholarship: { label: "Burs", query: "burs", plural: "burslarını" },
  competition: { label: "Yarışma", query: "yarışma", plural: "yarışmalarını" },
  hackathon: { label: "Hackathon", query: "hackathon", plural: "hackathonlarını" },
  game_jam: { label: "Game jam", query: "game jam", plural: "game jam etkinliklerini" },
  research_support: { label: "Araştırma desteği", query: "araştırma desteği", plural: "araştırma desteklerini" },
} as const;
export type FollowedType = keyof typeof followedTypes;

export type Preferences = { suggestions: boolean; hideExpired: boolean; reduceMotion: boolean };
export const defaultPreferences: Preferences = { suggestions: true, hideExpired: false, reduceMotion: false };

export type StudentProfile = {
  department: string | null;
  studyYear: StudyYear | null;
  interests: string[];
  types: FollowedType[];
};
export const emptyProfile: StudentProfile = { department: null, studyYear: null, interests: [], types: [] };

const interest = z.string().trim().min(1).max(60).regex(/[\p{L}\p{N}]/u);
export const profileInput = z.object({
  department: z.string().trim().max(120).transform((value) => value || null),
  studyYear: z.union([z.literal(""), z.enum(Object.keys(studyYears) as [StudyYear, ...StudyYear[]])])
    .transform((value) => value || null),
  interests: z.string().max(600).transform((value) => [...new Set(value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean))])
    .pipe(z.array(interest).max(8)),
  types: z.array(z.enum(Object.keys(followedTypes) as [FollowedType, ...FollowedType[]])).max(6)
    .transform((value) => [...new Set(value)]),
});

export function initials(name: string | null | undefined, email: string | null | undefined) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const letters = words.length ? words.slice(0, 2).map((word) => word[0]) : [(email ?? "?")[0]];
  return letters.join("").toLocaleUpperCase("tr-TR");
}

// One or two search shortcuts built only from the student's interests and followed types.
// Only these keywords reach the search provider; name, e-mail and other fields never do.
export function suggestionShortcuts(profile: StudentProfile) {
  if (!profile.types.length) return [];
  const pairs = profile.interests.length
    ? profile.interests.flatMap((topic) => profile.types.map((type) => ({ topic, type })))
    : profile.types.map((type) => ({ topic: "", type }));
  return pairs.slice(0, 2).map(({ topic, type }) => {
    const wording = followedTypes[type];
    return {
      query: (topic ? topic + " " : "") + wording.query,
      label: topic ? topic + " " + wording.plural + " keşfet" : wording.label + " fırsatlarını keşfet",
    };
  });
}

// Reads explicit class-year lists such as "2. ve 3. sınıf", "1., 2. veya 3. sınıf" or "2-4. sınıf".
// Each mention becomes one set; callers treat more than one mention as ambiguous.
export function classYearsIn(quote: string): Set<number>[] {
  const found: Set<number>[] = [];
  const range = /\b([1-6])\s*[-–]\s*([1-6])\.\s*sinif/g;
  const text = fold(quote).replace(range, (_whole, a: string, b: string) => {
    const [from, to] = [Number(a), Number(b)];
    if (from < to) found.push(new Set(Array.from({ length: to - from + 1 }, (_, index) => from + index)));
    return " ";
  });
  const list = /((?:\b[1-6]\.?\s*(?:,|ve|veya|ile)\s*)*)\b([1-6])\.\s*sinif/g;
  for (const match of text.matchAll(list)) {
    const years = new Set([...(match[1] ?? "").matchAll(/[1-6]/g)].map((digit) => Number(digit[0])));
    years.add(Number(match[2]));
    found.push(years);
  }
  return found;
}

export function classConditionMatch(report: Report, profile: StudentProfile): Evidence | null {
  const year = Number(profile.studyYear);
  if (!Number.isInteger(year)) return null;
  const row = report.results.find(({ field }) => field === "eligibility");
  if (!row) return null;
  for (const claim of [...row.official, ...(row.listing ? [row.listing] : [])]) {
    const quote = claim.evidence.quote;
    // Exclusions or alternative wording make the condition unclear.
    if (/hari[cç]|d[ıi]ş[ıi]nda|haric|disinda|except/i.test(quote)) continue;
    const lists = classYearsIn(quote);
    if (lists.length === 1 && lists[0].has(year)) return claim.evidence;
  }
  return null;
}
