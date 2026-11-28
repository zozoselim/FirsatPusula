import { z } from "zod";
import { readBoundedJson } from "../../../../lib/bounded-json";
import { anchorPayload, loadReport, ownerFrom, privateResponse, storeAnchor } from "../../../../lib/report-storage";
import { verifyDevnetMemo } from "../../../../lib/verify-memo";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const owner = ownerFrom(request);
  const id = z.uuid().safeParse((await context.params).id);
  if (!owner || !id.success) return privateResponse({ error: "Rapor bulunamadı veya erişim izni yok." }, 404);
  try {
    const saved = await loadReport(id.data, owner);
    return saved ? privateResponse({ report: saved.report, signature: saved.signature })
      : privateResponse({ error: "Rapor bulunamadı veya erişim izni yok." }, 404);
  } catch {
    return privateResponse({ error: "Rapor saklama hizmetine ulaşılamadı." }, 503);
  }
}

export async function PATCH(request: Request, context: Context) {
  const owner = ownerFrom(request);
  const id = z.uuid().safeParse((await context.params).id);
  if (!owner || !id.success) return privateResponse({ error: "Rapor bulunamadı veya erişim izni yok." }, 404);
  const input = anchorPayload.safeParse(await readBoundedJson(request, 3500));
  if (!input.success) return privateResponse({ error: "İşlem imzası geçersiz." }, 400);
  try {
    const saved = await loadReport(id.data, owner);
    if (!saved) return privateResponse({ error: "Rapor bulunamadı veya erişim izni yok." }, 404);
    const { signature } = input.data;
    if (saved.signature && saved.signature !== signature) return privateResponse({ error: "Bu rapor için bir mühür kaydı var." }, 409);
    const outcome = await verifyDevnetMemo({ signature, id: id.data, v: saved.report.schemaVersion, sha256: saved.sha256 });
    if (outcome.verdict !== "verified") return privateResponse(outcome, 422);
    if (!await storeAnchor(id.data, owner, saved.sha256, signature, outcome.signer, outcome.recordedAt)) {
      return privateResponse({ error: "Mühür kaydı daha önce değişti." }, 409);
    }
    return privateResponse(outcome);
  } catch {
    return privateResponse({ error: "Saklama veya Devnet hizmetine ulaşılamadı." }, 503);
  }
}
