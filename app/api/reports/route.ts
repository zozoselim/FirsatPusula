import { readBoundedJson } from "../../../lib/bounded-json";
import { hasReportProof, ownerFrom, privateResponse, savePayload, saveReport } from "../../../lib/report-storage";
import type { Report } from "../../../lib/report";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = ownerFrom(request);
  if (!owner) return privateResponse({ error: "Özel rapor erişim anahtarı gerekli." }, 401);
  const input = savePayload.safeParse(await readBoundedJson(request, 500_000));
  if (!input.success) return privateResponse({ error: "Rapor bilgisi geçersiz." }, 400);
  try {
    const report = input.data.report as unknown as Report;
    if (!hasReportProof(report, input.data.proof)) return privateResponse({ error: "Rapor sunucu çıktısıyla eşleşmedi." }, 403);
    if (!await saveReport(report, owner)) return privateResponse({ error: "Bu rapor saklanamadı." }, 409);
    return privateResponse({ id: report.id }, 201);
  } catch {
    return privateResponse({ error: "Rapor saklama hizmetine ulaşılamadı." }, 503);
  }
}
