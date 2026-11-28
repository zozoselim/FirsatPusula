import { z } from "zod";
import { checkListing } from "../../../lib/check";
import { ProviderError } from "../../../lib/providers";
import { PageError } from "../../../lib/public-page";
import { reportProof } from "../../../lib/report-storage";
import { normalizeInspectionAddress } from "../../../lib/inspection-address";
import { historicalRiskFor } from "../../../lib/historical-risk";

export const runtime = "nodejs";
export const maxDuration = 90;

const inputSchema = z.strictObject({ url: z.string().trim().min(1).max(2048) });
const headers = { "Cache-Control": "no-store" };
let activeChecks = 0;

function failure(message: string, status: number) {
  return Response.json({ error: message }, { status, headers });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return failure("JSON istek gövdesi gerekli.", 415);

  const reader = request.body?.getReader();
  if (!reader) return failure("İlan bağlantısını girin.", 400);
  let input: z.infer<typeof inputSchema>;
  try {
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > 12_500) {
        await reader.cancel();
        return failure("İstek boyutu sınırı aşıldı.", 413);
      }
      chunks.push(chunk.value);
    }
    input = inputSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch {
    return failure("Geçerli bir ilan bağlantısı girin.", 400);
  } finally {
    reader.releaseLock();
  }

  const url = normalizeInspectionAddress(input.url);
  if (!url) return failure("Geçerli bir HTTP veya HTTPS bağlantısı gir.", 400);
  const historicalRisk = historicalRiskFor(url);
  if (historicalRisk) return Response.json({ historicalRisk }, { status: 409, headers });
  if (activeChecks >= 2) return failure("Şu anda iki kontrol devam ediyor. Biraz sonra yeniden deneyin.", 429);
  activeChecks += 1;
  try {
    const report = await checkListing(url);
    const proof = report.pageKind === "collection" ? null : reportProof(report);
    return Response.json(report, { headers: proof ? { ...headers, "X-Report-Proof": proof } : headers });
  } catch (error) {
    if (error instanceof PageError) return failure(error.message, 422);
    if (error instanceof ProviderError) return failure(error.message, 503);
    return failure("Kontrol tamamlanamadı. Yeniden deneyin.", 500);
  } finally {
    activeChecks -= 1;
  }
}
