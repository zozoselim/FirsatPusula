import { z } from "zod";
import { categoryLabels, type OpportunityCategory } from "./report";

export const bookmarkInput = z.object({
  url: z.string().trim().min(1).max(2048),
  title: z.string().trim().min(1).max(520),
  category: z.enum(Object.keys(categoryLabels) as [OpportunityCategory, ...OpportunityCategory[]]),
  publisher: z.string().trim().max(240).optional(),
  deadline: z.iso.date().optional(),
});

export type BookmarkInput = z.infer<typeof bookmarkInput>;
export type Bookmark = BookmarkInput & { savedAt: string };

export function bookmarkUrl(raw: string) {
  const url = new URL(raw);
  url.hostname = url.hostname.replace(/\.$/, "");
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid|msclkid)$/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

export function bookmarkKey(raw: string) {
  const url = new URL(bookmarkUrl(raw));
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/$/, "") || "/";
  return url.href;
}
