import {
  ComputeBudgetProgram, Connection, PublicKey, Transaction, TransactionInstruction,
} from "@solana/web3.js";
import { Buffer } from "buffer";
import type { Report } from "./report";
import { reportHash } from "./report-json";
import { memoProgram } from "./solana-memo";

type PhantomProvider = {
  isPhantom: boolean;
  connect(): Promise<{ publicKey: PublicKey }>;
  signTransaction(transaction: Transaction): Promise<Transaction>;
};

export async function submitDevnetMemo(
  report: Report, onSubmitted: (signature: string) => void,
): Promise<"confirmed" | "unconfirmed" | "failed"> {
  const provider = (window as Window & { phantom?: { solana?: PhantomProvider } }).phantom?.solana;
  if (!provider?.isPhantom) throw new Error("Phantom masaüstü tarayıcı eklentisini açın.");
  const { publicKey } = await provider.connect();
  const connection = new Connection("https://api.devnet.solana.com", {
    commitment: "confirmed", disableRetryOnRateLimit: true,
  });
  const memo = JSON.stringify({ v: report.schemaVersion, id: report.id, sha256: await reportHash(report) });
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: publicKey, blockhash, lastValidBlockHeight }).add(
    // Set the budget before signing so Phantom does not add an automatic priority fee.
    ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 0 }),
    new TransactionInstruction({ programId: new PublicKey(memoProgram), keys: [], data: Buffer.from(memo, "utf8") }),
  );
  const expected = tx.serializeMessage();
  const signed = await provider.signTransaction(tx);
  if (!expected.equals(signed.serializeMessage())) {
    throw new Error("Cüzdan işlemi değiştirdi. Devnet’e gönderim durduruldu.");
  }
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    preflightCommitment: "confirmed", maxRetries: 2,
  });
  onSubmitted(signature);
  try {
    const outcome = await connection.confirmTransaction({
      signature, blockhash, lastValidBlockHeight,
      abortSignal: AbortSignal.timeout(28_000),
    }, "confirmed");
    return outcome.value.err ? "failed" : "confirmed";
  } catch {
    return "unconfirmed";
  }
}
