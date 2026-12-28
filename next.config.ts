import type { NextConfig } from "next";

const devHost = process.env.DEV_HOST?.trim();
const allowedDevOrigins = ["127.0.0.1", "localhost"];
if (devHost) {
  allowedDevOrigins.push(devHost);
}

const nextConfig: NextConfig = {
  allowedDevOrigins,
  serverExternalPackages: ["mpg123-decoder", "pdfjs-dist"],
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
