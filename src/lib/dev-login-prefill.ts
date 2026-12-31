export function isDevLoginPrefillEnabled(
  nodeEnv = process.env.NODE_ENV,
  vercel = process.env.VERCEL,
) {
  return nodeEnv === "development" && !vercel;
}
