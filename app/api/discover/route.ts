import { discover } from "../../../lib/discovery";
import type { DiscoveryEvent } from "../../../lib/report";

export const runtime = "nodejs";
export const maxDuration = 65;
let activeSearches = 0;

export function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query || query.length > 180 || !/[\p{L}\p{N}]/u.test(query)) {
    return Response.json({ error: "1–180 karakterlik bir fırsat veya kurum adı girin." }, { status: 400 });
  }
  if (activeSearches >= 2) {
    return Response.json({ error: "Şu anda iki arama devam ediyor. Biraz sonra yeniden deneyin." }, { status: 429 });
  }
  const cancellation = new AbortController();
  const signal = AbortSignal.any([request.signal, cancellation.signal]);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      activeSearches++;
      let count = 0;
      function emit(event: DiscoveryEvent) {
        if (signal.aborted) return;
        if (event.type === "result") count++;
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      }
      try {
        await discover(query, signal, emit);
      } catch {
        emit({ type: "complete", scope: "unavailable", unreadable: 0, count });
      } finally {
        activeSearches--;
        if (!cancellation.signal.aborted) controller.close();
      }
    },
    cancel() {
      cancellation.abort();
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
