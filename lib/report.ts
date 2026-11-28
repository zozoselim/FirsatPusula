export const fieldLabels = {
  organization: "Kurum",
  deadline: "Son başvuru tarihi",
  compensation: "Burs tutarı / staj ücreti",
  applicationFee: "Başvuru ücreti",
  eligibility: "Uygunluk koşulları",
  application: "Başvuru yolu",
} as const;

export type Field = keyof typeof fieldLabels;
export const fields = Object.keys(fieldLabels) as Field[];

export const statusLabels = {
  match: "Eşleşiyor",
  conflict: "Çelişiyor",
  no_source: "Resmî kaynak bulunamadı",
  insufficient: "Yetersiz kanıt",
} as const;

export type Status = keyof typeof statusLabels;
export type PageSource = {
  url: string;
  title: string;
  retrievedAt: string;
  publishedAt: string | null;
  truncated: boolean;
};

export type Evidence = {
  source: PageSource;
  quote: string;
  // [start, end) in UTF-16 code units of the normalized page text.
  start: number;
  end: number;
};

export type Claim = { value: string; evidence: Evidence };
export type FieldResult = {
  field: Field;
  listing: Claim | null;
  official: Claim[];
  status: Status;
  note: string;
};

export const categoryLabels = {
  scholarship: "Burs", internship: "Staj", research_support: "Araştırma desteği",
  competition: "Yarışma", game_jam: "Game jam", hackathon: "Hackathon",
  other: "Diğer", unknown: "Tür belirlenemedi",
} as const;

export type OpportunityCategory = keyof typeof categoryLabels;
export type SourcedImage = { url: string; alt: string; source: PageSource; fromListing?: boolean };
export type OpportunityCard = {
  title: string;
  source: PageSource;
  category: OpportunityCategory;
  publisher?: string;
  official: boolean;
  discovery?: "web" | "registered";
  programInfo?: boolean;
  summary?: Evidence;
  fields: Partial<Record<Field, Claim>>;
  applicationUrl?: string;
  image?: SourcedImage;
  rank: number;
};

export type DiscoveryEvent =
  | { type: "result"; card: OpportunityCard }
  | { type: "complete"; scope: "web" | "registered" | "unavailable"; unreadable: number; count: number };

export type Report = {
  schemaVersion: 1;
  id: string;
  checkedAt: string;
  category: OpportunityCategory;
  title: string;
  listing: PageSource;
  officialSources: { page: PageSource; publisher: string; opportunityEvidence: Evidence; reason?: string }[];
  results: FieldResult[];
  warnings: { kind: "fee" | "urgency"; evidence: Evidence }[];
  sourceNote: string;
  model: string | null;
  promptVersion?: string;
  aiReview?: { extracted: Field[]; compared: Field[] };
  method: "demo" | "ai" | "official_program" | "page_scan";
  details?: { label: string; evidence: Evidence }[];
  image?: SourcedImage;
  related?: OpportunityCard[];
  pageKind?: "collection";
};
