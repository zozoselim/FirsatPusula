import "server-only";

import { z } from "zod";
import { ProviderError, structuredOutput, type AiProvider } from "./providers";
import type { Report } from "./report";

const rowIds = z.array(z.number().int().min(0).max(5)).max(6);
const reviewSchema = z.strictObject({ extracted: rowIds, matches: rowIds, conflicts: rowIds });

export async function reviewWithOllama(report: Report, provider: Extract<AiProvider, { name: "ollama" }>): Promise<Report> {
  const rows = report.results.map(({ field, listing, official }, index) => ({
    index, field, listing: listing?.value.slice(0, 155) ?? null,
    official: official.slice(0, 2).map(({ value }) => value.slice(0, 155)),
  }));
  const review = await structuredOutput(reviewSchema, "evidence_review",
    "Return three lists of row indexes. extracted lists rows with a non-null listing value. " +
    "matches lists rows where all official values have the same meaning as the listing value. " +
    "Identical text always matches. conflicts lists rows with clearly different comparable values. " +
    "For example, row 4 with listing ABC and official [ABC] must appear in extracted and matches as 4. " +
    "Rows without an official value cannot match or conflict. Copy the row indexes exactly.",
    { rows }, provider).catch((error: unknown) => {
      if (error instanceof ProviderError) return null;
      throw error;
    });
  if (!review) return { ...report, sourceNote: "Yerel model yanıtı alınamadı veya doğrulanamadı. " + report.sourceNote };

  const extracted = report.results.filter((row, index) => row.listing && review.extracted.includes(index)).map(({ field }) => field);
  const compared = report.results.filter((row, index) =>
    row.listing && row.official.length &&
    ((row.status === "match" && review.matches.includes(index) && !review.conflicts.includes(index)) ||
     (row.status === "conflict" && review.conflicts.includes(index) && !review.matches.includes(index)))).map(({ field }) => field);
  if (!extracted.length) return { ...report, sourceNote: "Yerel model bir ilan alanını alıntıyla doğrulayamadı. " + report.sourceNote };
  return {
    ...report,
    method: "ai",
    model: "ollama:" + provider.model,
    promptVersion: "2026-11-27.local.3",
    aiReview: { extracted, compared },
    sourceNote: "Yerel model, ilandaki alıntılardan alan seçimini ve kaynaklarla karşılaştırmayı inceledi. " +
      "Alan etiketleri metin, program, dönem ve kural kontrollerine dayanır. " + report.sourceNote,
  };
}
