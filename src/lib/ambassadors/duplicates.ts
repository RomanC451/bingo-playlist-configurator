import { proofHash } from "@/lib/ambassadors/proof-hash";

export type ProofRecord = {
  id: string;
  proofHash: string | null;
  proofUrl: string | null;
  proofImage: Uint8Array | Buffer | null;
};

export function fingerprintProof(record: Pick<ProofRecord, "proofHash" | "proofImage">) {
  if (record.proofHash) return record.proofHash;
  if (record.proofImage && record.proofImage.length > 0) {
    return proofHash(record.proofImage instanceof Uint8Array ? record.proofImage : new Uint8Array(record.proofImage));
  }
  return null;
}

export function proofConflicts(
  candidate: { proofHash: string | null; proofUrl: string | null },
  existing: ProofRecord[],
  ignoreId?: string,
) {
  return existing.some((record) => {
    if (ignoreId && record.id === ignoreId) return false;
    const existingHash = fingerprintProof(record);
    if (candidate.proofHash && existingHash && candidate.proofHash === existingHash) return true;
    if (candidate.proofUrl && record.proofUrl && candidate.proofUrl === record.proofUrl) return true;
    return false;
  });
}
