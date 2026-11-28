import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { canonicalReportJson } from "./report-json";
import type { Report } from "./report";
import { reportIdentity, signatureSchema } from "./solana-memo";

const ownerToken = /^[a-f0-9]{64}$/;
const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const headers = { "Cache-Control": "no-store" };

function settings() {
  const address = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!address || !key) return null;
  let endpoint: URL;
  try { endpoint = new URL(address); } catch { return null; }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
  if (endpoint.username || endpoint.password || (endpoint.protocol !== "https:" && !(endpoint.protocol === "http:" && local))) return null;
  return { endpoint: new URL("/rest/v1/firsat_reports", endpoint), key };
}

export function reportProof(report: Report) {
  const config = settings();
  return config ? createHmac("sha256", config.key).update("firsatpusula:private-report:v1\n")
    .update(canonicalReportJson(report), "utf8").digest("hex") : null;
}

export function hasReportProof(report: Report, proof: string) {
  const expected = reportProof(report);
  return Boolean(expected && /^[a-f0-9]{64}$/.test(proof) &&
    timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(proof, "hex")));
}

export function ownerFrom(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? "";
  return ownerToken.test(token) ? sha256("firsatpusula:owner:" + token) : null;
}

export const savePayload = z.object({ report: reportIdentity.passthrough(), proof: z.string().length(64) });
export const anchorPayload = z.object({ signature: signatureSchema });
export const privateResponse = (data: unknown, status = 200) => Response.json(data, { status, headers });

async function requestRows(method: string, params: Record<string, string>, body?: unknown, prefer?: string) {
  const config = settings();
  if (!config) throw new Error("Storage unavailable");
  config.endpoint.search = new URLSearchParams(params).toString();
  const result = await fetch(config.endpoint, {
    method, cache: "no-store", redirect: "error",
    headers: { apikey: config.key, Authorization: "Bearer " + config.key, "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10_000),
  });
  if (!result.ok) {
    await result.body?.cancel();
    throw new Error("Storage request failed");
  }
  return method === "GET" || method === "PATCH" ? result.json() : null;
}

const rowSchema = z.object({
  report: reportIdentity.passthrough(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  devnet_signature: signatureSchema.nullable(),
});

export async function loadReport(id: string, owner: string) {
  const result = z.array(rowSchema).parse(await requestRows("GET", {
    id: "eq." + id, owner_hash: "eq." + owner, select: "report,sha256,devnet_signature", limit: "1",
  }))[0];
  return result ? { report: result.report as unknown as Report, sha256: result.sha256, signature: result.devnet_signature } : null;
}

export async function saveReport(report: Report, owner: string) {
  const digest = sha256(canonicalReportJson(report));
  await requestRows("POST", { on_conflict: "id" }, {
    id: report.id, owner_hash: owner, sha256: digest, report, checked_at: report.checkedAt,
  }, "resolution=ignore-duplicates,return=minimal");
  const saved = await loadReport(report.id, owner);
  return saved?.sha256 === digest;
}

export async function storeAnchor(id: string, owner: string, digest: string, signature: string, signer: string, at: string | null) {
  const result = await requestRows("PATCH", {
    id: "eq." + id, owner_hash: "eq." + owner, sha256: "eq." + digest, select: "id",
    or: "(devnet_signature.is.null,devnet_signature.eq." + signature + ")",
  }, { devnet_signature: signature, devnet_signer: signer, devnet_recorded_at: at }, "return=representation");
  return z.array(z.object({ id: z.uuid() })).parse(result).length === 1;
}
