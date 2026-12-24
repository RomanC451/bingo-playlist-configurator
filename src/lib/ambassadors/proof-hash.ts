import { createHash } from "crypto";

export function proofHash(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function normalizeParticipantName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}
