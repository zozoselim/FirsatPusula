import { accountClient, accountOrigin, accountUser } from "../../../../lib/account";

const MAX_BYTES = 1_048_576;
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

// Identify the format from the file's bytes, not from its name or the browser's claim.
function imageType(bytes: Uint8Array) {
  const starts = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

async function owner() {
  const client = await accountClient();
  const user = await accountUser();
  return client && user ? { client, user } : null;
}

export async function GET() {
  const session = await owner();
  if (!session) return json({ error: "Giriş yapman gerekiyor." }, 401);
  const { data, error } = await session.client.from("profiles").select("avatar,avatar_type")
    .eq("user_id", session.user.id).maybeSingle<{ avatar: string | null; avatar_type: string | null }>();
  if (error) return json({ error: "Fotoğraf okunamadı." }, 503);
  if (!data?.avatar || !data.avatar_type) return json({ error: "Fotoğraf yok." }, 404);
  const bytes = Buffer.from(data.avatar.replace(/^\\x/, ""), "hex");
  return new Response(bytes, { headers: {
    "Content-Type": data.avatar_type, "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'",
  } });
}

async function mutate(request: Request, remove: boolean) {
  if (request.headers.get("origin") !== await accountOrigin()) return json({ error: "Geçersiz istek." }, 403);
  const session = await owner();
  if (!session) return json({ error: "Giriş yapman gerekiyor." }, 401);
  const now = new Date().toISOString();
  if (remove) {
    const { error } = await session.client.from("profiles")
      .update({ avatar: null, avatar_type: null, avatar_updated_at: null, updated_at: now }).eq("user_id", session.user.id);
    return error ? json({ error: "Fotoğraf kaldırılamadı. Tekrar dene." }, 503) : json({ removed: true });
  }

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 16_384) {
    return json({ error: "Fotoğraf en fazla 1 MB olabilir." }, 413);
  }
  let file: File | null = null;
  try {
    const value = (await request.formData()).get("photo");
    file = value instanceof File ? value : null;
  } catch {
    return json({ error: "Fotoğraf okunamadı." }, 400);
  }
  if (!file || file.size === 0) return json({ error: "Bir fotoğraf seç." }, 400);
  if (file.size > MAX_BYTES) return json({ error: "Fotoğraf en fazla 1 MB olabilir." }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return json({ error: "Yalnızca JPEG, PNG veya WebP fotoğraf yüklenebilir." }, 415);
  const { error } = await session.client.from("profiles").upsert({
    user_id: session.user.id, avatar: "\\x" + Buffer.from(bytes).toString("hex"), avatar_type: type,
    avatar_updated_at: now, updated_at: now,
  }, { onConflict: "user_id" });
  return error ? json({ error: "Fotoğraf kaydedilemedi. Tekrar dene." }, 503) : json({ version: String(Date.parse(now)) });
}

export function POST(request: Request) { return mutate(request, false); }
export function DELETE(request: Request) { return mutate(request, true); }
