import { verificationInput } from "../../../lib/solana-memo";
import { verifyDevnetMemo } from "../../../lib/verify-memo";
import { readBoundedJson } from "../../../lib/bounded-json";

export const runtime = "nodejs";
let activeVerifications = 0;

export async function POST(request: Request) {
  const input = verificationInput.safeParse(await readBoundedJson(request, 3500));
  if (!input.success) return Response.json({ error: "Rapor bilgisi ya da işlem imzası geçersiz." }, { status: 400 });
  if (activeVerifications >= 4) return Response.json({ error: "Devnet kontrolleri yoğun. Biraz sonra tekrar deneyin." }, { status: 429 });
  activeVerifications++;
  try {
    return Response.json(await verifyDevnetMemo(input.data), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Devnet’e ulaşılamadı." }, { status: 503 });
  } finally {
    activeVerifications--;
  }
}
