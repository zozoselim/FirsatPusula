import { z } from "zod";

export const memoProgram = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
// FırsatPusula report registry (programs/firsat-registry), deployed on Devnet.
export const registryProgram = "8oDgCoUSnq4Uw7mJUFZowR2eiVbAYHYiVG6vAryC7ZmC";
export const registrySeed = "report";
export const registryRecordLength = 106;

export function uuidBytes(id: string) {
  const hex = id.replace(/-/g, "");
  if (!/^[a-f0-9]{32}$/i.test(hex)) throw new Error("Invalid report ID");
  return Uint8Array.from(hex.match(/../g)!.map((byte) => parseInt(byte, 16)));
}

export function hexBytes(value: string) {
  return Uint8Array.from(value.match(/../g)!.map((byte) => parseInt(byte, 16)));
}
export const reportIdentity = z.object({ id: z.uuid(), schemaVersion: z.literal(1) });
export const memoSchema = z.strictObject({ v: z.literal(1), id: z.uuid(), sha256: z.string().regex(/^[a-f0-9]{64}$/) });
const base58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export const signatureSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/).refine((value) => {
  const zeroBytes = /^1*/.exec(value)![0].length;
  let decoded = 0n;
  for (const digit of value) decoded = decoded * 58n + BigInt(base58Alphabet.indexOf(digit));
  const bytes = decoded === 0n ? 0 : Math.ceil(decoded.toString(16).length / 2);
  return zeroBytes + bytes === 64;
});
export const verificationInput = memoSchema.extend({ signature: signatureSchema });
