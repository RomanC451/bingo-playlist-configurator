const PROOF_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
export const MAX_PROOF_BYTES = 4 * 1024 * 1024;

export function proofImageFromFile(file: File) {
  if (!PROOF_TYPES.has(file.type)) {
    return { error: "Upload a JPG, PNG, WEBP, or GIF screenshot." };
  }
  if (file.size <= 0 || file.size > MAX_PROOF_BYTES) {
    return { error: "The screenshot must be under 4 MB." };
  }
  return { error: null };
}

export function normalizeProofUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return { url: null as string | null, error: null as string | null };
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { url: null, error: "Enter a link that starts with http:// or https://." };
    }
    return { url: url.toString(), error: null };
  } catch {
    return { url: null, error: "Enter a valid link to the post." };
  }
}
