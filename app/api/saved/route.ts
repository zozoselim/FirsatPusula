import { createHash } from "node:crypto";
import { z } from "zod";
import { accountClient, accountOrigin, accountUser } from "../../../lib/account";
import { readBoundedJson } from "../../../lib/bounded-json";
import { publicWebUrl } from "../../../lib/public-page";
import { bookmarkInput, bookmarkKey, bookmarkUrl, type Bookmark } from "../../../lib/saved-opportunity";

const response = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const columns = "url,title,category,publisher,deadline,saved_at";
const unavailable = () => response({ error: "Kaydedilenlere ulaşılamadı. Tekrar dene." }, 503);

function asBookmark(row: { url: string; title: string; category: Bookmark["category"]; publisher: string | null; deadline: string | null; saved_at: string }): Bookmark {
  return { url: row.url, title: row.title, category: row.category,
    publisher: row.publisher ?? undefined, deadline: row.deadline ?? undefined, savedAt: row.saved_at };
}

export async function GET() {
  const client = await accountClient();
  const user = await accountUser();
  if (!client || !user) return response({ error: "Giriş yapman gerekiyor." }, 401);
  const { data, error } = await client.from("saved_opportunities").select(columns)
    .eq("user_id", user.id).order("saved_at", { ascending: false });
  return error ? unavailable() : response({ items: data.map(asBookmark) });
}

async function mutate(request: Request, remove: boolean) {
  if (request.headers.get("origin") !== await accountOrigin()) return response({ error: "Geçersiz istek." }, 403);
  const client = await accountClient();
  const user = await accountUser();
  if (!client || !user) return response({ error: "Giriş yapman gerekiyor." }, 401);
  const raw = await readBoundedJson(request, 8192);
  const input = (remove ? bookmarkInput.pick({ url: true }) : bookmarkInput).safeParse(raw);
  if (!input.success) return response({ error: "İlan bilgisi geçersiz." }, 400);
  let url: string;
  try { url = bookmarkUrl(publicWebUrl(input.data.url).href); } catch {
    return response({ error: "Bu ilan bağlantısı kaydedilemiyor." }, 400);
  }
  const sourceKey = createHash("sha256").update(bookmarkKey(url)).digest("hex");
  const table = client.from("saved_opportunities");
  if (remove) {
    const { error } = await table.delete().eq("user_id", user.id).eq("source_key", sourceKey);
    return error ? unavailable() : response({ removed: true });
  }
  const item = bookmarkInput.parse(input.data);
  const { data, error } = await table.upsert({
    user_id: user.id, source_key: sourceKey, url, title: item.title,
    category: item.category, publisher: item.publisher, deadline: item.deadline,
  }, { onConflict: "user_id,source_key", ignoreDuplicates: true }).select(columns).maybeSingle();
  if (error) return unavailable();
  if (data) return response({ item: asBookmark(data) });
  const existing = await client.from("saved_opportunities").select(columns)
    .eq("user_id", user.id).eq("source_key", sourceKey).maybeSingle();
  return existing.data ? response({ item: asBookmark(existing.data) }) : unavailable();
}

export function POST(request: Request) { return mutate(request, false); }
export function DELETE(request: Request) { return mutate(request, true); }
