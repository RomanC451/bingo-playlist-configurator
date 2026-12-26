const PROOF_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const PROOF_EXTENSIONS: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};
export const MAX_PROOF_BYTES = 4 * 1024 * 1024;

export function proofMimeType(file: { type: string; name: string }) {
  if (PROOF_TYPES.has(file.type)) return file.type;
  const extension = file.name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  return extension ? (PROOF_EXTENSIONS[extension] ?? null) : null;
}

export function proofImageFromFile(file: File) {
  const mimeType = proofMimeType(file);
  if (!mimeType) {
    return { error: "Upload a JPG, PNG, WEBP, or GIF screenshot.", mimeType: null };
  }
  if (file.size <= 0 || file.size > MAX_PROOF_BYTES) {
    return { error: "The screenshot must be under 4 MB.", mimeType: null };
  }
  return { error: null, mimeType };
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
