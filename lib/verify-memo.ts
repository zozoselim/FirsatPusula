import "server-only";

import { z } from "zod";
import { hexBytes, memoProgram, memoSchema, registryProgram, registryRecordLength, uuidBytes, type verificationInput } from "./solana-memo";

const transactionSchema = z.object({
  blockTime: z.number().nullable(),
  meta: z.object({ err: z.unknown() }).nullable(),
  transaction: z.object({
    signatures: z.array(z.string()),
    message: z.object({
      accountKeys: z.array(z.object({ pubkey: z.string(), signer: z.boolean() })),
      instructions: z.array(z.object({
        programId: z.string(), parsed: z.unknown().optional(), accounts: z.array(z.string()).optional(),
      })),
    }),
  }),
});

type Input = z.infer<typeof verificationInput>;

export function checkMemoTransaction(raw: unknown, input: Input) {
  if (raw === null) return { verdict: "pending" as const };
  const tx = transactionSchema.parse(raw);
  if (!tx.meta || tx.meta.err !== null || tx.transaction.signatures[0] !== input.signature) {
    return { verdict: "mismatch" as const };
  }
  const commands = tx.transaction.message.instructions.filter((instruction) => instruction.programId === memoProgram);
  const parsed = commands[0]?.parsed;
  if (commands.length !== 1 || typeof parsed !== "string") return { verdict: "mismatch" as const };
  let payload: unknown;
  try { payload = JSON.parse(parsed); } catch { return { verdict: "mismatch" as const }; }
  const memo = memoSchema.safeParse(payload);
  if (!memo.success || memo.data.id !== input.id || memo.data.v !== input.v || memo.data.sha256 !== input.sha256) {
    return { verdict: "mismatch" as const };
  }
  const signer = tx.transaction.message.accountKeys.find((account) => account.signer);
  if (!signer) return { verdict: "mismatch" as const };
  // Transactions sealed after the registry program was added also create an immutable record account.
  const seals = tx.transaction.message.instructions.filter((instruction) => instruction.programId === registryProgram);
  if (seals.length > 1) return { verdict: "mismatch" as const };
  const registry = seals[0]?.accounts?.[1] ?? null;
  if (seals.length === 1 && (!registry || seals[0].accounts?.[0] !== signer.pubkey)) return { verdict: "mismatch" as const };
  return { verdict: "verified" as const, signer: signer.pubkey, registry,
    recordedAt: tx.blockTime === null ? null : new Date(tx.blockTime * 1000).toISOString() };
}

// Record layout written by programs/firsat-registry: magic | version | bump | report_id | sha256 | authority | slot | time.
export function checkRegistryRecord(data: Uint8Array, owner: string, input: Input, signer: string, base58: (bytes: Uint8Array) => string) {
  if (owner !== registryProgram || data.length !== registryRecordLength) return false;
  const equal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((value, index) => value === b[index]);
  return equal(data.subarray(0, 8), new TextEncoder().encode("FPSEAL01")) &&
    data[8] === input.v &&
    equal(data.subarray(10, 26), uuidBytes(input.id)) &&
    equal(data.subarray(26, 58), hexBytes(input.sha256)) &&
    base58(data.subarray(58, 90)) === signer;
}

async function rpc(method: string, params: unknown[]) {
  const response = await fetch("https://api.devnet.solana.com", {
    method: "POST", cache: "no-store", redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Devnet unavailable");
  const result = z.object({ result: z.unknown() }).parse(await response.json());
  if (result.result === undefined) throw new Error("Devnet response unavailable");
  return result.result;
}

export async function verifyDevnetMemo(input: Input) {
  const raw = await rpc("getTransaction", [input.signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
  const outcome = checkMemoTransaction(raw, input);
  if (outcome.verdict !== "verified" || !outcome.registry) return outcome;
  const account = z.object({ value: z.object({ owner: z.string(), data: z.tuple([z.string(), z.literal("base64")]) }).nullable() })
    .parse(await rpc("getAccountInfo", [outcome.registry, { encoding: "base64", commitment: "confirmed" }]));
  if (!account.value) return { verdict: "mismatch" as const };
  const { PublicKey } = await import("@solana/web3.js");
  const valid = checkRegistryRecord(Buffer.from(account.value.data[0], "base64"), account.value.owner, input,
    outcome.signer, (bytes) => new PublicKey(bytes).toBase58());
  return valid ? outcome : { verdict: "mismatch" as const };
}
