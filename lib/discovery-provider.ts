import "server-only";

import { z } from "zod";

const searchResponse = z.object({
  results: z.array(z.unknown()),
  unresponsive_engines: z.array(z.unknown()).optional(),
});
const result = z.object({ url: z.string().max(2048) });

export async function searchWeb(query: string, base: string, signal: AbortSignal): Promise<string[]> {
  const endpoint = new URL(base);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname);
  if (endpoint.username || endpoint.password || (endpoint.protocol !== "https:" && !(local && endpoint.protocol === "http:"))) {
    throw new Error("Unsupported search endpoint");
  }
  endpoint.pathname = endpoint.pathname.replace(/\/$/, "") + "/search";
  endpoint.search = "";
  endpoint.hash = "";
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("format", "json");
  const response = await fetch(endpoint, {
    cache: "no-store", redirect: "error",
    headers: { Accept: "application/json" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]),
  });
  if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("application/json")) {
    await response.body?.cancel();
    throw new Error("Search service unavailable");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 600_000) {
        await reader.cancel();
        throw new Error("Search response exceeded size limit");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = searchResponse.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  if (!data.results.length && data.unresponsive_engines?.length) throw new Error("Search engines unavailable");
  return data.results.slice(0, 16).flatMap((entry) => {
    const parsed = result.safeParse(entry);
    return parsed.success ? [parsed.data.url] : [];
  });
}
